import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  GitMerge,
  Layers,
  PenTool,
  Ruler,
  Scissors,
  Sliders,
  X,
} from 'lucide-react';
import {
  SandboxBranch,
  SandboxDiffSummary,
  SandboxMergeSelection,
} from '../../types/sandbox';
import { buildDefaultMergeSelection, getDiffKindLabel } from '../../engine/sandboxEngine';

interface SandboxMergeModalProps {
  open: boolean;
  branch: SandboxBranch | null;
  diff: SandboxDiffSummary | null;
  onClose: () => void;
  onConfirmMerge: (selection: SandboxMergeSelection, archiveAfterMerge: boolean) => void;
}

export const SandboxMergeModal: React.FC<SandboxMergeModalProps> = ({
  open,
  branch,
  diff,
  onClose,
  onConfirmMerge,
}) => {
  const [selection, setSelection] = useState<SandboxMergeSelection>({
    garmentPathIds: [],
    garmentLayerIds: [],
    measurementFields: [],
    patternPieceIds: [],
    gradingRuleIds: [],
  });
  const [archiveAfterMerge, setArchiveAfterMerge] = useState(true);

  useEffect(() => {
    if (open && diff) {
      setSelection(buildDefaultMergeSelection(diff));
    }
  }, [open, diff]);

  if (!open || !branch || !diff) return null;

  const selectedTotal =
    selection.garmentPathIds.length +
    selection.garmentLayerIds.length +
    selection.measurementFields.length +
    selection.patternPieceIds.length +
    selection.gradingRuleIds.length;

  function toggleItem(
    group: keyof SandboxMergeSelection,
    id: string,
  ) {
    setSelection((prev) => {
      const current = prev[group];
      const exists = current.includes(id);
      return {
        ...prev,
        [group]: exists ? current.filter((item) => item !== id) : [...current, id],
      };
    });
  }

  function applyPreset(preset: 'all' | 'none' | 'pattern' | 'garment') {
    if (!diff) return;
    if (preset === 'all') {
      setSelection(buildDefaultMergeSelection(diff));
    } else if (preset === 'none') {
      setSelection({
        garmentPathIds: [],
        garmentLayerIds: [],
        measurementFields: [],
        patternPieceIds: [],
        gradingRuleIds: [],
      });
    } else if (preset === 'pattern') {
      setSelection({
        garmentPathIds: [],
        garmentLayerIds: [],
        measurementFields: diff.measurements.map((m) => String(m.field)),
        patternPieceIds: diff.patterns.map((p) => p.id),
        gradingRuleIds: diff.gradingRules.map((g) => g.ruleId),
      });
    } else if (preset === 'garment') {
      setSelection({
        garmentPathIds: diff.garmentPaths.map((p) => p.id),
        garmentLayerIds: diff.garmentLayers.map((l) => l.id),
        measurementFields: [],
        patternPieceIds: [],
        gradingRuleIds: [],
      });
    }
  }

  const kindColor = (kind: 'added' | 'modified' | 'removed') => {
    if (kind === 'added') return 'text-emerald-600 dark:text-emerald-400';
    if (kind === 'removed') return 'text-rose-600 dark:text-rose-400';
    return 'text-amber-600 dark:text-[#C8A96B]';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#111520] text-slate-900 dark:text-[#F5F5F7] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-[#A5A9B5]">
              <span>Selective Sandbox Merge</span>
              <span aria-hidden="true">·</span>
              <span>
                Origin: {branch.originStudio === 'pattern' ? 'Pattern Studio' : 'Garment Studio'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                Forked {new Date(branch.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
            <h2 className="text-base font-semibold mt-0.5 flex items-center gap-2">
              <GitMerge className="w-4 h-4 text-amber-600 dark:text-[#C8A96B]" />
              <span>{branch.name}</span>
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"
            aria-label="Close merge review"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Presets & Conflict Warning */}
        <div className="px-6 py-3 bg-slate-50 dark:bg-[#0b0e16] border-b border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => applyPreset('all')}
              className="px-2.5 py-1 rounded border border-slate-200 dark:border-white/15 bg-white dark:bg-[#171C28] hover:border-blue-500 dark:hover:border-[#C8A96B]"
            >
              Select All ({diff.totalChanges})
            </button>
            <button
              type="button"
              onClick={() => applyPreset('pattern')}
              className="px-2.5 py-1 rounded border border-slate-200 dark:border-white/15 bg-white dark:bg-[#171C28] hover:border-blue-500 dark:hover:border-[#C8A96B]"
            >
              Pattern &amp; Grading Only
            </button>
            <button
              type="button"
              onClick={() => applyPreset('garment')}
              className="px-2.5 py-1 rounded border border-slate-200 dark:border-white/15 bg-white dark:bg-[#171C28] hover:border-blue-500 dark:hover:border-[#C8A96B]"
            >
              Garment Paths Only
            </button>
            <button
              type="button"
              onClick={() => applyPreset('none')}
              className="px-2.5 py-1 rounded border border-slate-200 dark:border-white/15 bg-white dark:bg-[#171C28] text-slate-500 hover:text-slate-900 dark:hover:text-white"
            >
              Clear
            </button>
          </div>

          <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-[#A5A9B5]">
            {selectedTotal} of {diff.totalChanges} selected
          </span>
        </div>

        {diff.conflictCount > 0 && (
          <div className="px-6 py-2.5 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-800/60 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              Main Production changed after this sandbox was forked ({diff.conflictCount} overlapping{' '}
              {diff.conflictCount === 1 ? 'item' : 'items'}). Selecting overlapped items will overwrite Main with your sandbox version.
            </span>
          </div>
        )}

        {/* Diff Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {diff.totalChanges === 0 ? (
            <div className="py-12 text-center space-y-2 text-xs text-slate-500 dark:text-[#A5A9B5]">
              <p className="text-sm font-medium text-slate-800 dark:text-[#F5F5F7]">
                No experimental changes detected yet
              </p>
              <p>
                Modify garment vector paths, measurements, pattern pieces, or grading rules in Sandbox mode, then return here to selectively merge them.
              </p>
            </div>
          ) : (
            <>
              {/* 1. Pattern Pieces */}
              {diff.patterns.length > 0 && (
                <section className="space-y-2">
                  <h3 className="text-xs font-semibold text-slate-500 dark:text-[#A5A9B5] flex items-center gap-1.5">
                    <Scissors className="w-3.5 h-3.5" />
                    Pattern Pieces ({diff.patterns.length})
                  </h3>
                  <div className="divide-y divide-slate-200 dark:divide-white/10 border border-slate-200 dark:border-white/10 rounded-lg overflow-hidden">
                    {diff.patterns.map((item) => {
                      const checked = selection.patternPieceIds.includes(item.id);
                      return (
                        <label
                          key={item.id}
                          className="flex items-center justify-between gap-3 px-4 py-3 bg-white dark:bg-[#171C28]/60 hover:bg-slate-50 dark:hover:bg-white/[0.03] cursor-pointer text-xs"
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleItem('patternPieceIds', item.id)}
                              className="mt-0.5 rounded border-slate-300 dark:border-white/20 accent-[#C8A96B]"
                            />
                            <div className="min-w-0">
                              <div className="font-medium text-slate-900 dark:text-[#F5F5F7] flex flex-wrap items-center gap-2">
                                <span className="font-mono text-slate-500 dark:text-[#8C9EFF]">
                                  {item.code}
                                </span>
                                <span>{item.name}</span>
                                <span className={`font-medium ${kindColor(item.kind)}`}>
                                  {getDiffKindLabel(item.kind)}
                                </span>
                                {item.hasMainConflict && (
                                  <span className="text-rose-600 dark:text-rose-400 font-medium">
                                    · Main Overlap
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-[#A5A9B5] mt-0.5">
                                {item.details}
                              </div>
                            </div>
                          </div>
                          <span className="font-mono text-[11px] text-slate-500 dark:text-[#A5A9B5] tabular-nums shrink-0">
                            {item.metricsDelta}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* 2. Grading Rules */}
              {diff.gradingRules.length > 0 && (
                <section className="space-y-2">
                  <h3 className="text-xs font-semibold text-slate-500 dark:text-[#A5A9B5] flex items-center gap-1.5">
                    <Sliders className="w-3.5 h-3.5" />
                    Grading Rules ({diff.gradingRules.length})
                  </h3>
                  <div className="divide-y divide-slate-200 dark:divide-white/10 border border-slate-200 dark:border-white/10 rounded-lg overflow-hidden">
                    {diff.gradingRules.map((item) => {
                      const checked = selection.gradingRuleIds.includes(item.ruleId);
                      return (
                        <label
                          key={item.ruleId}
                          className="flex items-center justify-between gap-3 px-4 py-3 bg-white dark:bg-[#171C28]/60 hover:bg-slate-50 dark:hover:bg-white/[0.03] cursor-pointer text-xs"
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleItem('gradingRuleIds', item.ruleId)}
                              className="mt-0.5 rounded border-slate-300 dark:border-white/20 accent-[#C8A96B]"
                            />
                            <div>
                              <div className="font-medium text-slate-900 dark:text-[#F5F5F7] flex flex-wrap items-center gap-2">
                                <span>{item.label}</span>
                                <span className={`font-medium ${kindColor(item.kind)}`}>
                                  {getDiffKindLabel(item.kind)}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-[#A5A9B5] mt-0.5">
                                {item.details}
                              </div>
                            </div>
                          </div>
                          <span className="font-mono text-[11px] text-slate-500 dark:text-[#A5A9B5] shrink-0">
                            {item.affectedSizes.join(', ')}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* 3. Body Measurements & Base Size */}
              {diff.measurements.length > 0 && (
                <section className="space-y-2">
                  <h3 className="text-xs font-semibold text-slate-500 dark:text-[#A5A9B5] flex items-center gap-1.5">
                    <Ruler className="w-3.5 h-3.5" />
                    Measurements &amp; Sizing ({diff.measurements.length})
                  </h3>
                  <div className="divide-y divide-slate-200 dark:divide-white/10 border border-slate-200 dark:border-white/10 rounded-lg overflow-hidden">
                    {diff.measurements.map((item) => {
                      const fieldKey = String(item.field);
                      const checked = selection.measurementFields.includes(fieldKey);
                      return (
                        <label
                          key={fieldKey}
                          className="flex items-center justify-between gap-3 px-4 py-3 bg-white dark:bg-[#171C28]/60 hover:bg-slate-50 dark:hover:bg-white/[0.03] cursor-pointer text-xs"
                        >
                          <div className="flex items-center gap-3">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleItem('measurementFields', fieldKey)}
                              className="rounded border-slate-300 dark:border-white/20 accent-[#C8A96B]"
                            />
                            <div>
                              <span className="font-medium text-slate-900 dark:text-[#F5F5F7]">
                                {item.label}
                              </span>
                              <span className="ml-2 text-[11px] text-slate-500 dark:text-[#A5A9B5] font-mono tabular-nums">
                                {item.baseValue} → {item.sandboxValue}
                              </span>
                            </div>
                          </div>
                          <span className="font-mono text-[11px] font-semibold text-amber-600 dark:text-[#C8A96B] tabular-nums">
                            {item.deltaLabel}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* 4. Garment Illustration Vector Paths */}
              {diff.garmentPaths.length > 0 && (
                <section className="space-y-2">
                  <h3 className="text-xs font-semibold text-slate-500 dark:text-[#A5A9B5] flex items-center gap-1.5">
                    <PenTool className="w-3.5 h-3.5" />
                    Garment Vector Paths ({diff.garmentPaths.length})
                  </h3>
                  <div className="divide-y divide-slate-200 dark:divide-white/10 border border-slate-200 dark:border-white/10 rounded-lg overflow-hidden">
                    {diff.garmentPaths.map((item) => {
                      const checked = selection.garmentPathIds.includes(item.id);
                      return (
                        <label
                          key={item.id}
                          className="flex items-center justify-between gap-3 px-4 py-3 bg-white dark:bg-[#171C28]/60 hover:bg-slate-50 dark:hover:bg-white/[0.03] cursor-pointer text-xs"
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleItem('garmentPathIds', item.id)}
                              className="mt-0.5 rounded border-slate-300 dark:border-white/20 accent-[#C8A96B]"
                            />
                            <div className="min-w-0">
                              <div className="font-medium text-slate-900 dark:text-[#F5F5F7] flex flex-wrap items-center gap-2">
                                <span>{item.name}</span>
                                <span className={`font-medium ${kindColor(item.kind)}`}>
                                  {getDiffKindLabel(item.kind)}
                                </span>
                                {item.hasMainConflict && (
                                  <span className="text-rose-600 dark:text-rose-400 font-medium">
                                    · Main Overlap
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-[#A5A9B5] mt-0.5">
                                {item.details}
                              </div>
                            </div>
                          </div>
                          <span className="text-[11px] text-slate-500 dark:text-[#A5A9B5] capitalize shrink-0">
                            {item.view} view
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* 5. Garment Layers */}
              {diff.garmentLayers.length > 0 && (
                <section className="space-y-2">
                  <h3 className="text-xs font-semibold text-slate-500 dark:text-[#A5A9B5] flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5" />
                    Garment Layers ({diff.garmentLayers.length})
                  </h3>
                  <div className="divide-y divide-slate-200 dark:divide-white/10 border border-slate-200 dark:border-white/10 rounded-lg overflow-hidden">
                    {diff.garmentLayers.map((item) => {
                      const checked = selection.garmentLayerIds.includes(item.id);
                      return (
                        <label
                          key={item.id}
                          className="flex items-center justify-between gap-3 px-4 py-3 bg-white dark:bg-[#171C28]/60 hover:bg-slate-50 dark:hover:bg-white/[0.03] cursor-pointer text-xs"
                        >
                          <div className="flex items-center gap-3">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleItem('garmentLayerIds', item.id)}
                              className="rounded border-slate-300 dark:border-white/20 accent-[#C8A96B]"
                            />
                            <div>
                              <span className="font-medium text-slate-900 dark:text-[#F5F5F7]">
                                {item.name}
                              </span>
                              <span className={`ml-2 font-medium ${kindColor(item.kind)}`}>
                                {getDiffKindLabel(item.kind)}
                              </span>
                              <span className="ml-2 text-[11px] text-slate-500 dark:text-[#A5A9B5]">
                                · {item.details}
                              </span>
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </section>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0b0e16] flex flex-wrap items-center justify-between gap-4">
          <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-[#A5A9B5] cursor-pointer">
            <input
              type="checkbox"
              checked={archiveAfterMerge}
              onChange={(e) => setArchiveAfterMerge(e.target.checked)}
              className="rounded border-slate-300 dark:border-white/20 accent-[#C8A96B]"
            />
            <span>Remove sandbox branch and return to Main after merge</span>
          </label>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium rounded-md border border-slate-200 dark:border-white/15 bg-white dark:bg-[#171C28] text-slate-700 dark:text-[#F5F5F7] hover:bg-slate-50 dark:hover:bg-white/10"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={selectedTotal === 0}
              onClick={() => onConfirmMerge(selection, archiveAfterMerge)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-slate-900 dark:bg-[#C8A96B] text-white dark:text-[#080A10] disabled:opacity-40 hover:opacity-95 transition-opacity"
            >
              <Check className="w-3.5 h-3.5" />
              Merge {selectedTotal} Selected {selectedTotal === 1 ? 'Change' : 'Changes'} into Main
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
