import { useState, useEffect, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { LoungeMessage, Trade } from '../types';
import { 
  Send, 
  Image as ImageIcon, 
  Lock, 
  MessageSquare, 
  User as UserIcon,
  ShieldCheck,
  ShieldAlert,
  TrendingUp,
  Loader2,
  Trash2,
  Share2,
  Activity,
  Target,
  BrainCircuit
} from 'lucide-react';
import { format } from 'date-fns';
import { cn, formatCurrency } from '../lib/utils';

interface LoungeViewProps {
  user: any;
  trades: Trade[];
}

export default function LoungeView({ user, trades }: LoungeViewProps) {
  const [messages, setMessages] = useState<LoungeMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Restrict messaging: Allow all authenticated users as requested, but keep Admin/VIP badges
  const isAdmin = user?.email === 'sathwarajainish0@gmail.com' || user?.user_metadata?.role === 'admin';
  const isVip = user?.user_metadata?.role === 'vip' || isAdmin; 
  const canMessage = !!user; // Any authenticated user can now message

  const fetchMessages = async () => {
    try {
      const { data, error } = await supabase
        .from('lounge_messages')
        .select('*')
        .order('created_at', { ascending: true });

      if (error) throw error;
      setMessages(data || []);
    } catch (err) {
      console.error('Error fetching lounge messages:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMessages();

    // Subscribe to real-time updates
    const channel = supabase
      .channel('lounge_channel')
      .on('postgres_changes', { 
        event: '*', 
        schema: 'public', 
        table: 'lounge_messages' 
      }, () => {
        fetchMessages();
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          console.log('Lounge realtime channel active');
        }
      });

    return () => {
      if (channel) {
        channel.unsubscribe();
      }
    };
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canMessage || !inputText.trim() || sending) return;

    setSending(true);
    try {
      const { error } = await supabase
        .from('lounge_messages')
        .insert([{
          user_id: user.id,
          sender_name: user.user_metadata?.display_name || user.email?.split('@')[0],
          text: inputText.trim(),
          type: 'text',
          is_admin: isAdmin
        }]);

      if (error) throw error;
      setInputText('');
    } catch (err) {
      console.error('Error sending message:', err);
    } finally {
      setSending(false);
    }
  };

  const shareTrade = async (trade: Trade) => {
    if (!canMessage || sending) return;
    setSending(true);
    try {
      const { error } = await supabase
        .from('lounge_messages')
        .insert([{
          user_id: user.id,
          sender_name: user.user_metadata?.display_name || user.email?.split('@')[0],
          text: `Shared a ${trade.type} trade on ${trade.symbol}`,
          type: 'trade',
          is_admin: isAdmin,
          trade_data: trade
        }]);

      if (error) throw error;
    } catch (err) {
      console.error('Error sharing trade:', err);
    } finally {
      setSending(false);
    }
  };

  const deleteMessage = async (id: string, messageUserId: string) => {
    if (!isAdmin && user.id !== messageUserId) return;
    if (!confirm('Permanently redact this intelligence log?')) return;
    
    try {
      const { error } = await supabase
        .from('lounge_messages')
        .delete()
        .eq('id', id);
      if (error) throw error;
    } catch (err) {
      console.error('Error deleting message:', err);
    }
  }

  // Remove the Access Denied block entirely as we want read-only access

  return (
    <div className="h-full flex flex-col lg:flex-row gap-8 animate-in fade-in slide-in-from-bottom-8 duration-1000 max-w-[1600px] mx-auto">
      {/* Sidebar Intel (Hidden on mobile) */}
      <div className="hidden xl:flex flex-col w-80 gap-8 h-full min-h-0">
        <div className="bg-card/40 backdrop-blur-xl border border-border/60 rounded-[2.5rem] p-10 space-y-10 shadow-2xl glass-effect relative overflow-hidden shrink-0">
           <div className="absolute top-0 right-0 p-8 opacity-[0.03]">
              <TrendingUp className="w-40 h-40 text-accent" />
           </div>
           <div className="relative z-10 space-y-8">
              <h3 className="text-[12px] font-black text-white uppercase tracking-[5px] flex items-center gap-4">
                 <Activity className="w-5 h-5 text-accent" />
                 Neural Volume
              </h3>
              <div className="space-y-6">
                 <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black text-text-muted uppercase tracking-widest">Alpha Bias</span>
                    <span className="text-[10px] font-black text-accent uppercase tracking-widest">+12.4% BULLISH</span>
                 </div>
                 <div className="h-1.5 w-full bg-black/40 rounded-full overflow-hidden border border-white/5 shadow-inner">
                    <div className="h-full w-[62%] bg-accent transition-all duration-1000" />
                 </div>
                 <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black text-text-muted uppercase tracking-widest">Risk Liquidity</span>
                    <span className="text-[10px] font-black text-white uppercase tracking-widest tabular-nums">98.2%</span>
                 </div>
                 <div className="h-1.5 w-full bg-black/40 rounded-full overflow-hidden border border-white/5 shadow-inner">
                    <div className="h-full w-[98%] bg-ai-accent transition-all duration-1000" />
                 </div>
              </div>
           </div>
        </div>

        <div className="bg-card/40 backdrop-blur-xl border border-border/60 rounded-[2.5rem] p-10 flex-1 min-h-0 shadow-2xl glass-effect flex flex-col">
            <h3 className="text-[12px] font-black text-white uppercase tracking-[5px] flex items-center justify-between mb-8">
              <div className="flex items-center gap-4">
                <Target className="w-5 h-5 text-accent" />
                Session Recon
              </div>
            </h3>
           <div className="flex-1 overflow-y-auto custom-scrollbar pr-2 space-y-5">
              {[
                { name: 'London_Open', result: '+2.4k', type: 'COMPLETED', color: 'accent' },
                { name: 'NY_AM_Session', result: '+1.1k', type: 'ACTIVE', color: 'ai-accent' },
                { name: 'Asia_Killzone', result: '-0.4k', type: 'DORMANT', color: 'text-muted' },
              ].map((s, i) => (
                <div key={i} className="bg-white/5 border border-white/5 p-4 rounded-2xl space-y-3 group hover:border-accent/30 transition-all">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black text-white uppercase tracking-widest">{s.name}</span>
                    <span className={cn(
                      "text-[8px] font-black px-2 py-0.5 rounded-full border",
                      s.type === 'ACTIVE' ? "bg-accent/10 text-accent border-accent/20 animate-pulse" : "bg-white/5 text-text-muted border-white/10"
                    )}>{s.type}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-black text-text-muted uppercase tracking-widest">Net Realized</span>
                    <span className={cn("text-[11px] font-black tabular-nums", s.result.startsWith('+') ? "text-accent" : "text-accent-alt")}>{s.result}</span>
                  </div>
                </div>
              ))}
           </div>
        </div>
      </div>

      {/* Main Chat Interface */}
      <div className="flex-1 flex flex-col bg-card/40 backdrop-blur-xl border border-border/60 rounded-[3rem] overflow-hidden shadow-2xl glass-effect h-full min-h-[600px]">
        {/* Lounge Header */}
        <div className="p-10 border-b border-white/5 bg-black/20 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <div className="w-16 h-16 rounded-[1.5rem] bg-accent/10 flex items-center justify-center border border-accent/30 shadow-[0_0_40px_rgba(var(--accent-rgb),0.2)]">
              <MessageSquare className="w-8 h-8 text-accent" />
            </div>
            <div className="space-y-2">
              <h2 className="text-2xl font-black text-white uppercase tracking-[4px] flex items-center gap-4 leading-none">
                Command Group
                <div className="flex items-center gap-2 px-4 py-1.5 rounded-full bg-accent/10 border border-accent/20">
                  <div className="w-2 h-2 rounded-full bg-accent animate-pulse shadow-[0_0_10px_var(--accent)]" />
                  <span className="text-[10px] font-black text-accent uppercase tracking-[2px]">ACTIVE_GROUP</span>
                </div>
              </h2>
              <div className="flex items-center gap-3 text-[10px] text-text-muted font-black uppercase tracking-[3px] opacity-60">
                <Lock className="w-3.5 h-3.5" />
                Secured Trading Comm • Peer-to-Peer Encryption Active
              </div>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-4">
            <button 
              onClick={() => {
                const inviteLink = `${window.location.origin}?join=command-group`;
                navigator.clipboard.writeText(inviteLink);
                // We'll use a standard alert for now as a fallback, but the copy is functional
                alert("GROUP LINK ACTIVATED: " + inviteLink + "\n\nShare this link to invite other traders to this group.");
              }}
              className="px-6 py-3 rounded-2xl border border-accent text-accent bg-accent/5 hover:bg-accent hover:text-black transition-all font-black text-[10px] uppercase tracking-widest active:scale-95 flex items-center gap-3 shadow-[0_0_15px_rgba(var(--accent-rgb),0.2)]"
            >
              <Share2 className="w-4 h-4" />
              Copy Group Invite
            </button>
            <div className="px-6 py-3 rounded-2xl border border-white/5 bg-black/40 flex items-center gap-4 shadow-inner">
               <div className="flex -space-x-3">
                  {[1,2,3].map(i => (
                    <div key={i} className="w-8 h-8 rounded-full bg-border border-2 border-black flex items-center justify-center text-[10px] font-black text-white">
                      {i}
                    </div>
                  ))}
               </div>
               <span className="text-[10px] font-black text-accent uppercase tracking-widest">248 In Cluster</span>
            </div>
          </div>
        </div>

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto p-10 space-y-10 custom-scrollbar bg-black/10">
          {/* Sentiment Bar */}
          <div className="sticky top-0 z-20 pb-8 translate-y-[-10px]">
             <div className="bg-black/60 backdrop-blur-2xl border border-white/5 rounded-2xl p-4 flex items-center justify-between shadow-2xl glass-effect">
                <div className="flex items-center gap-4">
                   <div className="w-8 h-8 rounded-lg bg-accent/10 flex items-center justify-center border border-accent/20">
                      <BrainCircuit className="w-4 h-4 text-accent" />
                   </div>
                   <div>
                      <div className="text-[9px] font-black text-text-muted uppercase tracking-[2px]">Neural Sentiment</div>
                      <div className="text-[11px] font-black text-white uppercase tracking-widest">Optimistic Expansion</div>
                   </div>
                </div>
                <div className="flex items-center gap-8">
                   <div className="hidden sm:flex flex-col items-end">
                      <span className="text-[8px] font-black text-accent uppercase tracking-widest">Bullish Bias</span>
                      <div className="w-32 h-1 bg-black/40 rounded-full mt-1 overflow-hidden">
                         <div className="h-full w-[72%] bg-accent" />
                      </div>
                   </div>
                   <div className="px-4 py-2 bg-white/5 border border-white/10 rounded-xl">
                      <span className="text-[10px] font-mono font-black text-white tracking-widest">1.08249</span>
                   </div>
                </div>
             </div>
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center h-full space-y-8">
              <div className="relative">
                <Loader2 className="w-16 h-16 text-accent animate-spin" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <Lock className="w-6 h-6 text-accent/40" />
                </div>
              </div>
              <p className="text-[11px] font-black uppercase tracking-[6px] text-text-muted animate-pulse">Establishing Secure Uplink...</p>
            </div>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full space-y-8 opacity-10">
              <ShieldCheck className="w-32 h-32 text-text-muted" />
              <p className="text-[14px] font-black uppercase tracking-[15px]">Radio Silence</p>
            </div>
          ) : (
            messages.map((msg, idx) => (
              <div 
                key={msg.id} 
                className={cn(
                  "group flex flex-col space-y-4 animate-in slide-in-from-bottom-6 duration-1000",
                  msg.user_id === user.id ? "items-end text-right" : "items-start text-left"
                )}
                style={{ animationDelay: `${idx * 100}ms` }}
              >
                <div className="flex items-center gap-4 px-2">
                  <div className={cn(
                    "flex flex-col",
                    msg.user_id === user.id ? "items-end" : "items-start"
                  )}>
                    <div className="flex items-center gap-3">
                      {msg.is_admin && <ShieldCheck className="w-3.5 h-3.5 text-accent" />}
                      <span className={cn(
                        "text-[10px] font-black uppercase tracking-[3px]",
                        msg.is_admin ? "text-accent" : "text-white/80"
                      )}>
                        {msg.sender_name}
                      </span>
                    </div>
                    <span className="text-[9px] font-black text-text-muted uppercase tracking-widest opacity-40 mt-1">SENT AT {msg.created_at ? format(new Date(msg.created_at), 'HH:mm:ss') : 'N/A'}</span>
                  </div>
                </div>

                <div className={cn(
                  "max-w-[75%] p-8 rounded-[2rem] border transition-all duration-500 shadow-2xl relative group/msg",
                  msg.user_id === user.id 
                    ? "bg-accent/5 border-accent/20 rounded-tr-none hover:bg-accent/10" 
                    : "bg-white/[0.03] border-white/5 rounded-tl-none hover:bg-white/[0.05]"
                )}>
                  {(msg.user_id === user.id || isAdmin) && (
                     <div className="absolute top-4 right-4 opacity-0 group-hover/msg:opacity-100 transition-opacity">
                        <button 
                          onClick={() => deleteMessage(msg.id, msg.user_id || '')}
                          className="p-2 bg-accent-alt/10 hover:bg-accent-alt/20 rounded-xl text-accent-alt transition-all"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                     </div>
                  )}
                  {msg.type === 'trade' && msg.trade_data ? (
                    <div className="space-y-8 min-w-[280px]">
                       <div className="flex items-center justify-between border-b border-white/5 pb-6">
                          <div className="flex flex-col gap-2">
                             <div className="flex items-center gap-3">
                                <TrendingUp className="w-4 h-4 text-accent" />
                                <span className="text-[10px] font-black text-accent uppercase tracking-[3px]">Institutional Alpha</span>
                             </div>
                             <span className="text-3xl font-black text-white tracking-widest uppercase">{msg.trade_data.symbol}</span>
                          </div>
                          <div className={cn(
                            "px-6 py-2.5 rounded-full text-[10px] font-black uppercase tracking-widest border shadow-xl",
                            msg.trade_data.type === 'Long' ? 'bg-blue-500/10 border-blue-500/30 text-blue-500' : 'bg-accent-alt/10 border-accent-alt/30 text-accent-alt'
                          )}>
                            {msg.trade_data.type}
                          </div>
                       </div>
                       
                       <div className="grid grid-cols-2 gap-10">
                          <div className="space-y-3">
                             <span className="text-[10px] font-black text-text-muted uppercase tracking-[3px] opacity-40">Entry Pivot</span>
                             <div className="font-mono text-xl font-black text-white tracking-tighter">{msg.trade_data.entryPrice.toFixed(5)}</div>
                          </div>
                          <div className="space-y-3">
                             <span className="text-[10px] font-black text-text-muted uppercase tracking-[3px] opacity-40">Exit Target</span>
                             <div className="font-mono text-xl font-black text-white tracking-tighter">{msg.trade_data.exitPrice?.toFixed(5) || 'RUNNING'}</div>
                          </div>
                       </div>

                       {msg.trade_data.pnl !== undefined && (
                         <div className="pt-6 border-t border-white/5 flex items-center justify-between">
                            <span className="text-[10px] font-black text-text-muted uppercase tracking-[3px] opacity-40">Reconciliation</span>
                            <div className={cn("text-2xl font-black tabular-nums tracking-tighter", msg.trade_data.pnl >= 0 ? "text-accent" : "text-accent-alt")}>
                               {formatCurrency(msg.trade_data.pnl)}
                            </div>
                         </div>
                       )}
                    </div>
                  ) : (
                    <p className="text-[15px] text-white/90 font-bold leading-relaxed uppercase tracking-wide tracking-tight">{msg.text}</p>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Input Area */}
        <div className="p-10 bg-black/40 backdrop-blur-xl border-t border-white/5">
          {canMessage ? (
            <form onSubmit={handleSendMessage} className="space-y-6">
              <div className="flex items-center gap-6">
                 <div className="flex gap-4">
                   <button 
                    type="button"
                    className="w-14 h-14 flex items-center justify-center rounded-2xl bg-white/5 border border-white/10 text-white/40 hover:text-white hover:bg-white/10 transition-all active:scale-95 shadow-xl glass-effect"
                   >
                      <ImageIcon className="w-6 h-6" />
                   </button>
                   <div className="relative group">
                      <button 
                        type="button"
                        className="h-14 px-8 rounded-2xl bg-white/5 border border-white/10 text-white/40 hover:text-white hover:bg-white/10 transition-all active:scale-95 flex items-center gap-4 shadow-xl glass-effect"
                      >
                         <Share2 className="w-5 h-5 group-hover:text-accent transition-colors" />
                         <span className="text-[11px] font-black uppercase tracking-[2px] hidden md:block">Transmit Data</span>
                      </button>
                      
                      <div className="absolute bottom-full mb-6 left-0 w-80 bg-card/90 backdrop-blur-2xl border border-white/10 rounded-[2.5rem] shadow-2xl opacity-0 group-hover:opacity-100 pointer-events-none group-hover:pointer-events-auto transition-all transform translate-y-4 group-hover:translate-y-0 z-50 overflow-hidden glass-effect">
                         <div className="p-8 border-b border-white/5 bg-black/40">
                            <span className="text-[10px] font-black text-accent uppercase tracking-[4px]">Neural Link: Trades</span>
                         </div>
                         <div className="max-h-64 overflow-y-auto custom-scrollbar p-4 space-y-2">
                            {trades.slice(0, 10).map(trade => (
                              <button
                                key={trade.id}
                                onClick={() => shareTrade(trade)}
                                className="w-full p-6 rounded-[1.5rem] hover:bg-white/5 border border-transparent hover:border-white/5 text-left flex items-center justify-between transition-all group/item"
                              >
                                 <div className="flex flex-col gap-1">
                                    <span className="text-sm font-black text-white uppercase tracking-widest">{trade.symbol}</span>
                                    <span className="text-[9px] text-text-muted font-black uppercase tracking-[3px]">{format(new Date(trade.entryDate), 'MMM d')}</span>
                                  </div>
                                  <span className={cn("text-xs font-black tabular-nums group-hover/item:scale-110 transition-transform", (trade.pnl || 0) >= 0 ? "text-accent" : "text-accent-alt")}>
                                     {formatCurrency(trade.pnl || 0)}
                                  </span>
                              </button>
                            ))}
                         </div>
                      </div>
                   </div>
                 </div>

                 <div className="flex-1 relative group">
                    <input 
                      type="text"
                      placeholder="BROADCAST MARKET INTELLIGENCE..."
                      value={inputText}
                      onChange={(e) => setInputText(e.target.value)}
                      className="w-full bg-black/60 border border-white/10 rounded-[1.5rem] py-6 px-10 text-[13px] font-black uppercase tracking-widest focus:outline-none focus:border-accent/40 placeholder:text-white/20 transition-all shadow-inner text-white"
                    />
                    <button 
                      type="submit"
                      disabled={sending || !inputText.trim()}
                      className="absolute right-4 top-1/2 -translate-y-1/2 w-16 h-12 bg-accent text-black rounded-xl hover:shadow-[0_0_20px_rgba(var(--accent-rgb),0.4)] transition-all active:scale-90 disabled:opacity-20 flex items-center justify-center shadow-xl"
                    >
                      {sending ? <Loader2 className="w-6 h-6 animate-spin" /> : <Send className="w-6 h-6" />}
                    </button>
                 </div>
              </div>
            </form>
          ) : (
            <div className="flex flex-col items-center justify-center gap-4 py-4">
               <div className="flex items-center gap-4 px-10 py-4 bg-white/5 border border-dashed border-white/10 rounded-[1.5rem] shadow-xl">
                  <ShieldAlert className="w-6 h-6 text-accent-alt animate-pulse" />
                  <div className="flex flex-col">
                    <p className="text-[11px] font-black text-white uppercase tracking-[3px]">Institutional Lock-out Active</p>
                    <p className="text-[9px] font-black text-text-muted uppercase tracking-[2px]">Upgrade to EXECUTIVE tier for broadcast privileges.</p>
                  </div>
               </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
