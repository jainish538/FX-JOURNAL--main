'use client';

import { motion } from 'motion/react';

export function SessionListSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
          <div key={i} className="group relative bg-[#0a0b0d] border border-white/5 rounded-[2rem] p-6 h-[240px] flex flex-col justify-between overflow-hidden">
             <div className="absolute top-0 right-0 p-8 opacity-10">
                <div className="w-16 h-16 bg-white rounded-full animate-pulse" />
             </div>
             
             <div className="space-y-2 relative">
                <div className="w-24 h-4 bg-white/10 rounded animate-pulse" />
                <div className="flex items-center gap-2">
                   <div className="w-12 h-6 bg-white/5 rounded-lg animate-pulse" />
                   <div className="w-12 h-6 bg-white/5 rounded-lg animate-pulse" />
                </div>
             </div>

             <div className="space-y-4 relative">
                <div className="flex justify-between">
                   <div className="w-16 h-3 bg-white/5 rounded animate-pulse" />
                   <div className="w-16 h-3 bg-white/5 rounded animate-pulse" />
                </div>
                <div className="w-full h-2 bg-white/5 rounded-full overflow-hidden">
                   <div className="w-1/3 h-full bg-white/10 animate-pulse" />
                </div>
                <div className="flex justify-between items-center">
                   <div className="w-24 h-8 bg-white/5 rounded-xl animate-pulse" />
                   <div className="w-10 h-10 bg-white/5 rounded-xl animate-pulse" />
                </div>
             </div>
          </div>
        ))}
      </div>
    </div>
  );
}
