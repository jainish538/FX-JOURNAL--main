import { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { 
  ArrowRightLeft, 
  Globe, 
  ShieldCheck, 
  Copy, 
  Trash2, 
  Loader2, 
  Plus,
  Terminal,
  Check
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { cn } from '../../lib/utils';

export default function BrokerConnect({ user }: { user: any }) {
  const [accounts, setAccounts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  
  const [formData, setFormData] = useState({
    brokerName: '',
    platform: 'MT5' as 'MT4' | 'MT5',
    accountNumber: '',
    accountName: '',
    serverName: ''
  });

  const fetchAccounts = async () => {
    try {
      const { data, error } = await supabase
        .from('broker_accounts')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      setAccounts(data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAccounts();
  }, [user]);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      // Generate a secure raw token for the user
      const rawToken = 'PROTOCOL_' + Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
      
      // Hash the token for database storage
      // Note: In browser we can use SubtleCrypto for hashing
      const msgUint8 = new TextEncoder().encode(rawToken);
      const hashBuffer = await crypto.subtle.digest('SHA-256', msgUint8);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      const apiTokenHash = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
      
      const { error } = await supabase.from('broker_accounts').insert({
        user_id: user.id,
        broker_name: formData.brokerName,
        platform: formData.platform,
        account_number: formData.accountNumber,
        account_name: formData.accountName,
        server_name: formData.serverName,
        api_token_hash: apiTokenHash,
        status: 'active'
      });

      if (error) throw error;
      
      // We show the raw token to the user only this once
      alert(`BRIDGE PROVISIONED SUCCESSFULLY!\n\nYour API Token: ${rawToken}\n\nIMPORTANT: Copy this token now. It will never be shown again for security reasons.`);
      
      setIsAdding(false);
      setFormData({ brokerName: '', platform: 'MT5', accountNumber: '', accountName: '', serverName: '' });
      fetchAccounts();
    } catch (err) {
      console.error(err);
      alert('Node bridge establishment failed. Check console for details.');
    } finally {
      setLoading(false);
    }
  };

  const deleteAccount = async (id: string) => {
    try {
      await supabase.from('broker_accounts').delete().eq('id', id);
      fetchAccounts();
    } catch (err) {
      console.error(err);
    }
  };

  const copyToken = (token: string) => {
    navigator.clipboard.writeText(token);
    setCopiedId(token);
    setTimeout(() => setCopiedId(null), 2000);
  };

  if (loading && accounts.length === 0) {
    return (
      <div className="flex items-center justify-center h-full">
         <Loader2 className="w-8 h-8 text-accent animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-8 space-y-8">
      <div className="flex items-center justify-between">
         <div className="space-y-1">
            <h3 className="text-xl font-black text-white uppercase tracking-tight">Connected Execution Nodes</h3>
            <p className="text-text-muted text-[10px] font-bold uppercase tracking-widest leading-loose">
               Secure bridges for live data synchronization and direct journaling.
            </p>
         </div>
         <button 
           onClick={() => setIsAdding(!isAdding)}
           className={cn(
             "px-6 py-3 rounded-xl text-[10px] font-black uppercase tracking-[2px] transition-all flex items-center gap-3",
             isAdding ? "bg-white/10 text-white" : "bg-accent text-black hover:scale-105 active:scale-95"
           )}
         >
            {isAdding ? <Plus className="w-4 h-4 rotate-45" /> : <Plus className="w-4 h-4" />}
            {isAdding ? 'CANCEL ACTION' : 'PROVISION NEW NODE'}
         </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
         {isAdding && (
           <motion.div 
             initial={{ opacity: 0, y: 20 }}
             animate={{ opacity: 1, y: 0 }}
             className="col-span-full bg-accent/5 border border-accent/20 rounded-[2rem] p-10 space-y-8"
           >
              <div className="flex items-center gap-4 mb-4">
                 <div className="w-12 h-12 rounded-2xl bg-accent/20 flex items-center justify-center pnl-shadow">
                    <Globe className="w-6 h-6 text-accent" />
                 </div>
                 <div>
                    <h4 className="text-[13px] font-black text-white uppercase tracking-widest font-mono">MetaTrader Instance Configuration</h4>
                    <p className="text-[10px] font-bold text-accent uppercase tracking-widest opacity-70">New Bridge Provisioning</p>
                 </div>
              </div>

              <form onSubmit={handleConnect} className="grid grid-cols-1 md:grid-cols-2 gap-8">
                 <div className="space-y-2">
                    <label className="text-[10px] font-black text-text-muted uppercase tracking-widest ml-1">Terminal Platform</label>
                    <select 
                      value={formData.platform}
                      onChange={e => setFormData({...formData, platform: e.target.value as any})}
                      className="w-full bg-black/40 border border-white/10 rounded-2xl p-5 text-sm font-black text-white outline-none focus:border-accent/40 transition-all"
                    >
                       <option value="MT4">METATRADER 4 (LEGACY)</option>
                       <option value="MT5">METATRADER 5 (NEO)</option>
                    </select>
                 </div>

                 <div className="space-y-2">
                    <label className="text-[10px] font-black text-text-muted uppercase tracking-widest ml-1">Broker Name</label>
                    <input 
                      type="text" 
                      placeholder="E.G. IC MARKETS, FTMO"
                      required
                      value={formData.brokerName}
                      onChange={e => setFormData({...formData, brokerName: e.target.value})}
                      className="w-full bg-black/40 border border-white/10 rounded-2xl p-5 text-sm font-black text-white outline-none focus:border-accent/40 transition-all placeholder:text-white/10 uppercase"
                    />
                 </div>

                 <div className="space-y-2">
                    <label className="text-[10px] font-black text-text-muted uppercase tracking-widest ml-1">Account Global ID</label>
                    <input 
                      type="text" 
                      placeholder="ACCOUNT NUMBER"
                      required
                      value={formData.accountNumber}
                      onChange={e => setFormData({...formData, accountNumber: e.target.value})}
                      className="w-full bg-black/40 border border-white/10 rounded-2xl p-5 text-sm font-black text-white outline-none focus:border-accent/40 transition-all placeholder:text-white/10"
                    />
                 </div>

                 <div className="space-y-2">
                    <label className="text-[10px] font-black text-text-muted uppercase tracking-widest ml-1">Terminal Server</label>
                    <input 
                      type="text" 
                      placeholder="E.G. IC-Live-01"
                      required
                      value={formData.serverName}
                      onChange={e => setFormData({...formData, serverName: e.target.value})}
                      className="w-full bg-black/40 border border-white/10 rounded-2xl p-5 text-sm font-black text-white outline-none focus:border-accent/40 transition-all placeholder:text-white/10"
                    />
                 </div>

                 <div className="col-span-full pt-4">
                    <button 
                      type="submit"
                      disabled={loading}
                      className="w-full py-5 bg-accent text-black rounded-2xl text-[11px] font-black uppercase tracking-[5px] shadow-2xl shadow-accent/20 hover:scale-[1.01] transition-all flex items-center justify-center gap-3 disabled:opacity-50"
                    >
                       {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Globe className="w-5 h-5" />}
                       ESTABLISH SECURE NODE BRIDGE
                    </button>
                 </div>
              </form>
           </motion.div>
         )}

         {accounts.map((acc) => (
           <div key={acc.id} className="bg-white/5 border border-white/10 rounded-[2rem] p-8 flex flex-col gap-6 relative group overflow-hidden hover:border-accent/20 transition-all">
              <div className="flex items-start justify-between relative z-10">
                 <div className="flex items-center gap-4">
                    <div className="w-12 h-14 bg-black border border-white/5 rounded-2xl flex items-center justify-center">
                       <span className="text-[10px] font-black text-accent">{acc.platform}</span>
                    </div>
                    <div>
                       <h4 className="text-sm font-black text-white uppercase tracking-wider">{acc.broker_name}</h4>
                       <span className="text-[9px] font-black text-text-muted uppercase tracking-widest">SERVER: {acc.server_name}</span>
                    </div>
                 </div>
                 <div className="flex gap-2">
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-accent/10 border border-accent/20 rounded-full">
                       <div className="w-1.5 h-1.5 bg-accent rounded-full animate-pulse shadow-[0_0_8px_var(--accent)]" />
                       <span className="text-[9px] font-black text-accent uppercase tracking-tighter">NODE ACTIVE</span>
                    </div>
                    <button 
                      onClick={() => deleteAccount(acc.id)}
                      className="p-2 hover:bg-red-500/10 hover:text-red-400 text-text-muted transition-all rounded-lg"
                    >
                       <Trash2 className="w-4 h-4" />
                    </button>
                 </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                 <div className="bg-black/20 p-4 rounded-xl border border-white/5">
                    <span className="text-[8px] font-black text-text-muted uppercase tracking-widest block mb-1">BALANCE</span>
                    <span className="text-[15px] font-black text-white tabular-nums">${acc.balance?.toFixed(2) || '0.00'}</span>
                 </div>
                 <div className="bg-black/20 p-4 rounded-xl border border-white/5">
                    <span className="text-[8px] font-black text-text-muted uppercase tracking-widest block mb-1">EQUITY</span>
                    <span className="text-[15px] font-black text-accent tabular-nums">${acc.equity?.toFixed(2) || '0.00'}</span>
                 </div>
              </div>

              <div className="space-y-2">
                 <label className="text-[9px] font-black text-text-muted uppercase tracking-widest flex items-center gap-2">
                    <ShieldCheck className="w-3 h-3" />
                    Protocol Access Key
                 </label>
                 <div className="flex gap-2">
                    <input 
                      type="password" 
                      readOnly 
                      value={acc.api_token_hash}
                      className="flex-1 bg-black/40 border border-white/10 rounded-xl p-3.5 text-xs font-mono font-bold text-accent/60 outline-none"
                    />
                    <button 
                      onClick={() => copyToken(acc.api_token_hash)}
                      className="p-3.5 bg-white/5 rounded-xl hover:bg-white/10 transition-all text-white border border-white/5"
                    >
                       {copiedId === acc.api_token_hash ? <Check className="w-4 h-4 text-accent" /> : <Copy className="w-4 h-4" />}
                    </button>
                 </div>
                 <p className="text-[8px] font-bold text-text-muted/40 uppercase tracking-widest text-center">
                    Copy this token to your Terminal Bridge EA to synchronize executions.
                 </p>
              </div>

              {/* Background accent */}
              <div className="absolute -bottom-10 -right-10 w-40 h-40 bg-accent/5 blur-3xl rounded-full group-hover:bg-accent/10 transition-all pointer-events-none" />
           </div>
         ))}

         {accounts.length === 0 && !isAdding && (
           <div className="col-span-full flex flex-col items-center justify-center py-20 bg-white/[0.02] border border-dashed border-white/10 rounded-[3rem] gap-6">
              <div className="w-20 h-20 rounded-[2rem] bg-white/5 border border-white/10 flex items-center justify-center">
                 <ArrowRightLeft className="w-10 h-10 text-white/10" />
              </div>
              <div className="text-center space-y-2">
                 <h4 className="text-lg font-black text-white uppercase tracking-tight">No Connected Terminal Nodes</h4>
                 <p className="text-[10px] font-bold text-text-muted uppercase tracking-widest max-w-[300px] leading-relaxed mx-auto opacity-60">
                    Sync your live Metatrader terminal to the Protocol for automated journaling and edge analysis.
                 </p>
              </div>
              <button 
                onClick={() => setIsAdding(true)}
                className="px-10 py-5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-2xl text-[10px] font-black uppercase tracking-[3px] text-white transition-all"
              >
                 PROVISION INITIAL BRIDGE
              </button>
           </div>
         )}
      </div>
    </div>
  );
}
