import React from 'react';

interface DrawingToolbarProps {
  activeTool: string;
  onChange: (toolId: string) => void;
}

export function DrawingToolbar({ activeTool, onChange }: DrawingToolbarProps) {
  const tools = [
    { id: 'cursor', icon: '⊹', tip: 'Cursor' },
    { id: 'Trend Line', icon: '╱', tip: 'Trend Line' },
    { id: 'Arrow', icon: '➤', tip: 'Arrow' },
    { id: 'Ray', icon: '↗', tip: 'Ray / Extended Line' },
    { id: 'Horizontal Line', icon: '―', tip: 'Horizontal Line' },
    { id: 'Horizontal Ray', icon: '⟲', tip: 'Horizontal Ray' },
    { id: 'Vertical Line', icon: '┃', tip: 'Vertical Line' },
    { id: 'Rectangle', icon: '▭', tip: 'Rectangle' },
    { id: 'Circle', icon: '◯', tip: 'Circle' },
    { id: 'Crosshair', icon: '+', tip: 'Crosshair' },
    { id: 'Fib Retracement', icon: '𝔽', tip: 'Fib Retracement' },
    { id: 'Text', icon: 'T', tip: 'Text' },
    { id: 'Long Position', icon: '▲', tip: 'Long Position' },
    { id: 'Short Position', icon: '▼', tip: 'Short Position' },
  ];

  return (
    <div
      style={{
        display: 'flex',
        gap: 2,
        background: 'rgba(0,0,0,0.3)',
        borderRadius: 8,
        padding: '4px 8px',
        border: '1px solid #1f2937',
      }}
    >
      {tools.map((t) => (
        <button
          key={t.id}
          title={t.tip}
          onClick={() => onChange(t.id)}
          style={{
            width: 30,
            height: 28,
            borderRadius: 5,
            border: 'none',
            cursor: 'pointer',
            background: activeTool === t.id ? '#1f2937' : 'transparent',
            color: activeTool === t.id ? '#fff' : '#9ca3af',
            fontSize: 14,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'all 0.1s',
          }}
        >
          {t.icon}
        </button>
      ))}
    </div>
  );
}
