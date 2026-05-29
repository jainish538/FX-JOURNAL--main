import React, { useState, useEffect, useRef } from 'react';
import { 
  GripHorizontal, 
  Settings, 
  Pencil, 
  Palette, 
  Trash2, 
  MoreHorizontal, 
  Type, 
  Lock, 
  Unlock,
  Check,
  ChevronDown,
  X
} from 'lucide-react';
import { cn } from '../../lib/utils';

interface DrawingEditToolbarProps {
  drawing: any;
  position: { x: number; y: number };
  onDelete: () => void;
  onUpdate: (updates: any) => void;
  onDeselect: () => void;
  onOpenSettings: () => void;
}

const PRESET_COLORS = [
  // 6 rows x 10 columns = 60 colors
  // Row 1: Whites/Greys
  '#ffffff', '#f1f3fb', '#d1d4dc', '#b2b5be', '#868993', '#60626d', '#434651', '#2a2e39', '#131722', '#000000',
  // Row 2: Reds
  '#ffcdd2', '#ef9a9a', '#e57373', '#ef5350', '#f44336', '#e53935', '#d32f2f', '#c62828', '#b71c1c', '#880e4f',
  // Row 3: Pinks/Purples
  '#f8bbd0', '#f48fb1', '#f06292', '#ec407a', '#e91e63', '#d81b60', '#c2185b', '#ad1457', '#880e4f', '#4a148c',
  // Row 4: Blues
  '#e3f2fd', '#bbdefb', '#90caf9', '#64b5f6', '#42a5f5', '#2196f3', '#1e88e5', '#1976d2', '#1565c0', '#0d47a1',
  // Row 5: Greens
  '#e8f5e9', '#c8e6c9', '#a5d6a7', '#81c784', '#66bb6a', '#4caf50', '#43a047', '#388e3c', '#2e7d32', '#1b5e20',
  // Row 6: Yellow/Orange
  '#fffde7', '#fff9c4', '#fff59d', '#fff176', '#ffee58', '#ffeb3b', '#fdd835', '#fbc02d', '#f9a825', '#f57f17'
];

export default function DrawingEditToolbar({
  drawing,
  position,
  onDelete,
  onUpdate,
  onDeselect,
  onOpenSettings
}: DrawingEditToolbarProps) {
  const [activePopup, setActivePopup] = useState<'color' | 'style' | 'width' | 'more' | null>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);

  if (!drawing) return null;

  const handleUpdateStyle = (updates: any) => {
    onUpdate({ style: { ...drawing.style, ...updates } });
  };

  const currentStyle = drawing.style || {};
  const currentColor = currentStyle.color || '#2962ff';
  const currentOpacity = currentStyle.opacity !== undefined ? currentStyle.opacity : 100;
  const currentLineWidth = currentStyle.lineWidth || 2;
  const currentLineStyle = currentStyle.lineStyle || 'solid';

  return (
    <div 
      ref={toolbarRef}
      className="fixed z-[10001] bg-[#1e222d] border border-[#363a45] rounded-md shadow-[0_2px_10px_rgba(0,0,0,0.5)] p-0.5 flex items-center gap-0.5 animate-in fade-in slide-in-from-bottom-2 h-9"
      style={{ 
        left: position.x, 
        top: Math.max(10, position.y - 60),
        transform: 'translateX(-50%)'
      }}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Move icon */}
      <div className="flex items-center gap-0.5 px-1 pr-1.5 border-r border-[#363a45]/50">
        <button className="w-7 h-7 flex items-center justify-center rounded hover:bg-[#363a45] text-[#b2b5be] cursor-move">
          <GripHorizontal className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Main Actions */}
      <div className="flex items-center gap-0.5 px-1">
        <button 
          onClick={onOpenSettings}
          className="w-7 h-7 flex items-center justify-center rounded hover:bg-[#363a45] text-[#b2b5be]"
          title="Settings"
        >
          <Settings className="w-3.5 h-3.5" />
        </button>

        <button 
          className="w-7 h-7 flex items-center justify-center rounded hover:bg-[#363a45] text-[#b2b5be]"
          title="Enable Drawing Mode"
        >
          <Pencil className="w-3.5 h-3.5" />
        </button>

        <div className="relative">
          <button 
            onClick={() => setActivePopup(activePopup === 'color' ? null : 'color')}
            className={cn(
              "w-7 h-7 flex items-center justify-center rounded transition-colors group",
              activePopup === 'color' ? "bg-[#2962ff] text-white" : "hover:bg-[#363a45] text-[#b2b5be]"
            )}
            title="Color Picker"
          >
            <div 
              className="w-3 h-3 rounded-full border border-white/20" 
              style={{ backgroundColor: currentColor }} 
            />
          </button>

          {activePopup === 'color' && (
            <div className="absolute top-10 left-0 bg-[#1e222d] border border-[#363a45] rounded-md shadow-2xl p-3 z-50 w-[240px]">
              <div className="grid grid-cols-10 gap-1 mb-4">
                {PRESET_COLORS.map(color => (
                  <button
                    key={color}
                    onClick={() => {
                      handleUpdateStyle({ color });
                    }}
                    className={cn(
                      "w-4 h-4 rounded-sm border border-[#363a45] transition-transform hover:scale-125",
                      currentColor === color && "ring-1 ring-[#2962ff] ring-offset-1 ring-offset-[#1e222d]"
                    )}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
              
              <div className="space-y-3 pt-2 border-t border-[#363a45]">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-[#787b86] uppercase font-bold">Opacity</span>
                  <span className="text-[10px] text-[#d1d4dc] tabular-nums">{currentOpacity}%</span>
                </div>
                <input 
                  type="range"
                  min="0"
                  max="100"
                  value={currentOpacity}
                  onChange={(e) => handleUpdateStyle({ opacity: Number(e.target.value) })}
                  className="w-full h-1 bg-[#363a45] rounded-lg appearance-none cursor-pointer accent-[#2962ff]"
                />
                <button className="w-full mt-2 py-1.5 border border-dashed border-[#363a45] rounded text-[10px] text-[#b2b5be] hover:text-white hover:bg-[#363a45] transition-colors">
                  + Add custom color
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="relative">
          <button 
            onClick={() => setActivePopup(activePopup === 'style' ? null : 'style')}
            className={cn(
              "w-7 h-7 flex items-center justify-center rounded transition-colors",
              activePopup === 'style' ? "bg-[#2962ff] text-white" : "hover:bg-[#363a45] text-[#b2b5be]"
            )}
            title="Line Style"
          >
            <div className="w-4 flex flex-col gap-0.5">
              <div className={cn("h-[2px] bg-current w-full", currentLineStyle === 'dashed' && 'border-b border-dashed border-current bg-transparent h-[1px]', currentLineStyle === 'dotted' && 'border-b border-dotted border-current bg-transparent h-[1px]')} />
            </div>
          </button>

          {activePopup === 'style' && (
            <div className="absolute top-10 left-0 bg-[#1e222d] border border-[#363a45] rounded-md shadow-2xl py-1 z-50 min-w-[100px]">
              {['solid', 'dashed', 'dotted'].map(style => (
                <button
                  key={style}
                  onClick={() => {
                    handleUpdateStyle({ lineStyle: style });
                    setActivePopup(null);
                  }}
                  className={cn(
                    "w-full px-3 py-1.5 text-left text-[11px] hover:bg-[#363a45] flex items-center justify-between",
                    currentLineStyle === style ? "text-[#2962ff]" : "text-[#b2b5be]"
                  )}
                >
                  <span className="capitalize">{style}</span>
                  {currentLineStyle === style && <Check className="w-3 h-3" />}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="relative">
          <button 
            onClick={() => setActivePopup(activePopup === 'width' ? null : 'width')}
            className={cn(
              "w-7 h-7 flex items-center justify-center rounded transition-colors text-[10px] font-bold",
              activePopup === 'width' ? "bg-[#2962ff] text-white" : "hover:bg-[#363a45] text-[#b2b5be]"
            )}
            title="Line Width"
          >
            {currentLineWidth}px
          </button>

          {activePopup === 'width' && (
            <div className="absolute top-10 left-0 bg-[#1e222d] border border-[#363a45] rounded-md shadow-2xl py-1 z-50 min-w-[80px]">
              {[1, 2, 3, 4].map(width => (
                <button
                  key={width}
                  onClick={() => {
                    handleUpdateStyle({ lineWidth: width });
                    setActivePopup(null);
                  }}
                  className={cn(
                    "w-full px-3 py-1.5 text-left text-[11px] hover:bg-[#363a45] flex items-center justify-between",
                    currentLineWidth === width ? "text-[#2962ff]" : "text-[#b2b5be]"
                  )}
                >
                  <span>{width}px</span>
                  {currentLineWidth === width && <Check className="w-3 h-3" />}
                </button>
              ))}
            </div>
          )}
        </div>

        <button className="w-7 h-7 flex items-center justify-center rounded hover:bg-[#363a45] text-[#b2b5be]" title="Text Settings">
          <Type className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="w-px h-4 bg-[#363a45]/50 mx-0.5" />

      {/* Lifecycle Actions */}
      <div className="flex items-center gap-0.5 px-1">
        <button 
          onClick={() => handleUpdateStyle({ locked: !currentStyle.locked })}
          className={cn(
            "w-7 h-7 flex items-center justify-center rounded hover:bg-[#363a45]",
            currentStyle.locked ? "text-[#2962ff]" : "text-[#b2b5be]"
          )}
          title={currentStyle.locked ? 'Unlock' : 'Lock'}
        >
          {currentStyle.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
        </button>

        <button 
          onClick={() => {
            if (window.confirm('Delete this drawing?')) onDelete();
          }}
          className="w-7 h-7 flex items-center justify-center rounded hover:bg-[#ef5350]/10 text-[#b2b5be] hover:text-[#ef5350]"
          title="Delete"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>

        <div className="relative">
          <button 
            onClick={() => setActivePopup(activePopup === 'more' ? null : 'more')}
            className={cn(
              "w-7 h-7 flex items-center justify-center rounded hover:bg-[#363a45] transition-colors",
              activePopup === 'more' ? "bg-[#363a45] text-white" : "text-[#b2b5be]"
            )}
            title="More"
          >
            <MoreHorizontal className="w-3.5 h-3.5" />
          </button>

          {activePopup === 'more' && (
            <div className="absolute top-10 right-0 bg-[#1e222d] border border-[#363a45] rounded-md shadow-2xl py-1 z-50 min-w-[140px]">
              {['Save as Template', 'Load Template', 'Duplicate', 'Hide'].map(action => (
                <button
                  key={action}
                  onClick={() => setActivePopup(null)}
                  className="w-full px-3 py-1.5 text-left text-[11px] text-[#b2b5be] hover:bg-[#363a45] hover:text-white"
                >
                  {action}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
