import { useEffect } from 'react';
import { motion } from 'motion/react';
import { Fingerprint, TrendingUp } from 'lucide-react';

interface SplashScreenProps {
  onComplete: () => void;
}

export const SplashScreen = ({ onComplete }: SplashScreenProps) => {
  useEffect(() => {
    const timer = setTimeout(onComplete, 800); // Super fast splash - 0.8 seconds
    return () => clearTimeout(timer);
  }, [onComplete]);

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] bg-black flex items-center justify-center overflow-hidden"
    >
      {/* Background Grid Pattern */}
      <div className="absolute inset-0 opacity-10 pointer-events-none" 
           style={{ backgroundImage: 'radial-gradient(circle, #ff3b30 1px, transparent 1px)', backgroundSize: '40px 40px' }} />
      
      {/* Animated Glows */}
      <motion.div 
        animate={{ 
          scale: [1, 1.2, 1],
          opacity: [0.1, 0.2, 0.1]
        }}
        transition={{ duration: 4, repeat: Infinity }}
        className="absolute top-1/4 left-1/4 w-96 h-96 bg-accent/20 blur-[120px] rounded-full"
      />
      <motion.div 
        animate={{ 
          scale: [1.2, 1, 1.2],
          opacity: [0.1, 0.2, 0.1]
        }}
        transition={{ duration: 4, repeat: Infinity, delay: 2 }}
        className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-red-500/10 blur-[120px] rounded-full"
      />

      <div className="relative flex flex-col items-center gap-8">
        {/* Logo Shield */}
        <motion.div
          initial={{ scale: 0.8, opacity: 0, rotateY: 90 }}
          animate={{ scale: 1, opacity: 1, rotateY: 0 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="relative group"
        >
          <div className="absolute inset-0 bg-accent blur-2xl opacity-20 group-hover:opacity-40 transition-opacity" />
          <div className="relative w-24 h-24 bg-black border-2 border-accent/30 rounded-3xl flex items-center justify-center pnl-shadow overflow-hidden">
            <motion.div
              animate={{ 
                y: [-2, 2, -2],
                rotateZ: [-2, 2, -2]
              }}
              transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
            >
              <TrendingUp className="w-12 h-12 text-accent" />
            </motion.div>
            
            {/* Holographic scanning line */}
            <motion.div 
              animate={{ top: ['-100%', '200%'] }}
              transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
              className="absolute left-0 right-0 h-1/2 bg-gradient-to-b from-transparent via-accent/10 to-transparent -rotate-12 pointer-events-none"
            />
          </div>
        </motion.div>

        {/* Brand Text */}
        <div className="text-center space-y-2">
          <motion.h1 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.2, duration: 0.4 }}
            className="text-4xl font-black text-white uppercase tracking-[8px] mb-1"
          >
            FX JOURNAL
          </motion.h1>
          <motion.div 
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: "100%", opacity: 1 }}
            transition={{ delay: 0.4, duration: 0.6 }}
            className="h-px bg-gradient-to-r from-transparent via-accent/50 to-transparent w-full"
          />
          <motion.p 
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.6 }}
            transition={{ delay: 0.6, duration: 0.6 }}
            className="text-[10px] font-bold text-text-muted uppercase tracking-[6px]"
          >
            Institutional Quantitative Analytics
          </motion.p>
        </div>

        {/* Loading Indicator */}
        <div className="flex flex-col items-center gap-4 mt-8">
          <div className="flex gap-1.5">
            {[0, 1, 2].map((i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0 }}
                animate={{ opacity: [0.2, 1, 0.2] }}
                transition={{ 
                  duration: 1.5, 
                  repeat: Infinity, 
                  delay: i * 0.2 
                }}
                className="w-1.5 h-1.5 bg-accent rounded-full shadow-[0_0_8px_rgba(255,59,48,0.6)]"
              />
            ))}
          </div>
          <motion.span
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.4 }}
            className="text-[8px] font-mono text-white/50 uppercase tracking-widest"
          >
            Authenticating Neural Link Protocol...
          </motion.span>
        </div>
      </div>

      {/* Edge Accents */}
      <div className="absolute top-8 left-8 flex items-center gap-3">
        <Fingerprint className="w-4 h-4 text-accent/40" />
        <span className="text-[9px] font-mono text-white/30 tracking-widest">SECURE_BOOT_SEQUENCE</span>
      </div>
      <div className="absolute bottom-8 right-8">
        <span className="text-[9px] font-mono text-white/30 tracking-widest">VER_NEURAL_1.0.42</span>
      </div>
    </motion.div>
  );
};
