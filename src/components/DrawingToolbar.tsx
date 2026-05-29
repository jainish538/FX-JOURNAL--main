import React from 'react';

interface DrawingToolbarProps {
  activeTool: string;
  onChange: (toolId: string) => void;
}

export function DrawingToolbar({ activeTool, onChange }: DrawingToolbarProps) {
  const tools = [
    { id: 'cursor', icon: '⊹', tip: 'Cursor' },
    { id: 'trendline', icon: '╱', tip: 'Trend Line' },
    { id: 'triangle', icon: '△', tip: 'Triangle' },
    { id: 'rectangle', icon: '▭', tip: 'Rectangle' },
    { id: 'channel', icon: '⋮⋮', tip: 'Parallel Channel' },
    { id: 'pitchfork', icon: '⌥', tip: 'Pitchfork' },
    { id: 'fib', icon: '𝔽', tip: 'Fib Retracement' },
    { id: 'hlines', icon: '≡', tip: 'Horizontal Lines' },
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
