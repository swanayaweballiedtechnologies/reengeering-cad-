import assert from 'node:assert/strict';
import { createInitialProject } from '../src/engine/initialProject.ts';
import {
  applySelectiveMerge,
  buildDefaultMergeSelection,
  computeSandboxDiff,
  createSandboxBranch,
} from '../src/engine/sandboxEngine.ts';
import { databaseRegistry } from '../src/server/db/databaseRegistry.ts';
import { syncEngine } from '../src/server/syncEngine.ts';
import { swanovaStore, validateEnquiryPayload } from '../src/server/swanovaStore.ts';

let passed = 0;
let failed = 0;

async function runTest(name: string, fn: () => Promise<void> | void) {
  try {
    await fn();
    passed += 1;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`  FAIL  ${name}`);
    console.error(err);
  }
}

async function main() {
  console.log('\n=== SWANSTICHORA Automated Test Suite ===\n');

  console.log('Suite 1: Sandbox Branching, Diffing & Selective Merge');

  await runTest('Branch creation isolates workingProject from mainProject', () => {
    const mainProject = createInitialProject();
    const branch = createSandboxBranch(mainProject, {
      name: 'Experimental Waist & Collar',
      originStudio: 'pattern',
      notes: 'Testing -15mm waist suppression and new lapel path',
    });

    assert.equal(branch.projectId, mainProject.id);
    assert.equal(branch.originStudio, 'pattern');
    assert.notStrictEqual(branch.workingProject, mainProject);

    // Mutate sandbox workingProject
    branch.workingProject.measurements.waistMm -= 15;
    branch.workingProject.patterns[0].seamAllowanceMm = 18;

    // Main project must remain untouched
    assert.notEqual(mainProject.measurements.waistMm, branch.workingProject.measurements.waistMm);
    assert.notEqual(mainProject.patterns[0].seamAllowanceMm, 18);
  });

  await runTest('computeSandboxDiff detects pattern, grading, measurement, and garment path deltas', () => {
    const mainProject = createInitialProject();
    const branch = createSandboxBranch(mainProject, {
      name: 'Studio Styling + Grading',
      originStudio: 'garment',
    });

    // 1. Modify body measurement
    branch.workingProject.measurements.waistMm -= 20;
    // 2. Modify first pattern piece
    const modifiedPiece = branch.workingProject.patterns[0];
    modifiedPiece.seamAllowanceMm = 20;
    // 3. Add an experimental pattern piece
    branch.workingProject.patterns.push({
      ...modifiedPiece,
      id: 'piece-exp-collar',
      code: 'COL-SBX',
      name: 'Experimental Storm Collar',
    });
    // 4. Modify a grading rule
    if (branch.workingProject.gradingRules.length > 0) {
      branch.workingProject.gradingRules[0].sizeDeltas.L.dx += 4;
    }
    // 5. Add an experimental garment vector path
    branch.workingProject.garmentPaths.push({
      id: 'path-exp-flounce',
      layerId: branch.workingProject.garmentLayers[0]?.id ?? 'layer-1',
      name: 'Asymmetric Flounce Sketch',
      view: 'front',
      nodes: [
        { id: 'n-flounce-1', x: 100, y: 120 },
        { id: 'n-flounce-2', x: 160, y: 200 },
      ],
      closed: false,
      strokeColor: '#C8A96B',
      strokeWidth: 2,
      fillColor: 'none',
      lineStyle: 'solid',
      mirrored: false,
    });

    const diff = computeSandboxDiff(mainProject, branch);
    assert.equal(diff.measurements.length, 1);
    assert.equal(diff.measurements[0].deltaLabel, '-20 mm');
    assert.equal(diff.patterns.length, 2);
    assert.ok(diff.patterns.some((p) => p.id === 'piece-exp-collar' && p.kind === 'added'));
    assert.ok(diff.patterns.some((p) => p.id === modifiedPiece.id && p.kind === 'modified'));
    assert.equal(diff.gradingRules.length, branch.workingProject.gradingRules.length > 0 ? 1 : 0);
    assert.equal(diff.garmentPaths.length, 1);
    assert.equal(diff.garmentPaths[0].id, 'path-exp-flounce');
    assert.equal(diff.conflictCount, 0);
  });

  await runTest('applySelectiveMerge merges only selected items into Main and records revision', () => {
    const mainProject = createInitialProject();
    const originalWaist = mainProject.measurements.waistMm;
    const originalSa = mainProject.patterns[0].seamAllowanceMm;
    const initialPathCount = mainProject.garmentPaths.length;

    const branch = createSandboxBranch(mainProject, {
      name: 'Selective Promotion Test',
      originStudio: 'pattern',
    });

    // Apply multiple sandbox changes
    branch.workingProject.measurements.waistMm = originalWaist - 25;
    branch.workingProject.patterns[0].seamAllowanceMm = 22;
    branch.workingProject.garmentPaths.push({
      id: 'path-merge-me',
      layerId: branch.workingProject.garmentLayers[0]?.id ?? 'layer-1',
      name: 'Merged Pocket Welt',
      view: 'front',
      nodes: [
        { id: 'n-welt-1', x: 40, y: 40 },
        { id: 'n-welt-2', x: 90, y: 40 },
      ],
      closed: false,
      strokeColor: '#8C9EFF',
      strokeWidth: 1.5,
      fillColor: 'none',
      lineStyle: 'topstitch',
      mirrored: true,
    });

    const diff = computeSandboxDiff(mainProject, branch);
    const defaultSel = buildDefaultMergeSelection(diff);
    assert.equal(defaultSel.measurementFields.length, 1);

    // Select ONLY the pattern piece and garment path; leave waist measurement unselected
    const { mergedProject, mergedCount, summaryText } = applySelectiveMerge(mainProject, branch, {
      garmentPathIds: ['path-merge-me'],
      garmentLayerIds: [],
      measurementFields: [],
      patternPieceIds: [branch.workingProject.patterns[0].id],
      gradingRuleIds: [],
    });

    assert.equal(mergedCount, 2);
    assert.ok(summaryText.includes('Selective Promotion Test'));
    // Pattern piece merged
    assert.equal(mergedProject.patterns[0].seamAllowanceMm, 22);
    // Garment path merged
    assert.equal(mergedProject.garmentPaths.length, initialPathCount + 1);
    // Unselected measurement left untouched on Main
    assert.equal(mergedProject.measurements.waistMm, originalWaist);
    // Original Main SA still untouched in immutable copy
    assert.equal(mainProject.patterns[0].seamAllowanceMm, originalSa);
    // Audit revision appended
    assert.equal(mergedProject.revisions[0].version, 'Sandbox Merge');
  });

  await runTest('computeSandboxDiff flags main-overlap conflict if Main diverges after fork', () => {
    const mainProject = createInitialProject();
    const branch = createSandboxBranch(mainProject, {
      name: 'Overlap Detection Study',
      originStudio: 'pattern',
    });

    // Edit same piece in both Main and Sandbox differently
    mainProject.patterns[0].seamAllowanceMm = 14;
    branch.workingProject.patterns[0].seamAllowanceMm = 19;

    const diff = computeSandboxDiff(mainProject, branch);
    assert.equal(diff.conflictCount, 1);
    assert.equal(diff.patterns[0].hasMainConflict, true);
  });

  console.log('\nSuite 2: Database Registry & Dialect Compatibility');

  await runTest('DatabaseRegistry seeds multi-dialect connectors and reports capabilities', () => {
    const connections = databaseRegistry.listConnections();
    assert.ok(connections.length >= 4);
    const active = databaseRegistry.getActiveConnection();
    assert.equal(active.dialect, 'postgresql');
  });

  await runTest('DatabaseRegistry executes schema migrations on selected connection', async () => {
    const res = await databaseRegistry.runMigrations('conn-local-sqlite');
    assert.equal(res.success, true);
    assert.ok(res.currentVersion >= 3);
  });

  console.log('\nSuite 3: Conflict-Aware Sync Engine');

  await runTest('SyncEngine increments revisions cleanly and preserves parallel forks on conflict', () => {
    const proj = createInitialProject();
    const first = syncEngine.pushRevision({
      projectId: proj.id,
      baseRevision: 0,
      authorId: 'user-1',
      deviceId: 'DEV-A',
      snapshot: proj as unknown as Record<string, unknown>,
      changesSummary: 'Baseline push',
    });
    assert.equal(first.status, 'clean');
    assert.equal(first.revision, 1);

    const modifiedPatterns = [...proj.patterns];
    modifiedPatterns[0] = { ...modifiedPatterns[0], seamAllowanceMm: 25 };

    // Outdated baseRevision triggers conflict check when patterns changed
    const second = syncEngine.pushRevision({
      projectId: proj.id,
      baseRevision: 0,
      authorId: 'user-2',
      deviceId: 'DEV-B',
      snapshot: { ...proj, patterns: modifiedPatterns } as unknown as Record<string, unknown>,
      changesSummary: 'Concurrent pattern edit',
    });
    assert.equal(second.status, 'conflict');

    const fork = syncEngine.createConflictFork(
      proj.id,
      { ...proj, patterns: modifiedPatterns } as unknown as Record<string, unknown>,
      'user-2',
      'Designer B',
      'Parallel pattern modification',
    );
    assert.ok(fork.forkedProjectId.includes('conflict-branch'));
  });

  console.log('\nSuite 4: SWANOVA Enquiry Validation & CMS Store');

  await runTest('validateEnquiryPayload rejects honeypot spam, bad arithmetic challenge, and missing consent', () => {
    const spamRes = validateEnquiryPayload({
      fullName: 'Bot User',
      organization: 'Spam Org',
      email: 'bot@example.com',
      whatsappNumber: '+91 9999999999',
      country: 'India',
      category: 'Product Demo',
      message: 'Automated spam test message body.',
      consentAccepted: true,
      websiteUrl: 'https://spam-link.example',
    });
    assert.equal(spamRes.valid, false);
    assert.ok(spamRes.errors.spam);

    const noConsentRes = validateEnquiryPayload({
      fullName: 'Ananya Verma',
      organization: 'Atelier Ananya',
      email: 'ananya@atelier.in',
      whatsappNumber: '+91 9876543210',
      country: 'India',
      category: 'Enterprise Licensing',
      message: 'Interested in multi-seat licensing for our pattern studio.',
      consentAccepted: false,
      spamExpected: 9,
      spamAnswer: '4',
    });
    assert.equal(noConsentRes.valid, false);
    assert.ok(noConsentRes.errors.consentAccepted);
    assert.ok(noConsentRes.errors.spamAnswer);
  });

  await runTest('validateEnquiryPayload accepts valid payload and swanovaStore updates enquiries & sanitizes URLs', async () => {
    const valid = validateEnquiryPayload({
      fullName: 'Rohan Mehta',
      organization: 'Mehta Apparel Engineering',
      email: 'rohan@mehtaapparel.com',
      whatsappNumber: '+91 9820011223',
      country: 'India',
      category: 'Product Demo',
      message: 'Requesting a guided CAD and 3D fitting demo for our 12-person team.',
      consentAccepted: true,
      websiteUrl: '',
      spamExpected: 7,
      spamAnswer: '7',
    });
    assert.equal(valid.valid, true);
    assert.ok(valid.sanitized);

    const created = await swanovaStore.createEnquiry(valid.sanitized!);
    assert.ok(created.id.startsWith('ENQ-'));
    assert.equal(created.status, 'new');

    const updated = swanovaStore.updateEnquiry(created.id, {
      status: 'qualified',
      internalNotes: 'Scheduled demo call.',
    });
    assert.ok(updated);
    assert.equal(updated!.status, 'qualified');

    const currentReleases = swanovaStore.getPublicConfig().releases;
    assert.equal(currentReleases.length, 7);
    const winDefault = currentReleases.find((r) => r.platformId === 'windows')!;
    assert.equal(winDefault.status, 'available');
    assert.ok(winDefault.downloadUrl.startsWith('/api/v1/downloads/windows'));
    assert.ok(Array.isArray(winDefault.formats) && winDefault.formats.length >= 3);

    const androidDefault = currentReleases.find((r) => r.platformId === 'android')!;
    assert.equal(androidDefault.status, 'available');
    assert.ok(androidDefault.downloadUrl.startsWith('/api/v1/downloads/android'));

    const afterUnsafe = swanovaStore.updateReleases([
      {
        ...winDefault,
        status: 'available',
        downloadUrl: 'javascript:alert(1)',
      },
    ]);
    const updatedWin = afterUnsafe.find((r) => r.platformId === 'windows')!;
    assert.equal(updatedWin.downloadUrl, '');
    assert.equal(updatedWin.status, 'coming_soon');
  });

  console.log(`\nSummary: ${passed} passed, ${failed} failed\n`);
  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
