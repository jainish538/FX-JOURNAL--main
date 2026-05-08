import React, { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, Loader2, Sparkles, BrainCircuit, Globe, RefreshCcw, Terminal, ArrowRight, Zap, Target, Image as ImageIcon, ShieldCheck, History, Plus, MessageSquare, Trash2, ShieldAlert } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import Markdown from 'react-markdown';
import { aiService } from '../services/aiService';
import { cn } from '../lib/utils';
import { supabase } from '../lib/supabase';

interface Message {
  id?: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  imageUrl?: string;
  session_id?: string;
}

interface ChatSession {
  id: string;
  title: string;
  createdAt: Date;
}

interface AIAssistantViewProps {
  user: any;
}

export default function AIAssistantView({ user }: AIAssistantViewProps) {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [hasAcceptedTerms, setHasAcceptedTerms] = useState<boolean>(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (user) {
      loadSessions();
      const accepted = localStorage.getItem(`ai_terms_accepted_${user.id}`);
      if (accepted === 'true') {
        setHasAcceptedTerms(true);
      }
    }
  }, [user]);

  const handleAcceptTerms = () => {
    if (!user) return;
    setHasAcceptedTerms(true);
    localStorage.setItem(`ai_terms_accepted_${user.id}`, 'true');
  };

  useEffect(() => {
    if (activeSessionId) {
      fetchChatHistory(activeSessionId);
    }
  }, [activeSessionId]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isTyping]);

  const loadSessions = async () => {
    if (!user) return;
    setIsInitialLoading(true);
    try {
      // Attempt to load from Supabase
      const { data, error } = await supabase
        .from('ai_chat_sessions')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (!error && data && data.length > 0) {
        const loadedSessions = data.map(s => ({
          id: s.id,
          title: s.title,
          createdAt: new Date(s.created_at)
        }));
        setSessions(loadedSessions);
        setActiveSessionId(loadedSessions[0].id);
      } else {
        // Fallback to localStorage if table doesn't exist or is empty
        const local = localStorage.getItem(`chat_sessions_${user.id}`);
        if (local) {
          const parsed = JSON.parse(local).map((s: any) => ({ ...s, createdAt: new Date(s.createdAt) }));
          setSessions(parsed);
          setActiveSessionId(parsed[0].id);
        } else {
          createNewSession();
        }
      }
    } catch (err) {
      createNewSession();
    } finally {
      setIsInitialLoading(false);
    }
  };

  const createNewSession = async () => {
    if (!user) return;
    const newSession = {
      id: crypto.randomUUID(),
      title: 'New Strategy Session',
      createdAt: new Date()
    };

    try {
      // Try DB insert
      await supabase
        .from('ai_chat_sessions')
        .insert([{
          id: newSession.id,
          user_id: user.id,
          title: newSession.title,
          created_at: newSession.createdAt.toISOString()
        }]);
    } catch (err) {
      console.warn("DB Session save failed, using local only");
    }

    const updatedSessions = [newSession, ...sessions];
    setSessions(updatedSessions);
    localStorage.setItem(`chat_sessions_${user.id}`, JSON.stringify(updatedSessions));
    setActiveSessionId(newSession.id);
    setMessages([]);
    setInitialMessage();
  };

  const deleteSession = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Permanent deletion of this session?')) return;

    try {
      await supabase.from('ai_chat_sessions').delete().eq('id', id);
      await supabase.from('ai_assistant_chats').delete().eq('session_id', id);
    } catch (err) {}
    
    const updated = sessions.filter(s => s.id !== id);
    setSessions(updated);
    localStorage.setItem(`chat_sessions_${user.id}`, JSON.stringify(updated));
    localStorage.removeItem(`chat_messages_${id}`);

    if (activeSessionId === id) {
      if (updated.length > 0) setActiveSessionId(updated[0].id);
      else createNewSession();
    }
  };

  const fetchChatHistory = async (sessionId: string) => {
    if (!user) return;
    try {
      const { data, error } = await supabase
        .from('ai_assistant_chats')
        .select('*')
        .eq('session_id', sessionId)
        .order('created_at', { ascending: true });

      if (!error && data && data.length > 0) {
        setMessages(data.map(m => ({
          id: m.id,
          role: m.role,
          content: m.content,
          imageUrl: m.image_url,
          timestamp: new Date(m.created_at)
        })));
      } else {
        const local = localStorage.getItem(`chat_messages_${sessionId}`);
        if (local) {
          setMessages(JSON.parse(local).map((m: any) => ({ ...m, timestamp: new Date(m.timestamp) })));
        } else {
          setInitialMessage();
        }
      }
    } catch (err) {
      setInitialMessage();
    }
  };

  const setInitialMessage = () => {
    setMessages([
      {
        role: 'assistant',
        content: "Neural link established. I am your **Protocol Strategy Mentor**. How can I assist your quantitative objectives today? \n\n*Note: Use 'How do I find today's bias' for session-based analysis.*",
        timestamp: new Date()
      }
    ]);
  };

  const saveMessage = async (msg: Partial<Message>) => {
    if (!user || !activeSessionId) return;
    
    const currentMessages = [...messages, msg as Message];
    localStorage.setItem(`chat_messages_${activeSessionId}`, JSON.stringify(currentMessages));

    try {
      // Update session title if first user message
      if (msg.role === 'user' && messages.length <= 1) {
        const truncatedTitle = msg.content?.substring(0, 30) || 'Active Transmission';
        await supabase.from('ai_chat_sessions').update({ title: truncatedTitle }).eq('id', activeSessionId);
        const updatedSessions = sessions.map(s => s.id === activeSessionId ? { ...s, title: truncatedTitle } : s);
        setSessions(updatedSessions);
        localStorage.setItem(`chat_sessions_${user.id}`, JSON.stringify(updatedSessions));
      }

      await supabase
        .from('ai_assistant_chats')
        .insert([{
          user_id: user.id,
          session_id: activeSessionId,
          role: msg.role,
          content: msg.content,
          image_url: msg.imageUrl,
          created_at: msg.timestamp?.toISOString()
        }]);
    } catch (err) {}
  };

  const handleGenerateImage = async (prompt: string) => {
    setIsGeneratingImage(true);
    try {
      const imageUrl = await aiService.generateStrategyImage(prompt);
      if (imageUrl) {
        const aiMessage: Message = {
          role: 'assistant',
          content: `VIRTUALIZATION COMPLETE: Quantitative representation of **${prompt}** compiled.`,
          imageUrl,
          timestamp: new Date()
        };
        setMessages(prev => [...prev, aiMessage]);
        saveMessage(aiMessage);
      }
    } catch (error) {
      console.error("Image generation failed:", error);
    } finally {
      setIsGeneratingImage(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isTyping) return;

    const userMessage: Message = {
      role: 'user',
      content: input.trim(),
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    saveMessage(userMessage);
    setInput('');
    setIsTyping(true);

    try {
      const history = messages.slice(-10);
      const response = await aiService.chat(userMessage.content, history);
      
      const aiMessage: Message = {
        role: 'assistant',
        content: response,
        timestamp: new Date()
      };
      
      setMessages(prev => [...prev, aiMessage]);
      saveMessage(aiMessage);

      if (userMessage.content.toLowerCase().includes('generate image') || 
          userMessage.content.toLowerCase().includes('show me a chart') ||
          userMessage.content.toLowerCase().includes('visualize')) {
        handleGenerateImage(userMessage.content);
      }

    } catch (error) {
      const errorMessage: Message = {
        role: 'assistant',
        content: "Neural interference detected. Transmission failed. Please retry signal.",
        timestamp: new Date()
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsTyping(false);
    }
  };

  const suggestions = [
    "How to find my today's bias?",
    "Analyze this YouTube strategy: [URL]",
    "Explain Liquidity Rejection logic",
    "Visualize a 4H Supply Zone"
  ];

  if (isInitialLoading) {
    return (
      <div className="h-full flex items-center justify-center bg-bg">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-8 h-8 text-accent animate-spin" />
          <span className="text-[10px] font-black text-accent uppercase tracking-[4px]">Initializing Neural Memory...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full relative overflow-hidden">
      <AnimatePresence>
        {!hasAcceptedTerms && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-50 flex items-center justify-center p-6 bg-black/60 backdrop-blur-xl rounded-3xl"
          >
            <div className="max-w-md w-full bg-bg border border-white/10 rounded-3xl p-8 shadow-2xl relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-accent/5 blur-3xl -z-10" />
              
              <div className="flex flex-col items-center text-center gap-6">
                <div className="w-16 h-16 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center">
                  <ShieldAlert className="w-8 h-8 text-red-500" />
                </div>
                
                <div className="space-y-2">
                  <h2 className="text-xl font-black text-white uppercase tracking-[4px]">Risk Disclosure</h2>
                  <p className="text-[10px] font-bold text-text-muted uppercase tracking-widest opacity-60">Neural Network Access Agreement</p>
                </div>

                <div className="bg-white/5 border border-white/5 rounded-2xl p-6 text-left space-y-4 max-h-[250px] overflow-y-auto custom-scrollbar">
                  <div className="space-y-4">
                    <section className="space-y-2">
                      <h4 className="text-[11px] font-black text-white uppercase tracking-wider">1. AI Accuracy Warning</h4>
                      <p className="text-[11px] font-medium text-text-muted leading-relaxed">
                        This AI assistant is an automated machine learning model. It can hallucinate, provide outdated information, or make mathematical errors. All analysis is for educational purposes only.
                      </p>
                    </section>
                    
                    <section className="space-y-2">
                      <h4 className="text-[11px] font-black text-white uppercase tracking-wider">2. Financial Responsibility</h4>
                      <p className="text-[11px] font-medium text-text-muted leading-relaxed">
                        Trading involves significant risk of loss. By using this tool, you acknowledge that you remain 100% responsible for your trading decisions. **Never trade money you cannot afford to lose.**
                      </p>
                    </section>

                    <section className="space-y-2">
                      <h4 className="text-[11px] font-black text-white uppercase tracking-wider">3. Professional Consultation</h4>
                      <p className="text-[11px] font-medium text-text-muted leading-relaxed">
                        Before taking any financial steps based on AI analysis, you MUST consult with a certified financial advisor or professional. Use this data as a secondary quantitative check only.
                      </p>
                    </section>
                  </div>
                </div>

                <button 
                  onClick={handleAcceptTerms}
                  className="w-full py-4 bg-accent text-black text-[11px] font-black uppercase tracking-[2px] rounded-2xl hover:opacity-90 active:scale-95 transition-all pnl-shadow shadow-accent/20 flex items-center justify-center gap-3"
                >
                  Confirm & Initialize 
                  <ArrowRight className="w-4 h-4" />
                </button>
                
                <p className="text-[9px] font-bold text-text-muted/40 uppercase tracking-widest">
                  Secure Neural Link Protocol 1.4.2
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className={cn("flex h-full gap-4 relative animate-in fade-in duration-700", !hasAcceptedTerms && "blur-sm pointer-events-none")}>
      {/* Sessions Sidebar */}
      <div className="w-72 bg-black/20 border border-white/5 rounded-3xl p-4 flex flex-col gap-4">
        <button 
          onClick={createNewSession}
          className="w-full flex items-center justify-between px-4 py-3 bg-accent/10 border border-accent/20 rounded-2xl text-accent hover:bg-accent/20 transition-all group"
        >
          <span className="text-[10px] font-black uppercase tracking-widest text-accent">New Transmission</span>
          <Plus className="w-4 h-4 group-hover:rotate-90 transition-transform" />
        </button>

        <div className="flex-1 overflow-y-auto space-y-2 custom-scrollbar pr-2">
          <div className="px-2 mb-4">
            <span className="text-[9px] font-bold text-text-muted/40 uppercase tracking-[2px]">Archive Records</span>
          </div>
          {sessions.map((s) => (
            <button
              key={s.id}
              onClick={() => setActiveSessionId(s.id)}
              className={cn(
                "w-full text-left p-3 rounded-xl transition-all group flex items-center justify-between",
                activeSessionId === s.id 
                  ? "bg-white/10 border border-white/10" 
                  : "hover:bg-white/5 opacity-60 hover:opacity-100"
              )}
            >
              <div className="flex items-center gap-3 overflow-hidden">
                <MessageSquare className="w-3 h-3 text-text-muted flex-shrink-0" />
                <span className="text-[11px] font-bold text-white truncate uppercase tracking-tighter">{s.title}</span>
              </div>
              <Trash2 
                className="w-3 h-3 text-red-500/0 group-hover:text-red-500/60 transition-all hover:scale-125 flex-shrink-0" 
                onClick={(e) => deleteSession(s.id, e)}
              />
            </button>
          ))}
        </div>
        
        {/* Footnote Sidebar */}
        <div className="p-3 bg-white/5 rounded-xl border border-white/5 mt-auto">
          <div className="flex items-center gap-2 mb-2">
            <ShieldCheck className="w-3 h-3 text-accent" />
            <span className="text-[9px] font-black text-white/60 uppercase tracking-widest">Protocol Verified</span>
          </div>
          <p className="text-[8px] font-bold text-text-muted/40 uppercase leading-relaxed">
            Neural link active. All transmissions are recorded for strategy optimization.
          </p>
        </div>
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col bg-black/40 border border-white/5 rounded-3xl overflow-hidden relative group">
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-accent/5 blur-[120px] -z-10 pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-blue-500/5 blur-[120px] -z-10 pointer-events-none" />

        {/* Header */}
        <div className="p-6 border-b border-white/5 bg-white/[0.02] backdrop-blur-sm flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-accent/10 border border-accent/20 flex items-center justify-center pnl-shadow shadow-accent/10">
              <BrainCircuit className="w-6 h-6 text-accent animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-black text-white uppercase tracking-[3px]">Protocol AI: Mentor</h2>
                <ShieldCheck className="w-4 h-4 text-accent" />
              </div>
              <div className="flex items-center gap-2 mt-1">
                <div className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />
                <span className="text-[10px] font-bold text-text-muted uppercase tracking-widest opacity-60">Neural Core Online</span>
              </div>
            </div>
          </div>
        </div>

        {/* Feed */}
        <div 
          ref={scrollRef}
          className="flex-1 overflow-y-auto p-8 space-y-8 custom-scrollbar"
        >
          <AnimatePresence initial={false}>
            {messages.map((msg, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className={cn(
                  "flex gap-6 max-w-[85%]",
                  msg.role === 'user' ? "ml-auto flex-row-reverse" : "mr-auto"
                )}
              >
                <div className={cn(
                  "w-10 h-10 rounded-xl flex-shrink-0 flex items-center justify-center border",
                  msg.role === 'assistant' ? "bg-accent/5 border-accent/20" : "bg-white/5 border-white/20"
                )}>
                  {msg.role === 'assistant' ? <Bot className="w-5 h-5 text-accent" /> : <User className="w-5 h-5 text-white/60" />}
                </div>
                <div className="space-y-2 w-full">
                  <div className={cn(
                    "p-5 rounded-2xl text-[13px] leading-relaxed",
                    msg.role === 'assistant' ? "bg-white/[0.03] border border-white/5 text-white/90" : "bg-accent/10 border border-accent/20 text-accent font-medium shadow-2xl shadow-accent/5"
                  )}>
                    <div className="markdown-body">
                      <Markdown>{msg.content}</Markdown>
                    </div>
                    {msg.imageUrl && (
                      <div className="mt-4 rounded-xl overflow-hidden border border-white/10 shadow-2xl">
                        <img src={msg.imageUrl} alt="AI Viz" className="w-full h-auto object-cover" referrerPolicy="no-referrer" />
                      </div>
                    )}
                  </div>
                  <p className={cn("text-[9px] font-black uppercase tracking-widest opacity-30 px-2", msg.role === 'user' ? "text-right" : "text-left")}>
                    {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
          {isTyping && (
            <div className="flex gap-6 mr-auto items-center animate-pulse">
              <Bot className="w-5 h-5 text-accent" />
              <span className="text-[10px] font-black text-accent uppercase tracking-[4px]">Neural Mapping...</span>
            </div>
          )}
          
          {messages.length === 1 && !isTyping && (
            <div className="grid grid-cols-2 gap-4 mt-12 py-8 border-t border-white/5">
              {suggestions.map((suggestion, idx) => (
                <button
                  key={idx}
                  onClick={() => setInput(suggestion)}
                  className="p-4 rounded-2xl bg-white/[0.02] border border-white/5 text-left hover:bg-white/[0.05] hover:border-white/10 transition-all group/sugg"
                >
                  <p className="text-[11px] font-bold text-white/60 group-hover/sugg:text-accent uppercase tracking-tighter transition-colors">{suggestion}</p>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Input & Advisory */}
        <div className="p-6 bg-white/[0.02] border-t border-white/5 backdrop-blur-md">
          <div className="flex items-center gap-3 mb-4 px-3 py-2 bg-red-500/5 border border-red-500/10 rounded-xl">
            <ShieldAlert className="w-3.5 h-3.5 text-red-500 flex-shrink-0" />
            <p className="text-[9px] font-black text-red-500/80 uppercase tracking-[1px] leading-tight">
              ADVISORY: THIS IS AN AI MODEL ANALYSIS. AI CAN GENERATE INACCURATE DATA. BEFORE TAKING FINANCIAL ADVICE FROM AI, CONSULT A CERTIFIED FINANCIAL ADVISOR.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="relative">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Deploy query to neural core..."
              className="w-full bg-black/40 border border-white/10 rounded-2xl py-5 pl-14 pr-32 text-sm text-white focus:border-accent/40 focus:ring-4 focus:ring-accent/5 transition-all outline-none"
            />
            <div className="absolute left-5 top-1/2 -translate-y-1/2">
              <Terminal className="w-5 h-5 text-text-muted/40" />
            </div>
            <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleGenerateImage(input || "Advanced Price Action Setup")}
                className="p-2.5 bg-white/5 text-text-muted hover:text-white hover:bg-white/10 rounded-xl transition-all"
                title="Visualize Context"
              >
                <ImageIcon className="w-5 h-5" />
              </button>
              <button
                type="submit"
                disabled={!input.trim() || isTyping}
                className="px-6 py-2.5 bg-accent text-black text-[10px] font-black uppercase tracking-widest rounded-xl hover:opacity-90 disabled:opacity-50 transition-all active:scale-95 flex items-center gap-2 pnl-shadow shadow-accent/20"
              >
                Compute <Zap className="w-3 h-3" />
              </button>
            </div>
          </form>
        </div>
        </div>
      </div>
    </div>
  );
}
