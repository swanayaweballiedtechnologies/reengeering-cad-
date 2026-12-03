import React, { useState } from 'react';
import {
  Clock,
  Download,
  History,
  Image as ImageIcon,
  Plus,
} from 'lucide-react';
import { CollectionGarmentItem, ReachCadProject } from '../../types/cad';
import { exportNativeProjectFile } from '../../engine/exporters';

interface CollectionStudioProps {
  project: ReachCadProject;
  onUpdate: (updater: (prev: ReachCadProject) => ReachCadProject) => void;
}

export const CollectionStudio: React.FC<CollectionStudioProps> = ({
  project,
  onUpdate,
}) => {
  const { collection, revisions } = project;
  const [newGarmentName, setNewGarmentName] = useState('');
  const [newRevisionNote, setNewRevisionNote] = useState('');
  const [failedImages, setFailedImages] = useState<Set<string>>(new Set());

  const totalEstCost = collection.catalog.reduce((s, g) => s + g.estUnitCost, 0);
  const totalWholesale = collection.catalog.reduce((s, g) => s + g.targetWholesale, 0);
  const avgMargin =
    totalWholesale > 0
      ? (((totalWholesale - totalEstCost) / totalWholesale) * 100).toFixed(1)
      : '0.0';

  function handleAddCatalogGarment() {
    if (!newGarmentName.trim()) return;
    const item: CollectionGarmentItem = {
      id: `cat-${Date.now()}`,
      styleCode: `RC-SS27-0${25 + collection.catalog.length}`,
      name: newGarmentName.trim(),
      category: 'Collection Capsule',
      status: 'Draft',
      targetWholesale: 185,
      targetRetail: 460,
      estUnitCost: 78,
      colourHex: collection.colourStory[0]?.hex ?? '#2B303A',
    };
    onUpdate((prev) => ({
      ...prev,
      collection: {
        ...prev.collection,
        catalog: [...prev.collection.catalog, item],
      },
    }));
    setNewGarmentName('');
  }

  function handleSaveRevision() {
    const note = newRevisionNote.trim() || 'Manual atelier checkpoint saved.';
    const nextNum = revisions.length + 1;
    onUpdate((prev) => ({
      ...prev,
      revisions: [
        {
          id: `rev-${Date.now()}`,
          version: `v1.0.${nextNum + 2}`,
          timestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),
          author: 'Studio Lead',
          summary: note,
        },
        ...prev.revisions,
      ],
    }));
    setNewRevisionNote('');
  }

  return (
    <div className="h-full overflow-y-auto bg-[#F4F5F7] dark:bg-[#080A10] p-5">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Collection Header & Metrics */}
        <div className="bg-white dark:bg-[#171C28]/85 dark:backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs text-slate-500">
              {collection.season} {collection.year} · Seasonal Line Plan
            </div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              {collection.collectionName}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <div>
              <div className="text-[11px] text-slate-500">Styles in Collection</div>
              <div className="text-lg font-semibold font-mono tabular-nums">
                {collection.catalog.length}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Avg. Wholesale Margin</div>
              <div className="text-lg font-semibold font-mono tabular-nums text-emerald-600">
                {avgMargin}%
              </div>
            </div>
            <button
              onClick={() => exportNativeProjectFile(project, 'rcol')}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-900 dark:bg-blue-600 text-white rounded-md hover:bg-slate-800 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Export .rcol
            </button>
          </div>
        </div>

        {/* Colour Story Strip */}
        <div className="bg-white dark:bg-[#171C28]/85 dark:backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-lg p-5">
          <h3 className="text-xs font-semibold text-slate-500 mb-3">
            Seasonal Colour Story
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {collection.colourStory.map((c, idx) => (
              <div
                key={idx}
                className="border border-slate-200 dark:border-slate-800 rounded-md overflow-hidden"
              >
                <div className="h-14 w-full" style={{ backgroundColor: c.hex }} />
                <div className="p-2 text-xs">
                  <div className="font-medium text-slate-900 dark:text-white truncate">
                    {c.name}
                  </div>
                  <div className="font-mono text-[11px] text-slate-500">{c.hex}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Mood Board */}
        <div className="bg-white dark:bg-[#171C28]/85 dark:backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-lg p-5">
          <h3 className="text-xs font-semibold text-slate-500 mb-3">
            Atelier Mood Board & Reference Library
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {collection.moodBoard.map((card) => {
              const isBroken = failedImages.has(card.id);
              return (
                <div
                  key={card.id}
                  className="border border-slate-200 dark:border-slate-800 rounded-md overflow-hidden flex flex-col bg-slate-50/40 dark:bg-slate-900/40"
                >
                  <div className="aspect-[4/3] w-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    {isBroken ? (
                      <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center text-slate-400">
                        <ImageIcon className="w-6 h-6 mb-1.5" />
                        <span className="text-xs font-medium">{card.title}</span>
                      </div>
                    ) : (
                      <img
                        src={card.imageUrl}
                        alt={card.title}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => new Set(prev).add(card.id))
                        }
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>
                  <div className="p-3">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      {card.title}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                      {card.caption}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Garment Catalog & Costing + Revision History */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 bg-white dark:bg-[#171C28]/85 dark:backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-lg p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h3 className="text-xs font-semibold text-slate-500">
                Collection Garment Catalog & Costing Estimates
              </h3>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={newGarmentName}
                  onChange={(e) => setNewGarmentName(e.target.value)}
                  placeholder="Add style to collection..."
                  className="px-2.5 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <button
                  onClick={handleAddCatalogGarment}
                  className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-slate-900 dark:bg-blue-600 text-white rounded"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 text-left">
                    <th className="py-2 pr-3 font-medium">Style</th>
                    <th className="py-2 pr-3 font-medium">Garment Name</th>
                    <th className="py-2 pr-3 font-medium">Status</th>
                    <th className="py-2 pr-3 font-medium text-right">FOB Cost</th>
                    <th className="py-2 pr-3 font-medium text-right">Wholesale</th>
                    <th className="py-2 font-medium text-right">RRP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {collection.catalog.map((g) => (
                    <tr key={g.id}>
                      <td className="py-2.5 pr-3 font-mono text-slate-500">{g.styleCode}</td>
                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-3 h-3 rounded-xs border border-slate-300 shrink-0"
                            style={{ backgroundColor: g.colourHex }}
                          />
                          <span className="font-medium text-slate-900 dark:text-white">
                            {g.name}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-300">
                        {g.status}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono tabular-nums">
                        ${g.estUnitCost}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono tabular-nums">
                        ${g.targetWholesale}
                      </td>
                      <td className="py-2.5 text-right font-mono tabular-nums font-medium">
                        ${g.targetRetail}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Revision History */}
          <div className="bg-white dark:bg-[#171C28]/85 dark:backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-lg p-5 flex flex-col">
            <h3 className="text-xs font-semibold text-slate-500 flex items-center gap-1.5 mb-3">
              <History className="w-3.5 h-3.5" />
              Design Revision History
            </h3>
            <div className="flex gap-1.5 mb-3">
              <input
                type="text"
                value={newRevisionNote}
                onChange={(e) => setNewRevisionNote(e.target.value)}
                placeholder="Revision note..."
                className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <button
                onClick={handleSaveRevision}
                className="px-2.5 py-1.5 text-xs font-medium bg-slate-900 dark:bg-blue-600 text-white rounded whitespace-nowrap"
              >
                Log Rev
              </button>
            </div>
            <div className="space-y-2.5 flex-1 overflow-y-auto">
              {revisions.map((rev) => (
                <div
                  key={rev.id}
                  className="p-2.5 rounded border border-slate-200 dark:border-slate-800 text-xs"
                >
                  <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1">
                    <span className="font-mono font-semibold text-blue-600">
                      {rev.version}
                    </span>
                    <span className="flex items-center gap-1 font-mono tabular-nums">
                      <Clock className="w-3 h-3" />
                      {rev.timestamp}
                    </span>
                  </div>
                  <p className="text-slate-700 dark:text-slate-200">{rev.summary}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
