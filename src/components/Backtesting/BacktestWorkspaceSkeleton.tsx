'use client';

import { motion } from 'motion/react';

export function BacktestWorkspaceSkeleton() {
  return (
    <div className="flex h-screen w-full bg-[#030304] overflow-hidden">
      {/* Top Bar Skeleton */}
      <div className="absolute top-0 left-0 right-0 h-14 border-b border-white/5 flex items-center justify-between px-4 z-20 bg-[#030304]">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-white/5 animate-pulse" />
          <div className="space-y-1">
            <div className="w-24 h-3 bg-white/10 rounded animate-pulse" />
            <div className="w-16 h-2 bg-white/5 rounded animate-pulse" />
          </div>
        </div>
        <div className="flex items-center gap-2">
           <div className="w-32 h-8 rounded-lg bg-white/5 animate-pulse" />
           <div className="w-24 h-8 rounded-lg bg-white/5 animate-pulse" />
        </div>
        <div className="w-10 h-10 rounded-xl bg-white/5 animate-pulse" />
      </div>

      {/* Toolbar Skeleton */}
      <div className="w-14 border-r border-white/5 flex flex-col items-center py-20 gap-6 z-20 bg-[#030304]">
        {[1,2,3,4,5,6,7].map(i => (
          <div key={i} className="w-8 h-8 rounded-lg bg-white/5 animate-pulse" />
        ))}
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col pt-14 relative">
        {/* Chart Skeleton */}
        <div className="flex-1 relative overflow-hidden">
           <div className="absolute inset-0 bg-white/[0.01]" />
           <svg className="w-full h-full opacity-10">
              <line x1="0" y1="20%" x2="100%" y2="20%" stroke="white" strokeWidth="0.5" />
              <line x1="0" y1="40%" x2="100%" y2="40%" stroke="white" strokeWidth="0.5" />
              <line x1="0" y1="60%" x2="100%" y2="60%" stroke="white" strokeWidth="0.5" />
              <line x1="0" y1="80%" x2="100%" y2="80%" stroke="white" strokeWidth="0.5" />
              <line x1="20%" y1="0" x2="20%" y2="100%" stroke="white" strokeWidth="0.5" />
              <line x1="40%" y1="0" x2="40%" y2="100%" stroke="white" strokeWidth="0.5" />
              <line x1="60%" y1="0" x2="60%" y2="100%" stroke="white" strokeWidth="0.5" />
              <line x1="80%" y1="0" x2="80%" y2="100%" stroke="white" strokeWidth="0.5" />
           </svg>
        </div>

        {/* Bottom Bar Skeleton */}
        <div className="h-12 border-t border-white/5 bg-[#030304] flex items-center justify-between px-6">
           <div className="flex gap-4">
              <div className="w-20 h-4 bg-white/10 rounded animate-pulse" />
              <div className="w-20 h-4 bg-white/5 rounded animate-pulse" />
              <div className="w-20 h-4 bg-white/5 rounded animate-pulse" />
           </div>
           <div className="w-40 h-6 bg-white/5 rounded-full animate-pulse" />
        </div>
      </div>

      {/* Sidebar Skeleton */}
      <div className="w-[320px] border-l border-white/5 bg-[#030304] p-6 flex flex-col gap-8">
         <div className="space-y-4">
            <div className="w-full h-10 rounded-xl bg-white/10 animate-pulse" />
            <div className="flex gap-2">
               <div className="flex-1 h-12 rounded-xl bg-white/5 animate-pulse" />
               <div className="flex-1 h-12 rounded-xl bg-white/5 animate-pulse" />
            </div>
         </div>
         <div className="space-y-6 flex-1">
            {[1,2,3].map(i => (
              <div key={i} className="space-y-2">
                 <div className="w-20 h-3 bg-white/10 rounded animate-pulse" />
                 <div className="w-full h-10 rounded-lg bg-white/5 animate-pulse" />
              </div>
            ))}
         </div>
         <div className="h-14 rounded-2xl bg-[#00e5cf]/10 border border-[#00e5cf]/20 animate-pulse" />
      </div>
    </div>
  );
}
