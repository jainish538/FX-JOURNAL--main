import React, { useEffect, useState } from 'react';
import { X, Clock, ChevronDown, Check, BarChart3 } from 'lucide-react';
import { cn } from '../../lib/utils';
import { SessionConfig, DEFAULT_SESSIONS, SessionIndicatorOptions } from '../../lib/sessionIndicator';

interface SessionIndicatorSettingsProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (options: SessionIndicatorOptions) => void;
  initialOptions?: SessionIndicatorOptions;
}

type Tab = 'Inputs' | 'Style' | 'Visibility';

const UTC_OFFSETS = [
  { label: 'UTC', value: 0 },
  { label: 'New York (UTC-5/-4)', value: -5 },
  { label: 'London (UTC+0/+1)', value: 0 },
  { label: 'Dubai (UTC+4)', value: 4 },
  { label: 'India (UTC+5:30)', value: 5.5 },
  { label: 'Singapore (UTC+8)', value: 8 },
  { label: 'Tokyo (UTC+9)', value: 9 },
  { label: 'Sydney (UTC+10)', value: 10 },
];

export default function SessionIndicatorSettings({ 
  isOpen, 
  onClose, 
  onSave, 
  initialOptions 
}: SessionIndicatorSettingsProps) {
  const [activeTab, setActiveTab] = useState<Tab>('Inputs');
  const [sessions, setSessions] = useState<SessionConfig[]>(
    (initialOptions?.sessions as SessionConfig[]) || DEFAULT_SESSIONS
  );
  const [utcOffset, setUtcOffset] = useState(initialOptions?.utcOffset || 0);
  const [rangeTransparency, setRangeTransparency] = useState(initialOptions?.rangeTransparency || 90);
  const [showRangeOutline, setShowRangeOutline] = useState(initialOptions?.showRangeOutline ?? true);
  const [showRangeLabel, setShowRangeLabel] = useState(initialOptions?.showRangeLabel ?? true);
  const [showDailyDivider, setShowDailyDivider] = useState(initialOptions?.showDailyDivider ?? true);
  const [showSessionDivider, setShowSessionDivider] = useState(initialOptions?.showSessionDivider ?? false);

  useEffect(() => {
    setSessions((initialOptions?.sessions as SessionConfig[]) || DEFAULT_SESSIONS);
    setUtcOffset(initialOptions?.utcOffset || 0);
    setRangeTransparency(initialOptions?.rangeTransparency || 90);
    setShowRangeOutline(initialOptions?.showRangeOutline ?? true);
    setShowRangeLabel(initialOptions?.showRangeLabel ?? true);
    setShowDailyDivider(initialOptions?.showDailyDivider ?? true);
    setShowSessionDivider(initialOptions?.showSessionDivider ?? false);
  }, [initialOptions, isOpen]);

  if (!isOpen) return null;

  const updateSession = (index: number, updates: Partial<SessionConfig>) => {
    setSessions(prev => prev.map((s, i) => i === index ? { ...s, ...updates } : s));
  };

  const handleSave = () => {
    onSave({
      sessions,
      utcOffset,
      rangeTransparency,
      showRangeOutline,
      showRangeLabel,
      showDailyDivider,
      showSessionDivider
    });
    onClose();
  };

  const resetToDefaults = () => {
    setSessions(DEFAULT_SESSIONS);
    setUtcOffset(0);
    setRangeTransparency(90);
    setShowRangeOutline(true);
    setShowRangeLabel(true);
    setShowDailyDivider(true);
    setShowSessionDivider(false);
  };

  return (
    <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      
      <div className="relative w-full max-w-[520px] bg-[#1a1d21] border border-white/10 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <h3 className="text-sm font-black uppercase tracking-widest text-white">FXN Session Range</h3>
          <button onClick={onClose} className="text-white/30 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex px-5 border-b border-white/10">
          {['Inputs', 'Style', 'Visibility'].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab as Tab)}
              className={cn(
                "px-4 py-3 text-[11px] font-black uppercase tracking-wider transition-all relative",
                activeTab === tab ? "text-accent" : "text-white/40 hover:text-white/60"
              )}
            >
              {tab}
              {activeTab === tab && (
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-accent" />
              )}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-8">
          {activeTab === 'Inputs' && (
            <>
              {sessions.map((session, idx) => (
                <div key={idx} className="space-y-4 pb-6 border-b border-white/5 last:border-0 last:pb-0">
                  <div className="flex items-center gap-3">
                    <input 
                      type="checkbox" 
                      checked={session.enabled}
                      onChange={(e) => updateSession(idx, { enabled: e.target.checked })}
                      className="w-4 h-4 rounded border-[#3a3d45] bg-[#2a2d35] text-accent focus:ring-0 focus:ring-offset-0 transition-colors cursor-pointer"
                    />
                    <input 
                      type="text" 
                      value={session.name}
                      onChange={(e) => updateSession(idx, { name: e.target.value })}
                      className="flex-1 bg-[#2a2d35] border border-[#3a3d45] rounded-lg px-3 py-1.5 text-xs font-bold text-white focus:outline-none focus:border-accent/30 transition-colors"
                    />
                    <div className="flex items-center gap-2 bg-[#2a2d35] border border-[#3a3d45] rounded-lg px-3 py-1.5">
                      <input 
                        type="number" 
                        min="0" max="23"
                        value={session.startHour}
                        onChange={(e) => updateSession(idx, { startHour: parseInt(e.target.value) })}
                        className="w-8 bg-transparent text-xs font-bold text-white focus:outline-none"
                      />
                      <span className="text-white/30">:00</span>
                      <Clock className="w-3.5 h-3.5 text-white/30" />
                    </div>
                    <span className="text-white/20">—</span>
                    <div className="flex items-center gap-2 bg-[#2a2d35] border border-[#3a3d45] rounded-lg px-3 py-1.5">
                      <input 
                        type="number" 
                        min="0" max="48"
                        value={session.endHour}
                        onChange={(e) => updateSession(idx, { endHour: parseInt(e.target.value) })}
                        className="w-8 bg-transparent text-xs font-bold text-white focus:outline-none"
                      />
                      <span className="text-white/30">:00</span>
                      <Clock className="w-3.5 h-3.5 text-white/30" />
                    </div>
                    <input 
                      type="color" 
                      value={session.color}
                      onChange={(e) => updateSession(idx, { color: e.target.value })}
                      className="w-8 h-8 rounded border border-[#3a3d45] bg-transparent cursor-pointer overflow-hidden p-0 block"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-y-3 pl-7">
                    {[
                      { key: 'showRange', label: 'Range' },
                      { key: 'showTrendline', label: 'Trendline' },
                      { key: 'showMean', label: 'Mean' },
                      { key: 'showVWAP', label: 'VWAP' },
                      { key: 'showMaxMin', label: 'Max/Min' }
                    ].map(opt => (
                      <label key={opt.key} className="flex items-center gap-2 cursor-pointer group">
                        <div className={cn(
                          "w-3.5 h-3.5 rounded border border-[#3a3d45] flex items-center justify-center transition-all",
                          (session as any)[opt.key] ? "bg-accent border-accent" : "bg-[#2a2d35] group-hover:border-[#4a4d55]"
                        )}>
                          {(session as any)[opt.key] && <Check className="w-2.5 h-2.5 text-black" />}
                        </div>
                        <input 
                          type="checkbox" 
                          hidden
                          checked={(session as any)[opt.key]}
                          onChange={(e) => updateSession(idx, { [opt.key]: e.target.checked })}
                        />
                        <span className="text-[10px] font-bold text-white/50 group-hover:text-white/80 transition-colors">{opt.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}

              <div className="space-y-6 pt-6 border-t border-white/5">
                <div className="space-y-3">
                  <h4 className="text-[11px] font-black uppercase tracking-[0.08em] text-[#6b7280]">Timezone</h4>
                  <div className="flex items-center gap-4">
                    <span className="text-[11px] font-bold text-white/60">UTC Offset</span>
                    <input 
                      type="number" 
                      step="0.5"
                      value={utcOffset}
                      onChange={(e) => setUtcOffset(parseFloat(e.target.value))}
                      className="w-20 bg-[#2a2d35] border border-[#3a3d45] rounded-lg px-3 py-1.5 text-xs font-bold text-white focus:outline-none focus:border-accent/30"
                    />
                    <select
                      value={utcOffset}
                      onChange={(e) => setUtcOffset(parseFloat(e.target.value))}
                      className="min-w-[180px] bg-[#2a2d35] border border-[#3a3d45] rounded-lg px-3 py-1.5 text-xs font-bold text-white focus:outline-none focus:border-accent/30"
                    >
                      {UTC_OFFSETS.map(offset => (
                        <option key={offset.label} value={offset.value} className="bg-[#111]">{offset.label}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-3">
                  <h4 className="text-[11px] font-black uppercase tracking-[0.08em] text-[#6b7280]">Ranges Settings</h4>
                  <div className="space-y-4">
                    <div className="flex items-center gap-4">
                      <span className="text-[11px] font-bold text-white/60">Transparency</span>
                      <input 
                        type="range" 
                        min="0" max="100"
                        value={rangeTransparency}
                        onChange={(e) => setRangeTransparency(parseInt(e.target.value))}
                        className="flex-1 accent-accent"
                      />
                      <span className="text-xs font-bold text-white/40 w-8">{rangeTransparency}</span>
                    </div>
                    <div className="flex gap-6">
                      <label className="flex items-center gap-2 cursor-pointer group">
                        <input 
                          type="checkbox" 
                          checked={showRangeOutline}
                          onChange={(e) => setShowRangeOutline(e.target.checked)}
                          className="w-4 h-4 rounded border-[#3a3d45] bg-[#2a2d35] text-accent focus:ring-0"
                        />
                        <span className="text-[11px] font-bold text-white/60 group-hover:text-white/80 transition-colors">Range Outline</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer group">
                        <input 
                          type="checkbox" 
                          checked={showRangeLabel}
                          onChange={(e) => setShowRangeLabel(e.target.checked)}
                          className="w-4 h-4 rounded border-[#3a3d45] bg-[#2a2d35] text-accent focus:ring-0"
                        />
                        <span className="text-[11px] font-bold text-white/60 group-hover:text-white/80 transition-colors">Range Label</span>
                      </label>
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <h4 className="text-[11px] font-black uppercase tracking-[0.08em] text-[#6b7280]">Dividers</h4>
                  <div className="flex gap-6">
                    <label className="flex items-center gap-2 cursor-pointer group">
                      <input 
                        type="checkbox" 
                        checked={showSessionDivider}
                        onChange={(e) => setShowSessionDivider(e.target.checked)}
                        className="w-4 h-4 rounded border-[#3a3d45] bg-[#2a2d35] text-accent focus:ring-0"
                      />
                      <span className="text-[11px] font-bold text-white/60 group-hover:text-white/80 transition-colors">Session Divider</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer group">
                      <input 
                        type="checkbox" 
                        checked={showDailyDivider}
                        onChange={(e) => setShowDailyDivider(e.target.checked)}
                        className="w-4 h-4 rounded border-[#3a3d45] bg-[#2a2d35] text-accent focus:ring-0"
                      />
                      <span className="text-[11px] font-bold text-white/60 group-hover:text-white/80 transition-colors">Daily Divider</span>
                    </label>
                  </div>
                </div>
              </div>
            </>
          )}

          {activeTab === 'Style' && (
            <div className="flex flex-col items-center justify-center py-20 text-white/20">
              <BarChart3 className="w-12 h-12 mb-4" />
              <p className="text-xs font-bold uppercase tracking-widest">Style Options Coming Soon</p>
            </div>
          )}

          {activeTab === 'Visibility' && (
            <div className="flex flex-col items-center justify-center py-20 text-white/20">
              <Clock className="w-12 h-12 mb-4" />
              <p className="text-xs font-bold uppercase tracking-widest">Visibility Options Coming Soon</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-black/20 border-t border-white/10 flex items-center justify-between">
          <div className="relative group">
            <button className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-white/40 hover:text-white transition-colors">
              Defaults <ChevronDown className="w-3 h-3" />
            </button>
            <div className="absolute bottom-full left-0 mb-2 w-40 bg-[#1a1d21] border border-white/10 rounded-lg shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all">
              <button onClick={resetToDefaults} className="w-full text-left px-4 py-2.5 text-[10px] font-bold uppercase text-white/60 hover:text-white hover:bg-white/5 rounded-lg transition-all">Reset Settings</button>
              <button className="w-full text-left px-4 py-2.5 text-[10px] font-bold uppercase text-white/60 hover:text-white hover:bg-white/5 rounded-lg transition-all">Save as Default</button>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button 
              onClick={onClose}
              className="px-6 py-2 rounded-lg border border-white/10 text-white/60 hover:text-white hover:bg-white/5 text-[10px] font-black uppercase tracking-widest transition-all"
            >
              Cancel
            </button>
            <button 
              onClick={handleSave}
              className="px-8 py-2 rounded-lg bg-white text-black hover:bg-white/90 text-[10px] font-black uppercase tracking-widest transition-all"
            >
              Ok
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
