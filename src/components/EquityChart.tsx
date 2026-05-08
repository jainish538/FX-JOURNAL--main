import { useState, useMemo, useEffect } from 'react';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  ReferenceArea,
  ReferenceLine,
  Brush
} from 'recharts';
import { formatCurrency, cn } from '../lib/utils';
import { format } from 'date-fns';
import { ZoomIn, ZoomOut, RotateCcw, TrendingUp } from 'lucide-react';

interface EquityChartProps {
  data: { date: string; value: number }[];
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    const value = payload[0].value;
    const isPositive = value >= 0;
    
    return (
      <div className="bg-[#0a0a0a]/90 backdrop-blur-xl border border-white/10 p-4 rounded-xl shadow-2xl ring-1 ring-white/5">
        <div className="flex items-center justify-between gap-8 mb-3">
          <span className="text-[10px] font-black uppercase tracking-[2px] text-text-muted">Sequence Node</span>
          <span className="text-[9px] font-bold text-white/40 uppercase tracking-widest">{label}</span>
        </div>
        
        <div className="space-y-4">
          <div>
            <p className="text-[9px] font-black uppercase tracking-[2px] text-text-muted opacity-50 mb-1">Cumulative Delta</p>
            <p className={cn(
              "text-2xl font-black tracking-tighter",
              isPositive ? "text-accent" : "text-accent-alt"
            )}>
              {formatCurrency(value)}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-3 border-t border-white/5">
            <div>
              <p className="text-[8px] font-black uppercase tracking-widest text-text-muted/40">Status</p>
              <p className={cn("text-[10px] font-black uppercase tracking-tight", isPositive ? "text-accent" : "text-accent-alt")}>
                {isPositive ? 'PRECISION GAIN' : 'DRAWDOWN DEPTH'}
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }
  return null;
};

export default function EquityChart({ data }: EquityChartProps) {
  const [left, setLeft] = useState<'dataMin' | number>('dataMin');
  const [right, setRight] = useState<'dataMax' | number>('dataMax');
  const [refLeft, setRefLeft] = useState<string | null>(null);
  const [refRight, setRefRight] = useState<string | null>(null);
  const [top, setTop] = useState<'auto' | string | number>('auto');
  const [bottom, setBottom] = useState<'auto' | string | number>('auto');

  // Multi-color support for positive/negative areas
  const chartData = useMemo(() => {
    if (!data || data.length === 0) return [{ date: 'Start', value: 0 }];
    const startPoint = { date: 'Origin', value: 0 };
    return [startPoint, ...data];
  }, [data]);

  useEffect(() => {
    const handleReset = () => zoomOut();
    window.addEventListener('reset-chart-zoom', handleReset);
    zoomOut();
    return () => window.removeEventListener('reset-chart-zoom', handleReset);
  }, [data]);

  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const observer = new ResizeObserver((entries) => {
      if (entries[0]) {
        const { width, height } = entries[0].contentRect;
        setDimensions({ width, height });
      }
    });
    const el = document.getElementById('equity-chart-container');
    if (el) observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const zoom = () => {
    let _refLeft = refLeft;
    let _refRight = refRight;

    if (_refLeft === _refRight || !_refRight) {
      setRefLeft(null);
      setRefRight(null);
      return;
    }

    if (_refLeft && _refRight) {
       const leftIndex = chartData.findIndex(d => d.date === _refLeft);
       const rightIndex = chartData.findIndex(d => d.date === _refRight);
       if (leftIndex > rightIndex) {
         [_refLeft, _refRight] = [_refRight, _refLeft];
       }
    }

    setRefLeft(null);
    setRefRight(null);
    const leftIdx = chartData.findIndex(d => d.date === _refLeft);
    const rightIdx = chartData.findIndex(d => d.date === _refRight);
    
    if (leftIdx !== -1 && rightIdx !== -1) {
      setLeft(leftIdx);
      setRight(rightIdx);
    }
  };

  const zoomOut = () => {
    setLeft('dataMin');
    setRight('dataMax');
    setRefLeft(null);
    setRefRight(null);
    setTop('auto');
    setBottom('auto');
  };

  return (
    <div className="w-full h-full flex flex-col select-none overflow-hidden" id="equity-chart-container">
      <div className="flex items-center justify-between shrink-0 mb-6 px-1">
        <div className="flex items-center gap-3">
           <div className="relative">
              <div className="w-2.5 h-2.5 rounded-full bg-accent animate-ping absolute inset-0 opacity-20" />
              <div className="w-2.5 h-2.5 rounded-full bg-accent relative z-10" />
           </div>
           <div className="flex flex-col">
              <span className="text-[10px] font-black uppercase tracking-[3px] text-white">Neural Equity Flow</span>
              <span className="text-[8px] font-bold uppercase tracking-widest text-text-muted/40">Real-time Performance Node</span>
           </div>
        </div>
        <div className="flex items-center gap-2">
           <button 
            onClick={zoomOut}
            className="p-2.5 bg-white/5 hover:bg-white/10 border border-white/5 rounded-xl text-text-muted hover:text-accent transition-all group"
            title="Reset Workspace"
           >
              <RotateCcw className="w-3.5 h-3.5 group-active:rotate-[-90deg] transition-transform duration-500" />
           </button>
           <div className="hidden sm:flex items-center gap-2 text-[8px] font-black uppercase tracking-[2pt] text-text-muted/30 bg-white/[0.02] px-3 py-1.5 rounded-lg border border-white/5">
              <TrendingUp className="w-2.5 h-2.5" />
              Interactive Analytics Enabled
           </div>
        </div>
      </div>

      <div className="flex-1 w-full relative">
        {dimensions.width > 0 && dimensions.height > 0 && (
          <ResponsiveContainer width={dimensions.width} height={dimensions.height}>
            <AreaChart 
              data={chartData} 
              margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
              onMouseDown={(e: any) => e && setRefLeft(e.activeLabel)}
              onMouseMove={(e: any) => e && refLeft && setRefRight(e.activeLabel)}
              onMouseUp={zoom}
            >
            <defs>
              <linearGradient id="colorPnL" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--accent)" stopOpacity={0.3}/>
                <stop offset="95%" stopColor="var(--accent)" stopOpacity={0}/>
              </linearGradient>
              <filter id="glow-fx" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="4" result="blur" />
                <feComposite in="SourceGraphic" in2="blur" operator="over" />
              </filter>
            </defs>
            <CartesianGrid 
              strokeDasharray="4 4" 
              vertical={true} 
              horizontal={true} 
              stroke="white" 
              opacity={0.03} 
            />
            <XAxis 
              allowDataOverflow
              dataKey="date" 
              domain={[left, right]}
              axisLine={false} 
              tickLine={false} 
              tick={{ fill: 'rgba(255,255,255,0.2)', fontSize: 9, fontWeight: '800', letterSpacing: '1px' }}
              dy={15}
              padding={{ left: 20, right: 20 }}
            />
            <YAxis 
              allowDataOverflow
              domain={[bottom, top]}
              axisLine={false} 
              tickLine={false} 
              tick={{ fill: 'rgba(255,255,255,0.2)', fontSize: 9, fontWeight: '800' }}
              tickFormatter={(val) => `$${val}`}
              orientation="left"
              width={80}
            />
            <Tooltip 
              content={<CustomTooltip />} 
              cursor={{ stroke: 'rgba(255,255,255,0.1)', strokeWidth: 1, strokeDasharray: '4 4' }} 
              animationDuration={200}
            />
            <Area 
              type="monotone" 
              dataKey="value" 
              stroke="var(--accent)" 
              strokeWidth={3}
              fillOpacity={1} 
              fill="url(#colorPnL)" 
              filter="url(#glow-fx)"
              animationDuration={2000}
              animationEasing="ease-in-out"
              dot={false}
              activeDot={{ 
                r: 5, 
                fill: 'var(--accent)', 
                strokeWidth: 4, 
                stroke: 'rgba(255,255,255,0.1)',
                className: "animate-pulse"
              }}
            />
            <ReferenceLine y={0} stroke="rgba(255,255,255,0.2)" strokeDasharray="5 5" />
            {refLeft && refRight ? (
              <ReferenceArea x1={refLeft} x2={refRight} fill="var(--accent)" fillOpacity={0.05} />
            ) : null}
          </AreaChart>
        </ResponsiveContainer>
      )}
      </div>
    </div>
  );
}
