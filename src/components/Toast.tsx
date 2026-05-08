import { useEffect, useState, useRef } from 'react';
import { CheckCircle2, AlertCircle, X, Info, Bell, ShieldAlert, Sparkles } from 'lucide-react';
import { cn } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';

export type ToastType = 'success' | 'error' | 'info' | 'profit' | 'loss';

interface ToastProps {
  message: string;
  type: ToastType;
  onClose: () => void;
  duration?: number;
}

const TOAST_VARIANTS = {
  initial: { 
    opacity: 0, 
    x: 100, 
    scale: 0.9,
    filter: 'blur(10px)'
  },
  animate: { 
    opacity: 1, 
    x: 0, 
    scale: 1,
    filter: 'blur(0px)',
    transition: {
      type: "spring" as const,
      stiffness: 400,
      damping: 30
    }
  },
  exit: { 
    opacity: 0, 
    x: 50, 
    scale: 0.9,
    filter: 'blur(5px)',
    transition: {
      duration: 0.2
    }
  }
};

export default function Toast({ message, type, onClose, duration = 10000 }: ToastProps) {
  const [progress, setProgress] = useState(100);
  const onCloseRef = useRef(onClose);
  const startTimeRef = useRef(Date.now());

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // Advanced Audio Synthesis System
  useEffect(() => {
    const playEffect = () => {
      try {
        const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
        const mainGain = audioContext.createGain();
        mainGain.connect(audioContext.destination);
        
        // High Volume (Main Gain)
        mainGain.gain.setValueAtTime(0.8, audioContext.currentTime);

        if (type === 'profit' || type === 'success') {
          // "CHA-CHING" Cash Register Effect
          const osc1 = audioContext.createOscillator();
          const osc2 = audioContext.createOscillator();
          const g1 = audioContext.createGain();
          osc1.type = 'sine';
          osc2.type = 'sine';
          
          osc1.frequency.setValueAtTime(1500, audioContext.currentTime);
          g1.gain.setValueAtTime(0, audioContext.currentTime);
          g1.gain.linearRampToValueAtTime(0.2, audioContext.currentTime + 0.01);
          g1.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + 0.15);
          
          osc2.frequency.setValueAtTime(2400, audioContext.currentTime + 0.07);
          const g2 = audioContext.createGain();
          g2.gain.setValueAtTime(0, audioContext.currentTime + 0.07);
          g2.gain.linearRampToValueAtTime(0.2, audioContext.currentTime + 0.08);
          g2.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + 0.4);

          osc1.connect(g1); g1.connect(mainGain);
          osc2.connect(g2); g2.connect(mainGain);
          
          osc1.start(); osc1.stop(audioContext.currentTime + 0.2);
          osc2.start(audioContext.currentTime + 0.07); osc2.stop(audioContext.currentTime + 0.5);

        } else if (type === 'loss' || type === 'error') {
          // "PATIENCE" Sound: Low, calming sweep
          const osc = audioContext.createOscillator();
          const g = audioContext.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(220, audioContext.currentTime);
          osc.frequency.exponentialRampToValueAtTime(110, audioContext.currentTime + 1.2);
          g.gain.setValueAtTime(0, audioContext.currentTime);
          g.gain.linearRampToValueAtTime(0.25, audioContext.currentTime + 0.1);
          g.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + 1.2);
          osc.connect(g); g.connect(mainGain);
          osc.start(); osc.stop(audioContext.currentTime + 1.2);
        } else {
          // Info: Neutral notification blip
          const osc = audioContext.createOscillator();
          const g = audioContext.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(880, audioContext.currentTime);
          g.gain.setValueAtTime(0, audioContext.currentTime);
          g.gain.linearRampToValueAtTime(0.15, audioContext.currentTime + 0.01);
          g.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + 0.25);
          osc.connect(g); g.connect(mainGain);
          osc.start(); osc.stop(audioContext.currentTime + 0.25);
        }
      } catch (e) {
        console.warn("Audio Context blocked by browser policy. Interaction required.");
      }
    };

    playEffect();
  }, [type]);

  useEffect(() => {
    const interval = setInterval(() => {
      const elapsed = Date.now() - startTimeRef.current;
      const remaining = Math.max(0, duration - elapsed);
      const percent = (remaining / duration) * 100;
      
      setProgress(percent);
      
      if (percent <= 0) {
        clearInterval(interval);
        onCloseRef.current();
      }
    }, 50);

    return () => clearInterval(interval);
  }, [duration]);

  const config = {
    success: {
      icon: <Sparkles className="w-5 h-5 text-accent" />,
      color: "border-accent/10 bg-black/90 text-accent",
      accentBg: "bg-accent"
    },
    profit: {
      icon: <CheckCircle2 className="w-5 h-5 text-accent" />,
      color: "border-accent/30 bg-black/95 text-accent animate-pulse shadow-[0_0_20px_rgba(var(--accent-rgb),0.1)]",
      accentBg: "bg-accent"
    },
    error: {
      icon: <ShieldAlert className="w-5 h-5 text-accent-alt" />,
      color: "border-accent-alt/10 bg-black/90 text-accent-alt",
      accentBg: "bg-accent-alt"
    },
    loss: {
      icon: <AlertCircle className="w-5 h-5 text-accent-alt" />,
      color: "border-accent-alt/30 bg-black/95 text-accent-alt shadow-[0_0_20px_rgba(var(--accent-alt-rgb),0.1)]",
      accentBg: "bg-accent-alt"
    },
    info: {
      icon: <Bell className="w-5 h-5 text-text-muted" />,
      color: "border-white/10 bg-black/90 text-white",
      accentBg: "bg-white/20"
    }
  };

  const activeConfig = config[type];

  return (
    <motion.div 
      layout
      variants={TOAST_VARIANTS}
      initial="initial"
      animate="animate"
      exit="exit"
      className={cn(
        "relative flex items-center min-w-[280px] max-w-sm rounded-xl border backdrop-blur-xl overflow-hidden shadow-2xl p-4",
        activeConfig.color
      )}
    >
      <div className="shrink-0 mr-4">
        {activeConfig.icon}
      </div>
      
      <div className="flex-1 min-w-0 pr-6">
        <p className="text-[13px] font-medium tracking-tight leading-snug text-white">
          {message}
        </p>
      </div>

      <button 
        onClick={onClose}
        className="absolute top-4 right-4 p-1 hover:bg-white/10 rounded-lg transition-colors group"
      >
        <X className="w-3.5 h-3.5 opacity-40 group-hover:opacity-100 transition-opacity" />
      </button>

      {/* Ultra-minimal progress line */}
      <div className="absolute bottom-0 left-0 w-full h-[1px] bg-white/5">
        <motion.div 
          className={cn("h-full", activeConfig.accentBg)}
          initial={{ width: "100%" }}
          animate={{ width: `${progress}%` }}
          transition={{ ease: "linear", duration: 0.016 }}
        />
      </div>
    </motion.div>
  );
}

export function ToastContainer({ toasts, removeToast }: { toasts: any[], removeToast: (id: string) => void }) {
  return (
    <div className="fixed top-8 right-8 z-[100] flex flex-col gap-4 pointer-events-none">
      <AnimatePresence mode="popLayout" initial={false}>
        {toasts.map((toast) => (
          <div key={toast.id} className="pointer-events-auto">
            <Toast 
              message={toast.message}
              type={toast.type}
              onClose={() => removeToast(toast.id)}
            />
          </div>
        ))}
      </AnimatePresence>
    </div>
  );
}
