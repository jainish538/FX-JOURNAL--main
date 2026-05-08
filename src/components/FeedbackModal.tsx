import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Send, MessageSquare, AlertCircle, Sparkles, Loader2 } from 'lucide-react';
import { cn } from '../lib/utils';

interface FeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: { type: string; feedback: string }) => Promise<void>;
}

export default function FeedbackModal({ isOpen, onClose, onSubmit }: FeedbackModalProps) {
  const [feedbackType, setFeedbackType] = useState<'suggestion' | 'bug' | 'praise'>('suggestion');
  const [feedback, setFeedback] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedback.trim()) return;

    setIsSubmitting(true);
    try {
      await onSubmit({ type: feedbackType, feedback });
      setFeedback('');
      onClose();
    } catch (error) {
      console.error("Failed to send feedback:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/80 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="w-full max-w-lg bg-[#0a0a0a] border border-border rounded-3xl overflow-hidden relative z-10 shadow-2xl"
          >
            {/* Header */}
            <div className="px-8 py-6 border-b border-white/5 flex items-center justify-between bg-gradient-to-r from-accent/5 to-transparent">
              <div className="flex items-center gap-4">
                <div className="p-2.5 bg-accent/10 rounded-2xl">
                  <MessageSquare className="w-5 h-5 text-accent" />
                </div>
                <div>
                  <h2 className="text-lg font-black text-white uppercase tracking-tight leading-none mb-1">Send Feedback</h2>
                  <p className="text-[9px] text-text-muted font-bold uppercase tracking-[0.2em]">Help us improve the terminal</p>
                </div>
              </div>
              <button 
                onClick={onClose}
                className="p-2 hover:bg-white/5 rounded-xl transition-colors text-text-muted hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-8 space-y-8">
              {/* Type Selection */}
              <div className="space-y-4">
                <label className="text-[10px] font-black text-text-muted uppercase tracking-widest pl-1">Feedback Type</label>
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { id: 'suggestion', icon: Sparkles, label: 'Idea', color: 'text-accent', bg: 'bg-accent/10 border-accent/20' },
                    { id: 'bug', icon: AlertCircle, label: 'Bug', color: 'text-accent-alt', bg: 'bg-accent-alt/10 border-accent-alt/20' },
                    { id: 'praise', icon: MessageSquare, label: 'Love', color: 'text-blue-500', bg: 'bg-blue-500/10 border-blue-500/20' }
                  ].map((type) => (
                    <button
                      key={type.id}
                      type="button"
                      onClick={() => setFeedbackType(type.id as any)}
                      className={cn(
                        "flex flex-col items-center gap-3 p-4 rounded-2xl border transition-all relative group",
                        feedbackType === type.id 
                          ? type.bg 
                          : "bg-white/[0.02] border-border hover:border-white/10"
                      )}
                    >
                      <type.icon className={cn("w-5 h-5 transition-transform group-hover:scale-110", feedbackType === type.id ? type.color : "text-text-muted")} />
                      <span className={cn(
                        "text-[10px] font-black uppercase tracking-widest",
                        feedbackType === type.id ? type.color : "text-text-muted"
                      )}>{type.label}</span>
                      
                      {feedbackType === type.id && (
                        <motion.div 
                          layoutId="feedback-active"
                          className="absolute inset-0 border-2 border-accent/40 rounded-2xl"
                        />
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* Message */}
              <div className="space-y-4">
                <label className="text-[10px] font-black text-text-muted uppercase tracking-widest pl-1">Your Message</label>
                <div className="relative">
                  <textarea
                    required
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                    placeholder={
                      feedbackType === 'bug' ? 'Describe the issue you encountered...' :
                      feedbackType === 'suggestion' ? 'Tell us how we can make this better...' :
                      'What do you like about the FX Journal?'
                    }
                    className="w-full bg-white/[0.02] border border-border rounded-2xl p-4 text-xs font-medium focus:outline-none focus:border-accent/40 min-h-[160px] resize-none transition-all placeholder:text-text-muted/30"
                  />
                  <div className="absolute bottom-4 right-4 text-[9px] font-bold text-text-muted/40 uppercase">
                    Markdown supported
                  </div>
                </div>
              </div>

              {/* Submit */}
              <button
                disabled={isSubmitting || !feedback.trim()}
                className="w-full bg-white text-black py-4 rounded-2xl font-black uppercase tracking-widest flex items-center justify-center gap-3 hover:bg-white/90 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-[0_20px_50px_rgba(255,255,255,0.1)] active:scale-[0.98]"
              >
                {isSubmitting ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <>
                    <Send className="w-5 h-5" />
                    Transmit Signal
                  </>
                )}
              </button>
            </form>

            {/* Footer */}
            <div className="px-8 py-4 bg-white/5 border-t border-white/5 flex items-center justify-center">
              <p className="text-[8px] font-bold text-text-muted uppercase tracking-[0.3em]">
                Direct Line to Development Core
              </p>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
