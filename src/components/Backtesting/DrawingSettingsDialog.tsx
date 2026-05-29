import React, { useState } from 'react';
import { X, Pencil, Check } from 'lucide-react';
import { cn } from '../../lib/utils';

interface DrawingSettingsDialogProps {
  drawing: any;
  onClose: () => void;
  onSave: (updates: any) => void;
}

type Tab = 'Style' | 'Text' | 'Coordinates' | 'Visibility';

const PRESET_COLORS = [
  '#ffffff', '#f1f3fb', '#d1d4dc', '#b2b5be', '#868993', '#60626d', '#434651', '#2a2e39', '#131722', '#000000',
  '#ffcdd2', '#ef9a9a', '#e57373', '#ef5350', '#f44336', '#e53935', '#d32f2f', '#c62828', '#b71c1c', '#880e4f',
  '#f8bbd0', '#f48fb1', '#f06292', '#ec407a', '#e91e63', '#d81b60', '#c2185b', '#ad1457', '#880e4f', '#4a148c',
  '#e3f2fd', '#bbdefb', '#90caf9', '#64b5f6', '#42a5f5', '#2196f3', '#1e88e5', '#1976d2', '#1565c0', '#0d47a1',
  '#e8f5e9', '#c8e6c9', '#a5d6a7', '#81c784', '#66bb6a', '#4caf50', '#43a047', '#388e3c', '#2e7d32', '#1b5e20',
  '#fffde7', '#fff9c4', '#fff59d', '#fff176', '#ffee58', '#ffeb3b', '#fdd835', '#fbc02d', '#f9a825', '#f57f17'
];

export default function DrawingSettingsDialog({
  drawing,
  onClose,
  onSave
}: DrawingSettingsDialogProps) {
  const [activeTab, setActiveTab] = useState<Tab>('Style');
  const [localUpdates, setLocalUpdates] = useState<any>({
    style: { ...drawing.style },
    text: drawing.text || '',
    points: [...drawing.points]
  });
  const [showColorPicker, setShowColorPicker] = useState<'border' | 'background' | 'text' | null>(null);

  const handleUpdate = (path: string, value: any) => {
    const parts = path.split('.');
    if (parts.length === 2) {
      setLocalUpdates((prev: any) => ({
        ...prev,
        [parts[0]]: { ...prev[parts[0]], [parts[1]]: value }
      }));
    } else {
      setLocalUpdates((prev: any) => ({ ...prev, [path]: value }));
    }
  };

  const handleSave = () => {
    onSave(localUpdates);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[10002] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div 
        className="bg-[#1e222d] w-full max-w-[480px] rounded-lg border border-[#363a45] shadow-2xl flex flex-col animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="h-14 px-5 border-b border-[#363a45] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-[14px] font-bold text-white uppercase tracking-wider">{drawing.type}</h2>
            <button className="text-[#787b86] hover:text-white">
              <Pencil className="w-3.5 h-3.5" />
            </button>
          </div>
          <button onClick={onClose} className="text-[#787b86] hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Bar */}
        <div className="flex border-b border-[#363a45] px-2">
          {(['Style', 'Text', 'Coordinates', 'Visibility'] as Tab[]).map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={cn(
                "px-5 py-3 text-[11px] font-bold transition-all relative",
                activeTab === tab ? "text-[#2962ff]" : "text-[#787b86] hover:text-[#d1d4dc]"
              )}
            >
              {tab}
              {activeTab === tab && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#2962ff]" />}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="p-6 h-[280px] overflow-y-auto custom-scrollbar">
          {activeTab === 'Style' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-8">
                <div className="space-y-2">
                  <label className="text-[10px] text-[#787b86] uppercase font-black tracking-widest">Border Color</label>
                  <button 
                    onClick={() => setShowColorPicker(showColorPicker === 'border' ? null : 'border')}
                    className="w-full h-8 rounded border border-[#363a45] bg-[#2a2e39] flex items-center justify-center"
                  >
                    <div className="w-4 h-4 rounded-full" style={{ backgroundColor: localUpdates.style?.color || '#2962ff' }} />
                  </button>
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] text-[#787b86] uppercase font-black tracking-widest">Line Style</label>
                  <select 
                    value={localUpdates.style?.lineStyle || 'solid'}
                    onChange={(e) => handleUpdate('style.lineStyle', e.target.value)}
                    className="w-full h-8 bg-[#2a2e39] border border-[#363a45] rounded px-2 text-[11px] text-[#d1d4dc] outline-none"
                  >
                    <option value="solid">Solid</option>
                    <option value="dashed">Dashed</option>
                    <option value="dotted">Dotted</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] text-[#787b86] uppercase font-black tracking-widest">Line Width</label>
                  <span className="text-[10px] text-[#d1d4dc]">{localUpdates.style?.lineWidth || 2}px</span>
                </div>
                <input 
                  type="range"
                  min="1"
                  max="5"
                  value={localUpdates.style?.lineWidth || 2}
                  onChange={(e) => handleUpdate('style.lineWidth', Number(e.target.value))}
                  className="w-full h-1 bg-[#363a45] rounded-lg appearance-none cursor-pointer accent-[#2962ff]"
                />
              </div>

              <div className="flex items-center justify-between py-2 border-t border-[#363a45]/30">
                <label className="text-[11px] text-[#d1d4dc]">Background Fill</label>
                <input 
                  type="checkbox"
                  checked={localUpdates.style?.fill !== false}
                  onChange={(e) => handleUpdate('style.fill', e.target.checked)}
                  className="w-4 h-4 accent-[#2962ff]"
                />
              </div>

              {showColorPicker === 'border' && (
                <div className="absolute left-1/2 -translate-x-1/2 top-[120px] bg-[#1e222d] border border-[#363a45] rounded-md shadow-2xl p-3 z-50 w-[240px]">
                  <div className="grid grid-cols-10 gap-1">
                    {PRESET_COLORS.map(color => (
                      <button
                        key={color}
                        onClick={() => {
                          handleUpdate('style.color', color);
                          setShowColorPicker(null);
                        }}
                        className="w-4 h-4 rounded-sm border border-[#363a45] hover:scale-110"
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'Text' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-[10px] text-[#787b86] uppercase font-black tracking-widest">Label Text</label>
                <textarea 
                  value={localUpdates.text}
                  onChange={(e) => handleUpdate('text', e.target.value)}
                  className="w-full bg-[#2a2e39] border border-[#363a45] rounded p-3 text-[12px] text-white outline-none h-24 custom-scrollbar focus:border-[#2962ff]/50"
                  placeholder="Enter text..."
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-[10px] text-[#787b86] uppercase font-black tracking-widest">Text Color</label>
                  <button className="w-full h-8 rounded border border-[#363a45] bg-[#2a2e39] flex items-center justify-center">
                    <div className="w-4 h-4 rounded-full bg-white" />
                  </button>
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] text-[#787b86] uppercase font-black tracking-widest">Font Size</label>
                  <select className="w-full h-8 bg-[#2a2e39] border border-[#363a45] rounded px-2 text-[11px] text-[#d1d4dc] outline-none">
                    <option value="12">12px</option>
                    <option value="14">14px</option>
                    <option value="16">16px</option>
                    <option value="20">20px</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'Coordinates' && (
            <div className="space-y-6">
              {localUpdates.points.map((pt: any, i: number) => (
                <div key={i} className="space-y-3">
                  <h3 className="text-[10px] text-[#787b86] uppercase font-black tracking-widest">Point #{i + 1}</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-[9px] text-[#787b86]">Price</label>
                      <input 
                        type="number"
                        value={pt.price}
                        onChange={(e) => {
                          const next = [...localUpdates.points];
                          next[i] = { ...pt, price: Number(e.target.value) };
                          handleUpdate('points', next);
                        }}
                        className="w-full h-8 bg-[#2a2e39] border border-[#363a45] rounded px-2 text-[11px] text-white outline-none focus:border-[#2962ff]/50"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[9px] text-[#787b86]">Time/Index</label>
                      <input 
                        type="text"
                        value={pt.time}
                        disabled
                        className="w-full h-8 bg-[#2a2e39]/50 border border-[#363a45] rounded px-2 text-[11px] text-[#787b86] outline-none cursor-not-allowed"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'Visibility' && (
            <div className="grid grid-cols-3 gap-y-4 gap-x-2">
              {['1m', '5m', '15m', '30m', '1h', '4h', '1D', '1W', '1M'].map(tf => (
                <label key={tf} className="flex items-center gap-3 cursor-pointer group">
                  <div className="w-4 h-4 rounded border border-[#363a45] bg-[#2a2e39] flex items-center justify-center group-hover:border-[#2962ff]/50">
                    <Check className="w-3 h-3 text-[#2962ff]" />
                  </div>
                  <span className="text-[12px] text-[#d1d4dc]">{tf}</span>
                </label>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="h-16 px-5 border-t border-[#363a45] flex items-center justify-between">
          <button className="px-4 py-2 bg-[#2a2e39] hover:bg-[#363a45] rounded text-[11px] font-bold text-white transition-colors">
            Template
          </button>
          <div className="flex gap-3">
            <button onClick={onClose} className="px-5 py-2 hover:bg-[#2a2e39] rounded text-[11px] font-bold text-[#b2b5be] hover:text-white transition-colors">
              Cancel
            </button>
            <button onClick={handleSave} className="px-6 py-2 bg-[#2962ff] hover:bg-[#1e53e5] rounded text-[11px] font-bold text-white shadow-lg transition-all active:scale-95">
              Ok
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
