import React from 'react';
import { Trash2, Type, Palette, MoreHorizontal } from 'lucide-react';
import { cn } from '../../lib/utils';

interface DrawingEditToolbarProps {
  drawing: any;
  position: { x: number; y: number };
  onDelete: () => void;
  onUpdate: (updates: any) => void;
  onDeselect: () => void;
}

export default function DrawingEditToolbar({
  drawing,
  position,
  onDelete,
  onUpdate,
  onDeselect
}: DrawingEditToolbarProps) {
  const colors = ['#f8fafc', '#10b981', '#ef4444', '#3b82f6', '#f59e0b', '#a855f7'];

  return (
    <div 
      className="fixed z-[10001] bg-[#0a0a0c]/90 backdrop-blur-xl border border-white/10 rounded-xl shadow-2xl p-1 flex items-center gap-1 animate-in fade-in slide-in-from-bottom-2"
      style={{ left: position.x, top: position.y - 50 }}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center gap-1 px-1 border-r border-white/5 mr-1">
        {colors.map(color => (
          <button
            key={color}
            onClick={() => onUpdate({ style: { ...drawing.style, color } })}
            className={cn(
              "w-4 h-4 rounded-full border border-white/10 transition-transform hover:scale-125",
              drawing.style?.color === color && "ring-2 ring-white/50 ring-offset-2 ring-offset-black"
            )}
            style={{ backgroundColor: color }}
          />
        ))}
      </div>

      <select 
        value={drawing.style?.lineWidth || 2}
        onChange={(e) => onUpdate({ style: { ...drawing.style, lineWidth: Number(e.target.value) } })}
        className="bg-white/5 border border-white/10 rounded-lg px-2 py-1 text-[10px] font-black text-white outline-none"
      >
        <option value="1">1px</option>
        <option value="2">2px</option>
        <option value="4">4px</option>
        <option value="6">6px</option>
      </select>

      {(drawing.type === 'Long Position' || drawing.type === 'Short Position') && (
        <select
          value={drawing.style?.widthBars || 8}
          onChange={(e) => onUpdate({ style: { ...drawing.style, widthBars: Number(e.target.value) } })}
          className="bg-white/5 border border-white/10 rounded-lg px-2 py-1 text-[10px] font-black text-white outline-none"
          title="Box width (bars)"
        >
          {[4, 6, 8, 12, 16, 24].map((n) => (
            <option key={n} value={n}>{n} bars</option>
          ))}
        </select>
      )}

      <button
        onClick={() => {
          const styles: Array<'solid' | 'dashed' | 'dotted'> = ['solid', 'dashed', 'dotted'];
          const current = drawing.style?.lineStyle || 'solid';
          const next = styles[(styles.indexOf(current) + 1) % styles.length];
          onUpdate({ style: { ...drawing.style, lineStyle: next } });
        }}
        className="p-1.5 hover:bg-white/5 text-white/40 hover:text-white rounded-lg transition-colors"
        title="Toggle Style"
      >
        <MoreHorizontal className="w-4 h-4" />
      </button>

      <div className="w-px h-4 bg-white/10 mx-1" />

      <button
        onClick={onDelete}
        className="p-1.5 hover:bg-red-500/10 text-white/40 hover:text-red-500 rounded-lg transition-colors"
      >
        <Trash2 className="w-4 h-4" />
      </button>
    </div>
  );
}
