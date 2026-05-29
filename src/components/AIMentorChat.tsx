import { useState, useRef, useEffect } from 'react';
import { Bot, X, Send, MessageSquare, Sparkles, Loader2, Minimize2, Maximize2 } from 'lucide-react';
import { cn } from '../lib/utils';
import { Trade } from '../types';
import { aiService } from '../services/aiService';
import Markdown from 'react-markdown';
import { motion, AnimatePresence } from 'motion/react';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

interface AIMentorChatProps {
  trades: Trade[];
}

export default function AIMentorChat({ trades }: AIMentorChatProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: "I can read your FX Journal history and help you tighten execution, risk, psychology, and backtest review. What are you working on today?",
      timestamp: new Date()
    }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isOpen]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage: Message = {
      role: 'user',
      content: input,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      const response = await aiService.chat(input, messages.map(m => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        content: m.content
      })), trades);

      const assistantMessage: Message = {
        role: 'assistant',
        content: response,
        timestamp: new Date()
      };
      setMessages(prev => [...prev, assistantMessage]);
    } catch (error) {
      console.error("Chat Error:", error);
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: error instanceof Error ? `I could not respond because: ${error.message}` : "I could not respond right now. Check the AI key and try again.",
        timestamp: new Date()
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed bottom-6 right-6 z-[100] flex flex-col items-end">
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ 
              opacity: 1, 
              y: 0, 
              scale: 1,
              height: isMinimized ? '60px' : '600px'
            }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className={cn(
              "bg-[#08090d]/70 backdrop-blur-3xl border border-white/15 rounded-[28px] shadow-[0_24px_90px_rgba(0,0,0,0.55)] overflow-hidden mb-4 flex flex-col transition-all duration-300 ring-1 ring-white/10",
              isMinimized ? "w-72" : "w-[440px] max-w-[calc(100vw-48px)]"
            )}
          >
            {/* Header */}
            <div className="p-4 bg-white/[0.06] border-b border-white/10 flex items-center justify-between shrink-0 relative overflow-hidden">
              <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-ai-accent/60 to-transparent" />
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-2xl bg-ai-accent/20 flex items-center justify-center border border-ai-accent/25 shadow-[0_0_24px_rgba(139,92,246,0.18)]">
                  <Bot className="w-4 h-4 text-ai-accent" />
                </div>
                <div>
                  <h3 className="text-[11px] font-black text-white uppercase tracking-widest">FX Journal Mentor</h3>
                  <div className="flex items-center gap-1.5">
                    <div className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />
                    <span className="text-[8px] font-black text-accent uppercase tracking-widest">Personal guidance</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button 
                  onClick={() => setIsMinimized(!isMinimized)}
                  className="p-2 hover:bg-white/5 rounded-lg text-text-muted transition-colors"
                >
                  {isMinimized ? <Maximize2 className="w-3.5 h-3.5" /> : <Minimize2 className="w-3.5 h-3.5" />}
                </button>
                <button 
                  onClick={() => setIsOpen(false)}
                  className="p-2 hover:bg-white/5 rounded-lg text-text-muted transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {!isMinimized && (
              <>
                {/* Messages */}
                <div 
                  ref={scrollRef}
                  className="flex-1 overflow-y-auto p-5 space-y-6 custom-scrollbar bg-[radial-gradient(circle_at_top_right,rgba(139,92,246,0.10),transparent_34%),radial-gradient(circle_at_bottom_left,rgba(34,197,94,0.08),transparent_32%)]"
                >
                  {messages.map((msg, i) => (
                    <div 
                      key={i} 
                      className={cn(
                        "flex flex-col max-w-[85%]",
                        msg.role === 'user' ? "ml-auto items-end" : "mr-auto items-start"
                      )}
                    >
                      <div className={cn(
                        "p-4 rounded-2xl text-[12px] leading-relaxed shadow-xl backdrop-blur-xl",
                        msg.role === 'user' 
                          ? "bg-ai-accent/20 border border-ai-accent/25 text-white rounded-tr-none" 
                          : "bg-white/[0.08] border border-white/12 text-zinc-200 rounded-tl-none"
                      )}>
                         <div className="markdown-body">
                            <Markdown>{msg.content}</Markdown>
                         </div>
                      </div>
                      <span className="text-[8px] font-black text-text-muted/40 uppercase tracking-widest mt-2 px-1">
                        {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  ))}
                  {isLoading && (
                    <div className="flex items-start gap-4 max-w-[85%]">
                      <div className="p-4 rounded-2xl bg-white/5 border border-white/10 rounded-tl-none">
                        <Loader2 className="w-4 h-4 text-ai-accent animate-spin" />
                      </div>
                    </div>
                  )}
                </div>

                {/* Input */}
                <div className="p-4 border-t border-white/10 bg-white/[0.04] backdrop-blur-2xl">
                  <div className="relative group">
                    <input
                      type="text"
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                      placeholder="Ask about your trades, risk, or backtest..."
                      className="w-full bg-black/30 border border-white/10 rounded-2xl px-4 py-3 pr-12 text-[12px] font-bold text-white placeholder:text-text-muted/40 focus:outline-none focus:border-ai-accent/50 focus:ring-2 focus:ring-ai-accent/15 transition-all shadow-inner"
                    />
                    <button 
                      onClick={handleSend}
                      disabled={!input.trim() || isLoading}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-ai-accent hover:bg-ai-accent/10 rounded-lg transition-all disabled:opacity-30"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between mt-3 px-1">
                    <span className="text-[8px] font-black text-text-muted/60 uppercase tracking-[2px]">Journal context active</span>
                    <span className="text-[8px] font-black text-ai-accent/60 uppercase tracking-[2px] animate-pulse">AI mentor online</span>
                  </div>
                </div>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <button
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          "w-14 h-14 rounded-2xl flex items-center justify-center shadow-2xl transition-all duration-500 active:scale-95 group relative overflow-hidden border border-white/15 backdrop-blur-2xl",
          isOpen 
            ? "bg-white text-black" 
            : "bg-ai-accent/90 text-black scale-100 hover:scale-110 shadow-ai-accent/20"
        )}
      >
        <div className="absolute inset-0 bg-white/40 translate-y-full group-hover:translate-y-0 transition-transform duration-300" />
        {isOpen ? <X className="w-6 h-6 relative z-10" /> : <Bot className="w-6 h-6 relative z-10" />}
        {!isOpen && (
          <div className="absolute -top-1 -right-1 w-4 h-4 bg-accent rounded-full border-2 border-black animate-bounce flex items-center justify-center">
            <span className="text-[8px] font-black text-black">!</span>
          </div>
        )}
      </button>
    </div>
  );
}
