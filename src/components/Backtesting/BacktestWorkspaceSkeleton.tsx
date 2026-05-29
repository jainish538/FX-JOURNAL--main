'use client';

import { motion } from 'motion/react';
import { cn } from '../../lib/utils';

export function BacktestWorkspaceSkeleton() {
  return (
    <div className="flex h-screen w-full bg-[#050608] overflow-hidden selection:bg-accent/30 font-sans">
      {/* Dark minimalist sidebar */}
      <div className="w-14 shrink-0 border-r border-white/5 flex flex-col items-center py-16 gap-6 z-20 bg-[#050608]">
        <div className="w-4 h-px bg-white/10 mb-2" />
        {[...Array(12)].map((_, i) => (
          <div key={i} className="w-7 h-7 rounded-lg bg-white/[0.03] animate-pulse" />
        ))}
      </div>

      <div className="flex-1 flex flex-col relative">
        {/* Dark Header Skeleton */}
        <div className="h-10 border-b border-white/5 flex items-center justify-between px-4 bg-[#050608]">
          <div className="flex items-center gap-4">
            <div className="w-20 h-5 bg-white/[0.05] rounded animate-pulse" />
            <div className="w-12 h-5 bg-white/[0.03] rounded animate-pulse" />
          </div>
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded bg-white/[0.03] animate-pulse" />
            <div className="w-16 h-5 rounded-full bg-white/[0.03] animate-pulse" />
          </div>
        </div>

        {/* Main Chart Workspace - Muted Ghost Style */}
        <div className="flex-1 relative bg-[#050608] overflow-hidden">
          {/* Subtle Gridlines */}
          <div className="absolute inset-0 grid grid-cols-[repeat(12,1fr)] gap-0 opacity-[0.03] pointer-events-none">
            {[...Array(12)].map((_, i) => (
              <div key={i} className="border-r border-white h-full" />
            ))}
          </div>
          <div className="absolute inset-0 grid grid-rows-[repeat(10,1fr)] gap-0 opacity-[0.03] pointer-events-none">
            {[...Array(10)].map((_, i) => (
              <div key={i} className="border-b border-white w-full" />
            ))}
          </div>

          {/* Shimmer Sweep Effect */}
          <div className="absolute inset-0 z-10 pointer-events-none overflow-hidden">
             <div className="w-1/3 h-full bg-gradient-to-r from-transparent via-white/[0.01] to-transparent animate-shimmer" />
          </div>

          {/* Ghost Candles - Monochromatic shining variant */}
          <div className="absolute inset-0 flex items-end justify-around px-4 pb-48 pt-20 opacity-40">
             {[...Array(40)].map((_, i) => {
                const height = 40 + Math.random() * 140;
                const bodyH = 30 + Math.random() * 60;
                return (
                  <div 
                    key={i} 
                    className="flex flex-col items-center justify-center animate-soft-shining" 
                    style={{ height: `${height}px`, animationDelay: `${i * 100}ms` }}
                  >
                    <div className="w-[1px] h-12 bg-white/20" />
                    <div className="w-2.5 rounded-sm bg-white/10" style={{ height: `${bodyH}px` }} />
                    <div className="w-[1px] h-12 bg-white/20" />
                  </div>
                );
             })}
          </div>

          {/* Volume Profile Bars (Bottom) */}
          <div className="absolute bottom-0 left-0 right-0 h-40 border-t border-white/5 bg-black/40 flex items-end px-4 gap-[2px] pb-6 opacity-30">
             {[...Array(80)].map((_, i) => (
               <div 
                 key={i} 
                 className="flex-1 bg-white/10 rounded-t-[1px] animate-pulse" 
                 style={{ height: `${10 + Math.random() * 70}%`, animationDelay: `${i * 40}ms` }} 
               />
             ))}
          </div>

          {/* Right Axis Labels Ghost */}
          <div className="absolute top-0 right-0 bottom-0 w-12 border-l border-white/5 flex flex-col justify-around py-10 opacity-[0.05]">
             {[...Array(10)].map((_, i) => (
               <div key={i} className="self-center w-8 h-1.5 bg-white rounded-full" />
             ))}
          </div>

          {/* Loading Master Spinner (Minimal) */}
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <div className="w-12 h-12 border-2 border-white/5 border-t-white/40 rounded-full animate-spin shadow-2xl" />
            <div className="mt-6 space-y-1">
              <div className="text-[10px] font-bold tracking-[0.2em] text-white/40 animate-pulse text-center">INITIALIZING QUANTUM DATA</div>
              <div className="text-[8px] font-black uppercase text-white/10 tracking-[0.4em] text-center">LOADING ASSET SNAPSHOT...</div>
            </div>
          </div>
        </div>

        {/* Bottom Bar Stats Skeleton */}
        <div className="h-10 border-t border-white/5 bg-[#050608] flex items-center justify-between px-6 opacity-50">
           <div className="flex items-center gap-4">
              <div className="w-16 h-4 bg-white/10 rounded animate-pulse" />
              <div className="w-24 h-4 bg-white/5 rounded animate-pulse" />
           </div>
           <div className="flex items-center gap-4">
              <div className="w-32 h-4 bg-white/5 rounded animate-pulse" />
              <div className="w-12 h-6 bg-white/10 rounded-lg animate-pulse" />
           </div>
        </div>
      </div>
    </div>
  );
}

