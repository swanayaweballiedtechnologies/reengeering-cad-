import React, { useState } from 'react';
import {
  Smartphone,
  QrCode,
  Ruler,
  Eye,
  CheckCircle2,
  RefreshCw,
  Layers,
  ChevronRight,
  Maximize2,
  ArrowLeft,
  Sparkles,
  Wifi,
  HardDrive,
  UserCheck,
  Send,
  Plus,
  Trash2,
} from 'lucide-react';
import { ReachCadProject } from '../../types/cad';

interface MobileCompanionViewProps {
  project: ReachCadProject;
  onUpdateProject: (updater: (prev: ReachCadProject) => ReachCadProject) => void;
  onExitCompanion: () => void;
}

interface FittingNote {
  id: string;
  timestamp: string;
  clientName: string;
  garmentZone: 'Chest & Bust' | 'Waistline' | 'Shoulder Pitch' | 'Sleeve Length' | 'Hem / Sweep';
  adjustmentMm: number;
  note: string;
  status: 'pending_draft' | 'applied';
}

export const MobileCompanionView: React.FC<MobileCompanionViewProps> = ({
  project,
  onUpdateProject,
  onExitCompanion,
}) => {
  const [activeTab, setActiveTab] = useState<'inspect' | 'measure' | 'fittings' | 'pair'>('inspect');
  const [pairingCode, setPairingCode] = useState('SWAN-8492');
  const [isPaired, setIsPaired] = useState(true);
  const [rotationAngle, setRotationAngle] = useState(45);
  const [activeSize, setActiveSize] = useState<'M' | 'XS' | 'S' | 'L' | 'XL' | 'XXL'>('M');

  // Fitting notes state
  const [fittingNotes, setFittingNotes] = useState<FittingNote[]>([
    {
      id: 'fit-1',
      timestamp: 'Today, 11:20 AM',
      clientName: 'Atelier Sample Fit Model #04',
      garmentZone: 'Waistline',
      adjustmentMm: -12,
      note: 'Take in side seams at natural waist for closer hourglass contour.',
      status: 'pending_draft',
    },
    {
      id: 'fit-2',
      timestamp: 'Yesterday, 3:45 PM',
      clientName: 'Private Client Couture',
      garmentZone: 'Sleeve Length',
      adjustmentMm: 15,
      note: 'Extend two-piece sleeve by 15mm to reach wrist knuckle properly.',
      status: 'applied',
    },
  ]);

  const [newClient, setNewClient] = useState('');
  const [newZone, setNewZone] = useState<FittingNote['garmentZone']>('Waistline');
  const [newAdjustment, setNewAdjustment] = useState(0);
  const [newNoteText, setNewNoteText] = useState('');

  const handleAddFitting = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoteText.trim()) return;
    const item: FittingNote = {
      id: `fit-${Date.now()}`,
      timestamp: 'Just now',
      clientName: newClient.trim() || 'Walk-in Client',
      garmentZone: newZone,
      adjustmentMm: Number(newAdjustment) || 0,
      note: newNoteText.trim(),
      status: 'pending_draft',
    };
    setFittingNotes([item, ...fittingNotes]);
    setNewNoteText('');
    setNewAdjustment(0);
  };

  const handleUpdateMeasurement = (key: keyof typeof project.measurements, val: number) => {
    onUpdateProject((prev) => ({
      ...prev,
      measurements: {
        ...prev.measurements,
        [key]: val,
      },
    }));
  };

  return (
    <div className="min-h-screen bg-[#080A10] text-[#F5F5F7] flex flex-col font-sans select-none">
      {/* Mobile Companion Header */}
      <header className="px-4 py-3 bg-[#171C28]/90 backdrop-blur-md border-b border-white/10 flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center gap-2.5">
          <button
            onClick={onExitCompanion}
            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/80 transition-colors"
            title="Return to Studio"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-sm tracking-wide text-white">SWANSTICHORA</span>
              <span className="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold bg-[#C8A96B] text-black uppercase">
                Mobile
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-[10px] text-white/50">
              <span className="truncate max-w-[140px] text-white/80">{project.projectName}</span>
              <span>•</span>
              <span className="flex items-center gap-1 text-emerald-400">
                <Wifi className="w-2.5 h-2.5" /> Paired
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('pair')}
            className={`px-2 py-1 rounded text-xs flex items-center gap-1 border transition-colors ${
              activeTab === 'pair'
                ? 'bg-[#C8A96B]/20 text-[#C8A96B] border-[#C8A96B]/40'
                : 'bg-white/5 text-white/70 border-white/10 hover:bg-white/10'
            }`}
          >
            <QrCode className="w-3.5 h-3.5" />
            <span className="font-mono text-[11px]">{pairingCode}</span>
          </button>
          <button
            onClick={onExitCompanion}
            className="px-2.5 py-1 rounded bg-[#C8A96B] text-black text-xs font-bold hover:opacity-90"
          >
            Desktop CAD
          </button>
        </div>
      </header>

      {/* Main Body */}
      <main className="flex-1 p-4 pb-24 overflow-y-auto max-w-2xl mx-auto w-full space-y-4">
        {/* TAB 1: 3D / Garment Touch Inspection */}
        {activeTab === 'inspect' && (
          <div className="space-y-4">
            {/* 3D Touch Canvas Card */}
            <div className="p-4 rounded-2xl bg-[#171C28]/80 border border-white/10 shadow-xl space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white flex items-center gap-1.5">
                  <Eye className="w-4 h-4 text-[#8C9EFF]" /> 3D Touch Simulation &amp; Drape
                </span>
                <span className="text-[11px] font-mono text-[#C8A96B]">
                  {project.textile.designName || 'Wool Blend'} ({project.season})
                </span>
              </div>

              {/* Interactive SVG Mannequin simulation */}
              <div
                className="relative h-64 rounded-xl bg-gradient-to-b from-black/60 to-[#0F131D] border border-white/5 flex items-center justify-center overflow-hidden touch-pan-x cursor-grab"
                onTouchMove={(e) => {
                  const touch = e.touches[0];
                  if (touch) {
                    setRotationAngle((prev) => (prev + 2) % 360);
                  }
                }}
              >
                <div
                  className="transition-transform duration-100 flex flex-col items-center"
                  style={{ transform: `rotateY(${rotationAngle}deg)` }}
                >
                  <svg width="180" height="220" viewBox="0 0 180 220" className="drop-shadow-2xl">
                    <defs>
                      <linearGradient id="mobileGarmentGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#C8A96B" stopOpacity="0.9" />
                        <stop offset="50%" stopColor="#1E2430" stopOpacity="0.85" />
                        <stop offset="100%" stopColor="#8C9EFF" stopOpacity="0.8" />
                      </linearGradient>
                    </defs>
                    {/* Head / Neck */}
                    <circle cx="90" cy="22" r="14" fill="#2C3242" stroke="#8C9EFF" strokeWidth="1" />
                    <rect x="85" y="34" width="10" height="12" fill="#2C3242" />

                    {/* Torso & Drape */}
                    <path
                      d="M60 46 L120 46 L130 95 L116 140 L64 140 L50 95 Z"
                      fill="url(#mobileGarmentGrad)"
                      stroke="#FFFFFF40"
                      strokeWidth="1.5"
                    />
                    {/* Lapel / Silhouette lines */}
                    <path d="M75 46 L90 85 L105 46" fill="none" stroke="#C8A96B" strokeWidth="2" />
                    <path d="M90 85 L90 140" fill="none" stroke="#FFFFFF30" strokeDasharray="3,3" />

                    {/* Sleeves */}
                    <path d="M60 46 L40 100 L48 104 L68 56 Z" fill="#1E2430" stroke="#8C9EFF" strokeWidth="1" />
                    <path d="M120 46 L140 100 L132 104 L112 56 Z" fill="#1E2430" stroke="#8C9EFF" strokeWidth="1" />

                    {/* Skirt / Lower garment */}
                    <path
                      d="M64 140 L116 140 L126 210 L54 210 Z"
                      fill="#121622"
                      stroke="#FFFFFF20"
                      strokeWidth="1.5"
                    />
                  </svg>
                </div>

                <div className="absolute bottom-2.5 left-3 px-2 py-0.5 rounded bg-black/60 text-[10px] text-white/50 border border-white/5">
                  Drag touch to rotate 360° ({rotationAngle}°)
                </div>

                <div className="absolute top-2.5 right-3 flex items-center gap-1">
                  {(['XS', 'S', 'M', 'L', 'XL'] as const).map((sz) => (
                    <button
                      key={sz}
                      onClick={() => setActiveSize(sz)}
                      className={`w-6 h-6 rounded text-[10px] font-bold transition-all ${
                        activeSize === sz
                          ? 'bg-[#C8A96B] text-black shadow'
                          : 'bg-white/10 text-white/60 hover:text-white'
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>

              {/* Spec Highlights */}
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2 rounded-lg bg-white/[0.02] border border-white/5">
                  <span className="text-[10px] text-white/50 block">Pattern Pieces</span>
                  <span className="text-sm font-bold text-white font-mono">{project.patterns.length} pcs</span>
                </div>
                <div className="p-2 rounded-lg bg-white/[0.02] border border-white/5">
                  <span className="text-[10px] text-white/50 block">Base Size</span>
                  <span className="text-sm font-bold text-[#C8A96B] font-mono">{activeSize} (EU 38)</span>
                </div>
                <div className="p-2 rounded-lg bg-white/[0.02] border border-white/5">
                  <span className="text-[10px] text-white/50 block">Fabric Weight</span>
                  <span className="text-sm font-bold text-white font-mono">
                    {project.textile.swatches[0]?.weightGsm || 280} GSM
                  </span>
                </div>
              </div>
            </div>

            {/* Quick Garment Summary */}
            <div className="p-4 rounded-2xl bg-[#171C28]/80 border border-white/10 space-y-2">
              <h3 className="text-xs font-semibold text-white uppercase tracking-wider">
                Production Specification
              </h3>
              <p className="text-xs text-white/70 leading-relaxed">
                {project.techPack.stitchingSpec || 'ISO 301 Lockstitch @ 12 SPI with clean-finished interior seams.'}
              </p>
              <div className="pt-2 border-t border-white/5 flex items-center justify-between text-xs text-white/50">
                <span>Category: {project.techPack.category}</span>
                <span>BOM Items: {project.techPack.bom.length}</span>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: Measurements Capture */}
        {activeTab === 'measure' && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-[#171C28]/80 border border-white/10 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Ruler className="w-4 h-4 text-[#C8A96B]" /> Live Client Measurement Capture
                  </h3>
                  <p className="text-xs text-white/50">
                    Millimetric precision tape readings synced live to CAD pattern geometry
                  </p>
                </div>
                <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  Live Sync
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {[
                  { key: 'bust', label: 'Bust / Chest', min: 700, max: 1400, step: 5 },
                  { key: 'waist', label: 'Natural Waist', min: 500, max: 1300, step: 5 },
                  { key: 'hip', label: 'Full Hip', min: 700, max: 1500, step: 5 },
                  { key: 'acrossShoulder', label: 'Across Shoulder', min: 300, max: 600, step: 2 },
                  { key: 'neckGirth', label: 'Neck Girth', min: 280, max: 500, step: 2 },
                  { key: 'sleeveLength', label: 'Sleeve Length', min: 450, max: 800, step: 5 },
                  { key: 'inseam', label: 'Inseam Leg', min: 600, max: 950, step: 5 },
                  { key: 'totalHeight', label: 'Total Height', min: 1400, max: 2100, step: 5 },
                ].map((item) => {
                  const val = project.measurements[item.key as keyof typeof project.measurements] || 850;
                  return (
                    <div
                      key={item.key}
                      className="p-3 rounded-xl bg-white/[0.02] border border-white/5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-white/70">{item.label}</span>
                        <span className="font-mono font-bold text-[#C8A96B]">{val} mm</span>
                      </div>
                      <input
                        type="range"
                        min={item.min}
                        max={item.max}
                        step={item.step}
                        value={val}
                        onChange={(e) =>
                          handleUpdateMeasurement(
                            item.key as keyof typeof project.measurements,
                            Number(e.target.value)
                          )
                        }
                        className="w-full accent-[#C8A96B]"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: Client Fitting Notes */}
        {activeTab === 'fittings' && (
          <div className="space-y-4">
            {/* New Fitting Record Form */}
            <form
              onSubmit={handleAddFitting}
              className="p-4 rounded-2xl bg-[#171C28]/80 border border-white/10 space-y-3"
            >
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-[#8C9EFF]" /> Record Client Fitting Feedback
              </h3>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <input
                  type="text"
                  placeholder="Client / Model Name"
                  value={newClient}
                  onChange={(e) => setNewClient(e.target.value)}
                  className="p-2 rounded bg-black/40 border border-white/10 text-white placeholder-white/40"
                />
                <select
                  value={newZone}
                  onChange={(e) => setNewZone(e.target.value as FittingNote['garmentZone'])}
                  className="p-2 rounded bg-black/40 border border-white/10 text-white"
                >
                  <option value="Chest & Bust">Chest &amp; Bust</option>
                  <option value="Waistline">Waistline</option>
                  <option value="Shoulder Pitch">Shoulder Pitch</option>
                  <option value="Sleeve Length">Sleeve Length</option>
                  <option value="Hem / Sweep">Hem / Sweep</option>
                </select>
              </div>

              <div className="flex items-center gap-3 text-xs">
                <span className="text-white/60">Pattern Delta:</span>
                <input
                  type="number"
                  value={newAdjustment}
                  onChange={(e) => setNewAdjustment(Number(e.target.value))}
                  className="w-20 p-1.5 rounded bg-black/40 border border-white/10 text-white font-mono text-center"
                />
                <span className="text-white/40 font-mono">mm (+/- ease)</span>
              </div>

              <textarea
                rows={2}
                placeholder="Specific atelier notes (e.g. adjust dart apex 10mm lower for posture correction)..."
                value={newNoteText}
                onChange={(e) => setNewNoteText(e.target.value)}
                className="w-full p-2.5 rounded-lg bg-black/40 border border-white/10 text-xs text-white placeholder-white/40"
              />

              <button
                type="submit"
                className="w-full py-2 rounded-lg bg-gradient-to-r from-[#C8A96B] to-[#b3955b] text-black text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" /> Save Fitting Note to CAD Project
              </button>
            </form>

            {/* List of Fitting Notes */}
            <div className="space-y-2">
              {fittingNotes.map((note) => (
                <div
                  key={note.id}
                  className="p-3.5 rounded-xl bg-[#171C28]/60 border border-white/5 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-white">{note.clientName}</span>
                    <span className="text-[11px] text-white/40">{note.timestamp}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="px-2 py-0.5 rounded bg-white/10 text-[#C8A96B] font-medium text-[11px]">
                      {note.garmentZone}
                    </span>
                    <span
                      className={`font-mono font-bold text-[11px] ${
                        note.adjustmentMm > 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {note.adjustmentMm > 0 ? `+${note.adjustmentMm}` : note.adjustmentMm} mm
                    </span>
                    <span className="text-[10px] text-white/40">
                      {note.status === 'applied' ? '✓ Applied in Pattern' : '○ Pending Draft'}
                    </span>
                  </div>
                  <p className="text-xs text-white/70">{note.note}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: QR Device Pairing */}
        {activeTab === 'pair' && (
          <div className="p-6 rounded-2xl bg-[#171C28]/80 border border-white/10 text-center space-y-4">
            <div className="w-12 h-12 mx-auto rounded-xl bg-gradient-to-br from-[#C8A96B] to-[#8C9EFF] flex items-center justify-center text-black">
              <QrCode className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Pair with Workstation</h3>
              <p className="text-xs text-white/60 mt-1 max-w-sm mx-auto">
                Scan this code or enter the 8-character PIN on your desktop SWANSTICHORA workstation
                to synchronize active project states over local encrypted WebSocket.
              </p>
            </div>

            {/* Simulated QR Code matrix */}
            <div className="w-48 h-48 mx-auto bg-white p-3 rounded-2xl shadow-2xl flex flex-col items-center justify-center space-y-2">
              <div className="grid grid-cols-6 gap-1 w-full h-full p-2 bg-slate-900 rounded-lg">
                {Array.from({ length: 36 }).map((_, i) => (
                  <div
                    key={i}
                    className={`rounded-xs ${
                      (i * 7 + 3) % 2 === 0 ? 'bg-white' : 'bg-transparent'
                    }`}
                  />
                ))}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-black/40 border border-white/10 inline-block font-mono text-lg font-bold text-[#C8A96B] tracking-widest">
              {pairingCode}
            </div>

            <div className="flex items-center justify-center gap-4 text-xs text-white/50">
              <span className="flex items-center gap-1.5 text-emerald-400">
                <CheckCircle2 className="w-4 h-4" /> Local P2P Active
              </span>
              <span>•</span>
              <span>Ed25519 Verified Token</span>
            </div>
          </div>
        )}
      </main>

      {/* Mobile Fixed Bottom Nav */}
      <nav className="fixed bottom-0 inset-x-0 bg-[#0F131D]/95 backdrop-blur-lg border-t border-white/10 px-4 py-2 flex items-center justify-around z-40">
        {[
          { id: 'inspect', label: '3D Drape', icon: Eye },
          { id: 'measure', label: 'Tape (mm)', icon: Ruler },
          { id: 'fittings', label: 'Fittings', icon: UserCheck },
          { id: 'pair', label: 'Pair Workstation', icon: QrCode },
        ].map((tab) => {
          const Icon = tab.icon;
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`flex flex-col items-center gap-1 py-1 px-3 rounded-xl transition-all ${
                isSelected
                  ? 'text-[#C8A96B] scale-105'
                  : 'text-white/50 hover:text-white/80'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-semibold">{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
