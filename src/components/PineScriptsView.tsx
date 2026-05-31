import React, { useEffect, useState } from 'react';

interface ScriptItem {
  path: string;
  name: string;
  content: string;
}

export default function PineScriptsView() {
  const [scripts, setScripts] = useState<ScriptItem[]>([]);
  const [selected, setSelected] = useState<ScriptItem | null>(null);
  const [query, setQuery] = useState('');

  useEffect(() => {
    // Vite glob import: load all .pine files from src/pinescripts
    const modules: Record<string, () => Promise<string>> = import.meta.glob('../pinescripts/**/*.pine', { as: 'raw' }) as any;

    const entries = Object.keys(modules).map(async (p) => {
      const loader = modules[p];
      const content = await loader();
      const name = p.replace(/^\.\.\/pinescripts\//, '')
        .replace(/^src\//, '')
        .replace(/\.pine$/, '.pine');
      return { path: p, name, content } as ScriptItem;
    });

    Promise.all(entries).then(list => {
      const sorted = list.sort((a, b) => a.name.localeCompare(b.name));
      setScripts(sorted);
      if (sorted.length > 0) setSelected(sorted[0]);
    }).catch(err => console.error('Failed loading pine scripts', err));
  }, []);

  const filtered = scripts.filter(s => s.name.toLowerCase().includes(query.toLowerCase()));

  return (
    <div className="h-full flex flex-col">
      <div className="px-6 py-4 border-b border-border/30 flex items-center gap-4">
        <h2 className="text-lg font-bold">Pine Scripts</h2>
        <input
          placeholder="Search scripts..."
          value={query}
          onChange={e => setQuery(e.target.value)}
          className="ml-4 p-2 rounded bg-white/5 text-sm w-full max-w-md"
        />
      </div>

      <div className="flex-1 flex overflow-hidden">
        <div className="w-72 border-r border-border/30 overflow-auto bg-black/20 p-3">
          {filtered.map(s => (
            <button
              key={s.path}
              onClick={() => setSelected(s)}
              className={`w-full text-left p-2 rounded mb-2 ${selected?.path === s.path ? 'bg-accent/10 text-accent' : 'text-text-muted hover:bg-white/5'}`}
            >
              <div className="text-sm font-semibold truncate">{s.name}</div>
            </button>
          ))}
          {filtered.length === 0 && <div className="text-text-muted text-sm p-2">No scripts found</div>}
        </div>

        <div className="flex-1 overflow-auto p-4">
          {selected ? (
            <div>
              <div className="mb-3 flex items-center justify-between">
                <div className="text-sm text-text-muted">{selected.name}</div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      const detail = { name: selected.name, source: selected.content };
                      window.dispatchEvent(new CustomEvent('apply-pine-indicator', { detail }));
                      alert('Requested to apply "' + selected.name + '" to active chart');
                    }}
                    className="px-3 py-1.5 rounded bg-accent/10 text-accent text-sm font-bold"
                  >
                    Apply to Chart
                  </button>
                </div>
              </div>
              <pre className="whitespace-pre-wrap bg-black/10 p-4 rounded text-xs overflow-auto" style={{ whiteSpace: 'pre-wrap' }}>
                {selected.content}
              </pre>
            </div>
          ) : (
            <div className="text-text-muted">Select a script to view its source.</div>
          )}
        </div>
      </div>
    </div>
  );
}
