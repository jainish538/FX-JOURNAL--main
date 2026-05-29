import React from 'react';

interface Tool {
  id: string;
  icon: string;
  tip: string;
}

interface ToolGroup {
  tools: Tool[];
}

interface LeftSidebarProps {
  activeTool: string;
  onChange: (toolId: string) => void;
}

export function LeftSidebar({ activeTool, onChange }: LeftSidebarProps) {
  const groups: ToolGroup[] = [
    {
      tools: [
        { id: 'cursor', icon: '↖', tip: 'Cursor' },
        { id: 'cross', icon: '⊹', tip: 'Crosshair' },
      ],
    },
    {
      tools: [
        { id: 'trend', icon: '╱', tip: 'Trend Line' },
        { id: 'hline', icon: '─', tip: 'Horizontal Line' },
        { id: 'text', icon: 'T', tip: 'Text' },
        { id: 'circle', icon: '○', tip: 'Ellipse' },
        { id: 'pencil', icon: '✏', tip: 'Freehand' },
        { id: 'zoom', icon: '🔍', tip: 'Zoom' },
      ],
    },
    {
      tools: [
        { id: 'templates', icon: '🏠', tip: 'Templates' },
        { id: 'layers', icon: '⊞', tip: 'Layers' },
        { id: 'lock', icon: '🔒', tip: 'Lock All' },
        { id: 'eye', icon: '👁', tip: 'Show/Hide All' },
      ],
    },
    {
      tools: [{ id: 'trash', icon: '🗑', tip: 'Delete All' }],
    },
  ];

  return (
    <div
      style={{
        width: 40,
        background: '#0d0d0d',
        borderRight: '1px solid #1f2937',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        paddingTop: 8,
        gap: 2,
        flexShrink: 0,
      }}
    >
      {groups.map((group, gi) => (
        <div
          key={gi}
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 2,
            paddingBottom: 6,
            marginBottom: 4,
            borderBottom: gi < groups.length - 1 ? '1px solid #1f2937' : 'none',
            width: '100%',
            alignContent: 'center',
            paddingLeft: 4,
            paddingRight: 4,
          }}
        >
          {group.tools.map((t) => (
            <button
              key={t.id}
              title={t.tip}
              onClick={() => onChange(t.id)}
              style={{
                width: 32,
                height: 28,
                borderRadius: 5,
                border: 'none',
                cursor: 'pointer',
                background: activeTool === t.id ? '#1f2937' : 'transparent',
                color: activeTool === t.id ? '#fff' : '#6b7280',
                fontSize: 14,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {t.icon}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}
