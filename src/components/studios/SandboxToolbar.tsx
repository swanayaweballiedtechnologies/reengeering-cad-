import React, { useState } from 'react';
import {
  FlaskConical,
  GitBranch,
  GitMerge,
  Plus,
  Trash2,
  X,
  ArrowLeft,
  AlertTriangle,
} from 'lucide-react';
import { ReachCadProject } from '../../types/cad';
import { SandboxBranch, SandboxDiffSummary, SandboxOriginStudio } from '../../types/sandbox';

interface SandboxToolbarProps {
  mainProject: ReachCadProject;
  branches: SandboxBranch[];
  activeBranch: SandboxBranch | null;
  activeDiff: SandboxDiffSummary | null;
  currentStudio: SandboxOriginStudio | 'other';
  onSelectBranch: (branchId: string | null) => void;
  onCreateBranch: (name: string, notes: string) => void;
  onOpenMergeModal: () => void;
  onDiscardBranch: (branchId: string) => void;
}

export const SandboxToolbar: React.FC<SandboxToolbarProps> = ({
  branches,
  activeBranch,
  activeDiff,
  currentStudio,
  onSelectBranch,
  onCreateBranch,
  onOpenMergeModal,
  onDiscardBranch,
}) => {
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [confirmDiscardId, setConfirmDiscardId] = useState<string | null>(null);

  function handleSubmitCreate(e: React.FormEvent) {
    e.preventDefault();
    const defaultLabel =
      currentStudio === 'pattern'
        ? `Pattern Grading Study ${branches.length + 1}`
        : `Garment Styling Study ${branches.length + 1}`;
    onCreateBranch(newName.trim() || defaultLabel, newNotes.trim());
    setNewName('');
    setNewNotes('');
    setCreating(false);
  }

  return (
    <div
      className={`no-print shrink-0 px-5 py-2 border-b flex flex-wrap items-center justify-between gap-3 text-xs transition-colors ${
        activeBranch
          ? 'bg-amber-50/90 dark:bg-[#1f1a10] border-amber-200 dark:border-[#C8A96B]/35 text-slate-900 dark:text-[#F5F5F7]'
          : 'bg-white dark:bg-[#111520] border-slate-200 dark:border-white/10 text-slate-700 dark:text-[#A5A9B5]'
      }`}
    >
      {/* Left: Active Mode & Branch Selector */}
      <div className="flex flex-wrap items-center gap-2.5 min-w-0">
        <div className="flex items-center gap-1.5 font-semibold whitespace-nowrap shrink-0">
          {activeBranch ? (
            <>
              <FlaskConical className="w-3.5 h-3.5 text-amber-600 dark:text-[#C8A96B]" />
              <span className="text-amber-800 dark:text-[#C8A96B]">Sandbox Mode</span>
            </>
          ) : (
            <>
              <GitBranch className="w-3.5 h-3.5 text-blue-600 dark:text-[#8C9EFF]" />
              <span className="text-slate-800 dark:text-[#F5F5F7]">Main Production</span>
            </>
          )}
        </div>

        <span aria-hidden="true" className="text-slate-300 dark:text-white/20">
          ·
        </span>

        {/* Branch Switcher */}
        <div className="flex items-center gap-1.5">
          <label htmlFor="sandbox-branch-select" className="sr-only">
            Active Design Branch
          </label>
          <select
            id="sandbox-branch-select"
            value={activeBranch ? activeBranch.id : 'main'}
            onChange={(e) => onSelectBranch(e.target.value === 'main' ? null : e.target.value)}
            className="px-2.5 py-1 text-xs font-medium rounded border border-slate-200 dark:border-white/15 bg-white dark:bg-[#080A10] text-slate-900 dark:text-[#F5F5F7] focus:outline-none focus:border-blue-500 dark:focus:border-[#C8A96B]"
          >
            <option value="main">Main Production (Live)</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                Sandbox: {b.name}
              </option>
            ))}
          </select>

          {!creating && (
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded border border-slate-200 dark:border-white/15 bg-white dark:bg-[#171C28] text-slate-800 dark:text-[#F5F5F7] hover:border-blue-500 dark:hover:border-[#C8A96B] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5 text-amber-600 dark:text-[#C8A96B]" />
              New Sandbox
            </button>
          )}
        </div>

        {/* Active Sandbox Metadata */}
        {activeBranch && activeDiff && (
          <div className="hidden lg:flex items-center gap-2 text-[11px] text-slate-600 dark:text-[#A5A9B5] tabular-nums">
            <span aria-hidden="true">·</span>
            <span>Forked from {activeBranch.originStudio === 'pattern' ? 'Pattern Studio' : 'Garment Studio'}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono font-medium text-amber-800 dark:text-[#C8A96B]">
              {activeDiff.totalChanges} {activeDiff.totalChanges === 1 ? 'change' : 'changes'}
            </span>
            {activeDiff.conflictCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 font-medium">
                  <AlertTriangle className="w-3 h-3" />
                  {activeDiff.conflictCount} main overlap
                </span>
              </>
            )}
          </div>
        )}
      </div>

      {/* Inline New Sandbox Creation Form */}
      {creating && (
        <form
          onSubmit={handleSubmitCreate}
          className="flex flex-wrap items-center gap-2 bg-slate-50 dark:bg-[#080A10]/90 px-2.5 py-1.5 rounded border border-slate-200 dark:border-white/15"
        >
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder={
              currentStudio === 'pattern'
                ? 'e.g. Relaxed Sleeve Grading +15mm'
                : 'e.g. Asymmetric Collar Study'
            }
            autoFocus
            className="px-2 py-1 text-xs rounded border border-slate-200 dark:border-white/15 bg-white dark:bg-[#171C28] text-slate-900 dark:text-[#F5F5F7] w-52"
          />
          <input
            type="text"
            value={newNotes}
            onChange={(e) => setNewNotes(e.target.value)}
            placeholder="Experiment note (optional)"
            className="hidden sm:block px-2 py-1 text-xs rounded border border-slate-200 dark:border-white/15 bg-white dark:bg-[#171C28] text-slate-900 dark:text-[#F5F5F7] w-44"
          />
          <button
            type="submit"
            className="px-3 py-1 text-xs font-semibold rounded bg-amber-600 dark:bg-[#C8A96B] text-white dark:text-[#080A10] hover:opacity-90 whitespace-nowrap shrink-0"
          >
            Create Branch
          </button>
          <button
            type="button"
            onClick={() => setCreating(false)}
            className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white"
            aria-label="Cancel creating sandbox"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </form>
      )}

      {/* Right: Sandbox Actions when active */}
      {activeBranch && !creating && (
        <div className="flex items-center gap-2 shrink-0">
          {confirmDiscardId === activeBranch.id ? (
            <div className="flex items-center gap-1.5 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded px-2 py-0.5">
              <span className="text-[11px] text-rose-700 dark:text-rose-300">
                Discard branch?
              </span>
              <button
                type="button"
                onClick={() => {
                  onDiscardBranch(activeBranch.id);
                  setConfirmDiscardId(null);
                }}
                className="px-2 py-0.5 text-[11px] font-semibold bg-rose-600 text-white rounded hover:bg-rose-700"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmDiscardId(null)}
                className="px-1.5 py-0.5 text-[11px] text-slate-600 dark:text-slate-300 hover:underline"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDiscardId(activeBranch.id)}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded border border-slate-200 dark:border-white/15 bg-white dark:bg-[#171C28] text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Discard
            </button>
          )}

          <button
            type="button"
            onClick={() => onSelectBranch(null)}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded border border-slate-200 dark:border-white/15 bg-white dark:bg-[#171C28] text-slate-700 dark:text-[#F5F5F7] hover:bg-slate-50 dark:hover:bg-white/10 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Return to Main
          </button>

          <button
            type="button"
            onClick={onOpenMergeModal}
            className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded bg-slate-900 dark:bg-[#C8A96B] text-white dark:text-[#080A10] hover:opacity-95 whitespace-nowrap shrink-0"
          >
            <GitMerge className="w-3.5 h-3.5" />
            Review &amp; Merge ({activeDiff?.totalChanges ?? 0})
          </button>
        </div>
      )}
    </div>
  );
};
