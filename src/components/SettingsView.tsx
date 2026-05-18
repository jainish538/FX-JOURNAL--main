import { useState, useEffect, useCallback } from 'react';
import { 
  User, 
  Shield, 
  Bell, 
  Globe, 
  Code,
  CheckCircle2,
  Loader2,
  Check,
  Plus,
  Trash2,
  Target,
  Clock,
  ChevronRight,
  BrainCircuit,
  TrendingUp,
  Zap,
  History,
  RotateCcw,
  X
} from 'lucide-react';
import { cn } from '../lib/utils';
import { supabase } from '../lib/supabase';
import { User as SupabaseUser } from '@supabase/supabase-js';
import { format } from 'date-fns';
import { Strategy, Trade } from '../types';

interface SettingsViewProps {
  trades: Trade[];
  user: SupabaseUser;
  onUpdateUser: (user: SupabaseUser) => void;
}

export default function SettingsView({ trades, user, onUpdateUser }: SettingsViewProps) {
  const [activeTab, setActiveTab] = useState<'profile' | 'preferences' | 'strategies' | 'terminal' | 'security'>('profile');
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Backtest State
  const [isBacktesting, setIsBacktesting] = useState(false);
  const [backtestStrategy, setBacktestStrategy] = useState<Strategy | null>(null);
  const [backtestParams, setBacktestParams] = useState({
    startDate: format(new Date(new Date().setDate(new Date().getDate() - 30)), 'yyyy-MM-dd'),
    endDate: format(new Date(), 'yyyy-MM-dd'),
    initialBalance: 10000
  });
  const [backtestResults, setBacktestResults] = useState<{
    trades: Trade[],
    metrics: {
      cagr: number,
      maxDrawdown: number,
      sharpeRatio: number,
      totalPnl: number,
      winRate: number,
      expectancy: number
    }
  } | null>(null);

  // Profile State
  const [displayName, setDisplayName] = useState(user.user_metadata?.display_name || user.email?.split('@')[0] || '');

  // Preferences State
  const [preferences, setPreferences] = useState({
    currency: user.user_metadata?.currency || localStorage.getItem('fx-currency') || 'USD',
    riskPerTrade: user.user_metadata?.risk_per_trade || localStorage.getItem('fx-risk') || '1.0',
    timezone: user.user_metadata?.timezone || localStorage.getItem('fx-timezone') || 'UTC',
    maxDrawdown: user.user_metadata?.max_drawdown || localStorage.getItem('fx-max-dd') || '5.0',
    dailyLossLimit: user.user_metadata?.daily_loss_limit || localStorage.getItem('fx-daily-loss') || '2.0',
    theme: user.user_metadata?.theme || localStorage.getItem('fx-theme') || 'Matrix Green',
    leverage: user.user_metadata?.leverage || '1:100',
    accountType: user.user_metadata?.account_type || 'Personal',
    startingBalance: user.user_metadata?.starting_balance || localStorage.getItem('fx-starting-balance') || '1000',
    propFirmMode: user.user_metadata?.prop_firm_mode === true,
    aiStrictness: user.user_metadata?.ai_strictness || 'High',
    notificationSound: user.user_metadata?.notif_sound !== false,
    notificationVisuals: user.user_metadata?.notif_visuals !== false
  });

  // Terminal Config State
  const [terminalConfig, setTerminalConfig] = useState({
    showEquityChart: user.user_metadata?.show_equity_chart !== false,
    showRadar: user.user_metadata?.show_radar !== false,
    showAIExtractions: user.user_metadata?.show_ai_extrations !== false,
    showMarketHours: user.user_metadata?.show_market_hours !== false,
    compactMode: user.user_metadata?.compact_mode === true,
    neuralFeedback: user.user_metadata?.neural_feedback !== false
  });

  // Strategies State
  const [strategies, setStrategies] = useState<Strategy[]>([]);
  const [stratLoading, setStratLoading] = useState(false);
  const [newStrat, setNewStrat] = useState({ name: '', timing: 'London', entryCriteria: '', exitCriteria: '', notes: '' });

  // Notifications State
  const [notifications, setNotifications] = useState({
    trades: user.user_metadata?.notif_trades !== false,
    journal: user.user_metadata?.notif_journal !== false,
    aiAlerts: user.user_metadata?.notif_ai !== false,
    volatility: user.user_metadata?.notif_volatility === true,
    security: user.user_metadata?.notif_security !== false
  });

  const fetchStrategies = useCallback(async () => {
    setStratLoading(true);
    try {
      const { data, error } = await supabase
        .from('strategies')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setStrategies(data || []);
    } catch (err) {
      console.error('Error fetching strategies:', err);
    } finally {
      setStratLoading(false);
    }
  }, [user.id]);

  useEffect(() => {
    if (activeTab === 'strategies') {
      fetchStrategies();
    }
  }, [activeTab, fetchStrategies]);

  useEffect(() => {
    if (saveSuccess) {
      const timer = setTimeout(() => setSaveSuccess(false), 3000);
      return () => clearTimeout(timer);
    }
  }, [saveSuccess]);

  const handleSaveProfile = async () => {
    setIsSaving(true);
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionData.session) {
         throw new Error("Auth session missing! Please log in again.");
      }

      const { data, error } = await supabase.auth.updateUser({
        data: { display_name: displayName }
      });
      if (error) throw error;
      onUpdateUser(data.user);
      setSaveSuccess(true);
    } catch (err) {
      console.error("Profile update failed:", err);
      alert("Failed to update profile.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSavePreferences = async () => {
    setIsSaving(true);
    try {
      // Sync to localStorage
      localStorage.setItem('fx-currency', preferences.currency);
      localStorage.setItem('fx-risk', preferences.riskPerTrade);
      localStorage.setItem('fx-timezone', preferences.timezone);
      localStorage.setItem('fx-max-dd', preferences.maxDrawdown);
      localStorage.setItem('fx-daily-loss', preferences.dailyLossLimit);
      localStorage.setItem('fx-theme', preferences.theme);
      document.documentElement.setAttribute('data-theme', preferences.theme);
      window.dispatchEvent(new CustomEvent('fx-theme-change', { detail: preferences.theme }));
      
      localStorage.setItem('fx-starting-balance', preferences.startingBalance);
      
      // Sync to Supabase User Metadata
      const { data, error } = await supabase.auth.updateUser({
        data: { 
          currency: preferences.currency,
          risk_per_trade: preferences.riskPerTrade,
          timezone: preferences.timezone,
          max_drawdown: preferences.maxDrawdown,
          daily_loss_limit: preferences.dailyLossLimit,
          theme: preferences.theme,
          leverage: preferences.leverage,
          account_type: preferences.accountType,
          starting_balance: preferences.startingBalance,
          show_equity_chart: terminalConfig.showEquityChart,
          show_radar: terminalConfig.showRadar,
          show_ai_extrations: terminalConfig.showAIExtractions,
          show_market_hours: terminalConfig.showMarketHours,
          compact_mode: terminalConfig.compactMode,
          notif_trades: notifications.trades,
          notif_journal: notifications.journal,
          notif_ai: notifications.aiAlerts
        }
      });

      if (error) throw error;
      onUpdateUser(data.user);
      
      // Notify about timezone change
      window.dispatchEvent(new CustomEvent('fx-timezone-change', { detail: preferences.timezone }));
      setSaveSuccess(true);
    } catch (err) {
      console.error("Preferences save failed:", err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleExportData = () => {
    // Basic CSV Export placeholder
    alert("Exporting trading logs to CSV... (Protocol Ready)");
  };

  const handleCreateStrategy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStrat.name.trim()) return;
    setIsSaving(true);
    try {
      const { error } = await supabase
        .from('strategies')
        .insert([{
          user_id: user.id,
          name: newStrat.name,
          timing: newStrat.timing,
          entry_criteria: newStrat.entryCriteria,
          exit_criteria: newStrat.exitCriteria,
          notes: newStrat.notes,
          timezone: preferences.timezone
        }]);

      if (error) throw error;
      setNewStrat({ name: '', timing: 'London', entryCriteria: '', exitCriteria: '', notes: '' });
      fetchStrategies();
      setSaveSuccess(true);
    } catch (err) {
      console.error('Error creating strategy:', err);
    } finally {
      setIsSaving(false);
    }
  };

  const deleteStrategy = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!confirm('Are you sure you want to delete this alpha model? This action is irreversible.')) return;
    try {
      const { error } = await supabase
        .from('strategies')
        .delete()
        .eq('id', id)
        .eq('user_id', user.id);
      if (error) throw error;
      fetchStrategies();
      setSaveSuccess(true);
    } catch (err) {
      console.error('Error deleting strategy:', err);
      alert("Failed to delete strategy.");
    }
  };

  const toggleNotification = (id: keyof typeof notifications) => {
    const newVal = !notifications[id];
    setNotifications({ ...notifications, [id]: newVal });
    localStorage.setItem(`fx-notif-${id}`, String(newVal));
  };

  const runBacktest = () => {
    if (!backtestStrategy) return;
    setIsBacktesting(true);
    
    setTimeout(() => {
      const filteredTrades = trades.filter(t => 
        t.strategyId === backtestStrategy.id && 
        new Date(t.entryDate) >= new Date(backtestParams.startDate) &&
        new Date(t.entryDate) <= new Date(backtestParams.endDate) &&
        t.status === 'Closed'
      ).sort((a, b) => new Date(a.entryDate).getTime() - new Date(b.entryDate).getTime());

      if (filteredTrades.length === 0) {
        setBacktestResults(null);
        setIsBacktesting(false);
        return;
      }

      // Calculate Metrics
      let currentBalance = backtestParams.initialBalance;
      let peakBalance = currentBalance;
      let maxDrawdown = 0;
      let totalPnl = 0;
      const returns: number[] = [];

      filteredTrades.forEach(t => {
        const pnl = t.pnl || 0;
        totalPnl += pnl;
        const tradeReturn = pnl / currentBalance;
        returns.push(tradeReturn);
        currentBalance += pnl;
        
        if (currentBalance > peakBalance) peakBalance = currentBalance;
        const dd = (peakBalance - currentBalance) / peakBalance;
        if (dd > maxDrawdown) maxDrawdown = dd;
      });

      const winRate = (filteredTrades.filter(t => (t.pnl || 0) > 0).length / filteredTrades.length) * 100;
      
      const durationYears = (new Date(backtestParams.endDate).getTime() - new Date(backtestParams.startDate).getTime()) / (1000 * 60 * 60 * 24 * 365.25);
      const cagr = durationYears > 0 
        ? (Math.pow(currentBalance / backtestParams.initialBalance, 1 / durationYears) - 1) * 100
        : 0;

      // Sharpe Ratio (simplified)
      const avgReturn = returns.reduce((a, b) => a + b, 0) / returns.length;
      const stdDev = Math.sqrt(returns.map(r => Math.pow(r - avgReturn, 2)).reduce((a, b) => a + b, 0) / returns.length) || 1;
      const sharpeRatio = (avgReturn / stdDev) * Math.sqrt(252); // Annualized

      // Expectancy
      const avgWin = filteredTrades.filter(t => (t.pnl || 0) > 0).reduce((a, b) => a + (b.pnl || 0), 0) / (filteredTrades.filter(t => (t.pnl || 0) > 0).length || 1);
      const avgLoss = Math.abs(filteredTrades.filter(t => (t.pnl || 0) < 0).reduce((a, b) => a + (b.pnl || 0), 0) / (filteredTrades.filter(t => (t.pnl || 0) < 0).length || 1));
      const expectancy = (avgWin * (winRate / 100)) - (avgLoss * (1 - (winRate / 100)));

      setBacktestResults({
        trades: filteredTrades,
        metrics: {
          cagr: isFinite(cagr) ? cagr : 0,
          maxDrawdown: maxDrawdown * 100,
          sharpeRatio: isFinite(sharpeRatio) ? sharpeRatio : 0,
          totalPnl,
          winRate,
          expectancy
        }
      });
      setIsBacktesting(false);
    }, 1500);
  };

  const tabs = [
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'preferences', label: 'Preferences', icon: Globe },
    { id: 'strategies', label: 'Strategies', icon: BrainCircuit },
    { id: 'terminal', label: 'Terminal', icon: Code },
    { id: 'security', label: 'Security', icon: Shield },
  ];

  const getInitials = () => {
    const name = displayName || 'Trader';
    return name.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-700">
      <div className="flex items-center justify-between">
        <div className="flex flex-col gap-1">
          <h2 className="text-[13px] font-black text-white uppercase tracking-[2.5px]">Master Terminal Console</h2>
          <p className="text-[11px] text-text-muted/60 uppercase font-bold tracking-wider">Configure your institutional quantitative parameters</p>
        </div>
        {saveSuccess && (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-accent/10 border border-accent/20 text-accent animate-in fade-in slide-in-from-top-2">
            <Check className="w-3 h-3" />
            <span className="text-[10px] font-black uppercase tracking-widest">Logic Updated</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
        {/* Navigation */}
        <div className="lg:col-span-1 flex grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:flex lg:flex-col gap-2">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={cn(
                "flex items-center gap-3 px-4 py-3 rounded-xl text-[11px] font-black uppercase tracking-widest transition-all",
                activeTab === tab.id 
                  ? "bg-accent/10 border border-accent/20 text-accent shadow-xl shadow-accent/5" 
                  : "text-text-muted hover:text-white hover:bg-white/5"
              )}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
            </button>
          ))}
        </div>

        {/* Content Area */}
        <div className="lg:col-span-3 bg-[#0a0a0a] border border-border rounded-2xl p-8 space-y-8 min-h-[600px]">
          {activeTab === 'profile' && (
            <div className="space-y-8 animate-in slide-in-from-right-2 duration-300">
              <div className="flex items-center gap-6">
                 <div className="w-20 h-20 rounded-3xl bg-accent/10 border border-accent/20 flex items-center justify-center text-accent text-2xl font-black shadow-2xl shadow-accent/5">
                   {getInitials()}
                 </div>
                 <div className="space-y-1">
                    <h3 className="text-xl font-black text-white uppercase tracking-tighter">{displayName}</h3>
                    <p className="text-[10px] font-black text-text-muted/60 uppercase tracking-widest">{user.email}</p>
                    <div className="flex gap-2 mt-3">
                       <span className="text-[8px] font-black bg-accent/10 text-accent px-2.5 py-1 rounded border border-accent/20 uppercase tracking-widest">Quantitative Analyst</span>
                       <span className="text-[8px] font-black bg-blue-500/10 text-blue-500 px-2.5 py-1 rounded border border-blue-500/20 uppercase tracking-widest">Verified Trader</span>
                    </div>
                 </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-8 border-t border-white/5">
                <div className="space-y-2">
                   <label className="text-[10px] font-black text-text-muted uppercase tracking-[1.5px] ml-1">Terminal Alias</label>
                   <input 
                    type="text" 
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full bg-white/5 border border-border rounded-xl px-5 py-3.5 text-sm focus:outline-none focus:border-accent/40 transition-all font-medium placeholder:text-text-muted/30"
                    placeholder="Enter your public handle..."
                   />
                </div>
                <div className="space-y-2">
                   <label className="text-[10px] font-black text-text-muted uppercase tracking-[1.5px] ml-1">Security Identifier (Email)</label>
                   <input 
                    type="email" 
                    disabled
                    value={user.email} 
                    className="w-full bg-white/5 border border-border rounded-xl px-5 py-3.5 text-sm opacity-40 cursor-not-allowed font-mono"
                   />
                </div>
              </div>

              <div className="pt-8 border-t border-white/5 flex justify-end">
                 <button 
                  onClick={handleSaveProfile}
                  disabled={isSaving}
                  className="bg-accent text-black px-8 py-3.5 rounded-xl text-[11px] font-black uppercase tracking-[2px] hover:opacity-90 transition-all active:scale-95 flex items-center gap-3 disabled:opacity-50 shadow-xl shadow-accent/10"
                 >
                    {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Shield className="w-4 h-4" />}
                    Encrypt & Update Identity
                 </button>
              </div>
            </div>
          )}

          {activeTab === 'preferences' && (
            <div className="space-y-8 animate-in slide-in-from-right-2 duration-300">
                <div className="p-6 bg-accent/5 border border-accent/20 rounded-2xl flex items-center gap-5">
                   <div className="w-12 h-12 rounded-xl bg-accent/10 flex items-center justify-center">
                      <Target className="w-6 h-6 text-accent" />
                   </div>
                   <div className="space-y-1">
                      <h3 className="text-[12px] font-black text-white uppercase tracking-widest">Risk Architecture & Localization</h3>
                      <p className="text-[10px] text-text-muted font-bold uppercase tracking-wider opacity-60">Quantify your edge with institutional-grade risk parameters</p>
                   </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="space-y-2">
                     <label className="text-[10px] font-black text-text-muted uppercase tracking-widest ml-1">Calculation Currency</label>
                     <select 
                      className="w-full bg-white/5 border border-border rounded-xl px-5 py-3.5 text-sm focus:outline-none focus:border-accent/40 transition-all font-bold uppercase tracking-wider cursor-pointer"
                      value={preferences.currency}
                      onChange={(e) => setPreferences({ ...preferences, currency: e.target.value })}
                     >
                        <option value="USD">USD - United States Dollar</option>
                        <option value="GBP">GBP - British Pound Sterling</option>
                        <option value="EUR">EUR - European Euro</option>
                        <option value="JPY">JPY - Japanese Yen</option>
                        <option value="AUD">AUD - Australian Dollar</option>
                        <option value="INR">INR - Indian Rupee</option>
                     </select>
                  </div>
                  <div className="space-y-2">
                     <label className="text-[10px] font-black text-text-muted uppercase tracking-widest ml-1">Master Timezone Control</label>
                     <select 
                      className="w-full bg-white/5 border border-border rounded-xl px-5 py-3.5 text-sm focus:outline-none focus:border-accent/40 transition-all font-bold uppercase tracking-wider cursor-pointer"
                      value={preferences.timezone}
                      onChange={(e) => setPreferences({ ...preferences, timezone: e.target.value })}
                     >
                        <option value="UTC">UTC (Institutional Standard)</option>
                        <option value="America/New_York">New York (EST/EDT)</option>
                        <option value="Europe/London">London (GMT/BST)</option>
                        <option value="Asia/Tokyo">Tokyo (JST)</option>
                        <option value="Asia/Dubai">Dubai (GST)</option>
                        <option value="Asia/Kolkata">Mumbai (IST)</option>
                        <option value="Australia/Sydney">Sydney (AEST/AEDT)</option>
                     </select>
                  </div>
                  <div className="space-y-2">
                     <label className="text-[10px] font-black text-text-muted uppercase tracking-widest ml-1">Starting Capital ({preferences.currency})</label>
                     <div className="relative">
                        <input 
                          type="number" 
                          step="100"
                          value={preferences.startingBalance} 
                          onChange={(e) => setPreferences({ ...preferences, startingBalance: e.target.value })}
                          className="w-full bg-white/5 border border-border rounded-xl px-5 py-3.5 text-sm focus:outline-none transition-all font-bold" 
                        />
                        <span className="absolute right-5 top-1/2 -translate-y-1/2 text-accent font-black">{preferences.currency}</span>
                     </div>
                  </div>
                  <div className="space-y-2">
                     <label className="text-[10px] font-black text-text-muted uppercase tracking-widest ml-1">Risk Exposure Default (%)</label>
                     <div className="relative">
                        <input 
                          type="number" 
                          step="0.1"
                          value={preferences.riskPerTrade} 
                          onChange={(e) => setPreferences({ ...preferences, riskPerTrade: e.target.value })}
                          className="w-full bg-white/5 border border-border rounded-xl px-5 py-3.5 text-sm focus:outline-none transition-all font-bold" 
                        />
                        <span className="absolute right-5 top-1/2 -translate-y-1/2 text-accent font-black">%</span>
                     </div>
                  </div>
                  <div className="space-y-2">
                     <label className="text-[10px] font-black text-text-muted uppercase tracking-widest ml-1">Account Leverage</label>
                     <select 
                      className="w-full bg-white/5 border border-border rounded-xl px-5 py-3.5 text-sm focus:outline-none focus:border-accent/40 transition-all font-bold uppercase tracking-wider cursor-pointer"
                      value={preferences.leverage}
                      onChange={(e) => setPreferences({ ...preferences, leverage: e.target.value })}
                     >
                        <option value="1:1">1:1 (Institutional)</option>
                        <option value="1:10">1:10 (Conservative)</option>
                        <option value="1:30">1:30 (EU/AU Standard)</option>
                        <option value="1:100">1:100 (Classic)</option>
                        <option value="1:500">1:500 (Aggressive)</option>
                     </select>
                  </div>
                  <div className="space-y-2">
                     <label className="text-[10px] font-black text-text-muted uppercase tracking-widest ml-1">Max Portfolio Drawdown (%)</label>
                     <div className="relative">
                        <input 
                          type="number" 
                          step="0.1"
                          value={preferences.maxDrawdown} 
                          onChange={(e) => setPreferences({ ...preferences, maxDrawdown: e.target.value })}
                          className="w-full bg-white/5 border border-border rounded-xl px-5 py-3.5 text-sm focus:outline-none transition-all font-bold" 
                        />
                        <span className="absolute right-5 top-1/2 -translate-y-1/2 text-accent font-black">%</span>
                     </div>
                  </div>
                  <div className="space-y-2">
                     <label className="text-[10px] font-black text-text-muted uppercase tracking-widest ml-1">Daily Loss Limit (%)</label>
                     <div className="relative">
                        <input 
                          type="number" 
                          step="0.1"
                          value={preferences.dailyLossLimit} 
                          onChange={(e) => setPreferences({ ...preferences, dailyLossLimit: e.target.value })}
                          className="w-full bg-white/5 border border-border rounded-xl px-5 py-3.5 text-sm focus:outline-none transition-all font-bold" 
                        />
                        <span className="absolute right-5 top-1/2 -translate-y-1/2 text-accent font-black">%</span>
                     </div>
                  </div>
                  <div className="space-y-2">
                     <label className="text-[10px] font-black text-text-muted uppercase tracking-widest ml-1">Interface Protocol Theme</label>
                     <select 
                      className="w-full bg-white/5 border border-border rounded-xl px-5 py-3.5 text-sm focus:outline-none focus:border-accent/40 transition-all font-bold uppercase tracking-wider cursor-pointer"
                      value={preferences.theme}
                      onChange={(e) => {
                        const theme = e.target.value;
                        setPreferences({ ...preferences, theme });
                        localStorage.setItem('fx-theme', theme);
                        document.documentElement.setAttribute('data-theme', theme);
                        window.dispatchEvent(new CustomEvent('fx-theme-change', { detail: theme }));
                      }}
                     >
                        <option value="Matrix Green">Matrix Green (Default)</option>
                        <option value="Cyber Blue">Cyber Blue</option>
                        <option value="Carbon Fiber">Carbon Fiber</option>
                        <option value="Bloody Sunset">Bloody Sunset</option>
                        <option value="Obsidian Gold">Obsidian Gold</option>
                        <option value="Violet Void">Violet Void</option>
                        <option value="Forest Deep">Forest Deep</option>
                        <option value="Neon Purple">Neon Purple</option>
                        <option value="Frostbite">Frostbite (Arctic)</option>
                        <option value="Emerald City">Emerald City</option>
                        <option value="Midnight Rose">Midnight Rose</option>
                        <option value="Titanium">Titanium (Monochrome)</option>
                        <option value="Volcanic">Volcanic (Lava)</option>
                        <option value="Oceanic">Oceanic (Deep Sea)</option>
                     </select>
                  </div>
                  <div className="space-y-4">
                     <label className="text-[10px] font-black text-text-muted uppercase tracking-widest ml-1">Prop-Firm Protocol</label>
                     <div 
                       onClick={() => setPreferences({ ...preferences, propFirmMode: !preferences.propFirmMode })}
                       className={cn(
                         "flex items-center justify-between p-4 rounded-xl border cursor-pointer transition-all",
                         preferences.propFirmMode ? "bg-accent/10 border-accent/20" : "bg-white/5 border-white/5 hover:border-white/10"
                       )}
                     >
                        <div className="flex items-center gap-3">
                           <Shield className={cn("w-4 h-4", preferences.propFirmMode ? "text-accent" : "text-text-muted")} />
                           <span className={cn("text-[11px] font-black uppercase tracking-widest", preferences.propFirmMode ? "text-accent" : "text-white")}>
                              {preferences.propFirmMode ? "FUNDED_MODE ACTIVE" : "STANDARD_MODE"}
                           </span>
                        </div>
                        <div className={cn(
                          "w-10 h-5 rounded-full p-1 transition-colors flex items-center",
                          preferences.propFirmMode ? "bg-accent" : "bg-white/10"
                        )}>
                           <div className={cn(
                             "w-3 h-3 bg-black rounded-full transition-transform",
                             preferences.propFirmMode ? "translate-x-5" : "translate-x-0"
                           )} />
                        </div>
                     </div>
                  </div>
                </div>

                <div className="pt-8 border-t border-white/5 flex justify-between items-center">
                  <button 
                    onClick={handleExportData}
                    className="text-[10px] font-black text-text-muted hover:text-white uppercase tracking-widest underline decoration-accent/30 underline-offset-4"
                  >
                    Export Binary Trading logs (.CSV)
                  </button>
                  <button 
                    onClick={handleSavePreferences}
                    disabled={isSaving}
                    className="bg-accent text-black px-8 py-3.5 rounded-xl text-[11px] font-black uppercase tracking-[2px] hover:opacity-90 transition-all active:scale-95 flex items-center gap-3 disabled:opacity-50 shadow-2xl shadow-accent/10"
                  >
                    {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Shield className="w-4 h-4" />}
                    Encrypt & Sync Preferences
                  </button>
                </div>

                <div className="pt-8 border-t border-white/5 space-y-6">
                  <h3 className="text-[12px] font-black text-white uppercase tracking-widest flex items-center gap-2">
                    <Bell className="w-3.5 h-3.5 text-accent" />
                    Protocol Notifications
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                     {[
                       { id: 'trades', label: 'Execution Alerts', desc: 'Sync with Supabase', icon: Bell },
                       { id: 'journal', label: 'Journal Protocol', desc: 'Logging reminders', icon: CheckCircle2 },
                       { id: 'aiAlerts', label: 'AI Intelligence', desc: 'Performance insights', icon: BrainCircuit },
                       { id: 'notificationVisuals', label: 'Neural Visual Alerts', desc: 'Enhanced UI feedback', icon: Target },
                       { id: 'notificationSound', label: 'Audio Protocol', desc: 'Sonic execution feedback', icon: Zap },
                     ].map((notif) => (
                       <div key={notif.id} className="flex items-center justify-between p-5 bg-[#0d0d0d] border border-white/5 rounded-2xl group hover:border-accent/20 transition-all">
                          <div className="flex gap-4">
                             <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/5 flex items-center justify-center group-hover:bg-accent/10 transition-colors">
                                <notif.icon className={cn("w-4 h-4 transition-colors", (preferences as any)[notif.id] || (notifications as any)[notif.id] ? "text-accent" : "text-text-muted")} />
                             </div>
                             <div>
                                <p className="text-[11px] font-black text-white uppercase tracking-widest">{notif.label}</p>
                                <p className="text-[9px] text-text-muted/60 font-medium mt-0.5">{notif.desc}</p>
                             </div>
                          </div>
                          <div 
                            onClick={() => {
                              if (notif.id in preferences) {
                                setPreferences({ ...preferences, [notif.id]: !(preferences as any)[notif.id] });
                              } else {
                                toggleNotification(notif.id as any);
                              }
                            }}
                            className={cn(
                              "w-10 h-5 rounded-full p-1 cursor-pointer transition-colors flex items-center",
                              (preferences as any)[notif.id] || (notifications as any)[notif.id] ? "bg-accent" : "bg-white/10"
                            )}
                          >
                             <div className={cn(
                               "w-3 h-3 bg-black rounded-full transition-transform",
                               (preferences as any)[notif.id] || (notifications as any)[notif.id] ? "translate-x-5" : "translate-x-0"
                             )} />
                          </div>
                       </div>
                     ))}
                  </div>
                </div>
            </div>
          )}

          {activeTab === 'terminal' && (
            <div className="space-y-8 animate-in slide-in-from-right-2 duration-300">
               <div className="p-6 bg-blue-500/5 border border-blue-500/20 rounded-2xl flex items-center gap-5">
                  <div className="w-12 h-12 rounded-xl bg-blue-500/10 flex items-center justify-center">
                    <Code className="w-6 h-6 text-blue-500" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-[12px] font-black text-white uppercase tracking-widest">Terminal Interface Configuration</h3>
                    <p className="text-[10px] text-text-muted font-bold uppercase tracking-wider opacity-60">Optimize your layout for high-frequency analysis</p>
                  </div>
               </div>

               <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[
                    { id: 'showEquityChart', label: 'Equity Trajectory', desc: 'Main performance visualization', icon: TrendingUp },
                    { id: 'showRadar', label: 'Asset Radar', desc: 'Real-time symbol scanning', icon: Globe },
                    { id: 'showMarketHours', label: 'Market Chronometer', desc: 'Global session tracking', icon: Clock },
                    { id: 'showAIExtractions', label: 'Cognitive Insights', desc: 'AI-driven trade summaries', icon: BrainCircuit },
                    { id: 'compactMode', label: 'High Density Protocol', desc: 'Minimize UI padding for complexity', icon: Zap },
                  ].map((cfg) => (
                    <div key={cfg.id} className="flex items-center justify-between p-6 bg-[#0d0d0d] border border-white/5 rounded-2xl group hover:border-blue-500/20 transition-all">
                       <div className="flex gap-4">
                          <div className={cn(
                            "w-10 h-10 rounded-xl bg-white/5 border border-white/5 flex items-center justify-center group-hover:bg-blue-500/10 transition-colors",
                            terminalConfig[cfg.id as keyof typeof terminalConfig] && "bg-blue-500/5 border-blue-500/20"
                          )}>
                             <cfg.icon className={cn("w-4 h-4 transition-colors", terminalConfig[cfg.id as keyof typeof terminalConfig] ? "text-blue-500" : "text-text-muted")} />
                          </div>
                          <div>
                             <p className="text-[11px] font-black text-white uppercase tracking-widest">{cfg.label}</p>
                             <p className="text-[9px] text-text-muted/60 font-medium mt-0.5">{cfg.desc}</p>
                          </div>
                       </div>
                       <div 
                         onClick={() => setTerminalConfig({ ...terminalConfig, [cfg.id]: !terminalConfig[cfg.id as keyof typeof terminalConfig] })}
                         className={cn(
                           "w-10 h-5 rounded-full p-1 cursor-pointer transition-colors flex items-center",
                           terminalConfig[cfg.id as keyof typeof terminalConfig] ? "bg-blue-500" : "bg-white/10"
                         )}
                       >
                          <div className={cn(
                            "w-3 h-3 bg-black rounded-full transition-transform",
                            terminalConfig[cfg.id as keyof typeof terminalConfig] ? "translate-x-5" : "translate-x-0"
                          )} />
                       </div>
                    </div>
                  ))}
                  <div className="md:col-span-2 space-y-2">
                     <label className="text-[10px] font-black text-text-muted uppercase tracking-widest ml-1">AI Mentor Calibration</label>
                     <select 
                      className="w-full bg-white/5 border border-border rounded-xl px-5 py-3.5 text-sm focus:outline-none focus:border-accent/40 transition-all font-bold uppercase tracking-wider cursor-pointer"
                      value={preferences.aiStrictness}
                      onChange={(e) => setPreferences({ ...preferences, aiStrictness: e.target.value })}
                     >
                        <option value="High">High (Professional Technical)</option>
                        <option value="Elite">Elite (Maximum Brutality)</option>
                        <option value="Medium">Medium (Balanced)</option>
                        <option value="Supportive">Supportive (Learning Focused)</option>
                     </select>
                  </div>
               </div>

               <div className="pt-8 border-t border-white/5 space-y-6">
                  <h3 className="text-[12px] font-black text-white uppercase tracking-widest flex items-center gap-2">
                    <Globe className="w-3.5 h-3.5 text-accent" />
                    External Institutional Integrations
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                     {[
                       { name: 'OANDA API', status: 'Available soon', icon: '🏦' },
                       { name: 'TradingView', status: 'Beta Phase', icon: '📉' },
                       { name: 'MetaTrader 5', status: 'In Development', icon: '🏛️' },
                     ].map((api) => (
                       <div key={api.name} className="p-6 bg-black border border-white/5 rounded-2xl flex flex-col items-center justify-center space-y-3 opacity-40 grayscale group hover:opacity-100 hover:grayscale-0 transition-all cursor-not-allowed">
                          <span className="text-3xl">{api.icon}</span>
                          <span className="text-[10px] font-black text-white uppercase tracking-widest">{api.name}</span>
                          <span className="text-[8px] font-black text-accent uppercase tracking-widest bg-accent/10 px-2 py-0.5 rounded border border-accent/20">{api.status}</span>
                       </div>
                     ))}
                  </div>
               </div>

               <div className="pt-8 border-t border-white/5 flex justify-end">
                  <button 
                    onClick={handleSavePreferences}
                    disabled={isSaving}
                    className="bg-blue-500 text-black px-8 py-3.5 rounded-xl text-[11px] font-black uppercase tracking-[2px] hover:opacity-90 transition-all active:scale-95 flex items-center gap-3 disabled:opacity-50 shadow-2xl shadow-blue-500/10"
                  >
                    {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Code className="w-4 h-4" />}
                    Synchronize UI Manifest
                  </button>
               </div>
            </div>
          )}

          {activeTab === 'strategies' && (
            <div className="space-y-8 animate-in slide-in-from-right-2 duration-300">
               <div className="p-6 bg-accent/5 border border-accent/20 rounded-2xl flex items-center gap-5">
                  <div className="w-12 h-12 rounded-xl bg-accent/10 flex items-center justify-center">
                    <BrainCircuit className="w-6 h-6 text-accent" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-[12px] font-black text-white uppercase tracking-widest">Alpha Strategy Lab</h3>
                    <p className="text-[10px] text-text-muted font-bold uppercase">Define and track institutional execution models</p>
                  </div>
               </div>

               {/* New Strategy Form */}
               <div className="bg-[#0d0d0d] border border-border rounded-2xl p-6">
                  <h4 className="text-[10px] font-black text-white uppercase tracking-widest mb-6 flex items-center gap-2">
                    <Plus className="w-3.5 h-3.5 text-accent" />
                    Deploy New Strategy
                  </h4>
                  <form onSubmit={handleCreateStrategy} className="space-y-6">
                     <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                           <label className="text-[9px] font-black text-text-muted uppercase tracking-widest ml-1">Strategy Name</label>
                           <input 
                            type="text" 
                            required
                            value={newStrat.name}
                            onChange={(e) => setNewStrat({ ...newStrat, name: e.target.value })}
                            placeholder="e.g. London Sweep 2.0"
                            className="w-full bg-black/40 border border-border rounded-xl px-4 py-3 text-sm focus:border-accent/40 transition-all font-bold"
                           />
                        </div>
                        <div className="space-y-2">
                           <label className="text-[9px] font-black text-text-muted uppercase tracking-widest ml-1">Core Timing</label>
                           <select 
                            value={newStrat.timing}
                            onChange={(e) => setNewStrat({ ...newStrat, timing: e.target.value })}
                            className="w-full bg-black/40 border border-border rounded-xl px-4 py-3 text-sm focus:border-accent/40"
                           >
                              <option>London Session</option>
                              <option>NY Session</option>
                              <option>Asian Session</option>
                              <option>Daily Trend</option>
                              <option>Swing Model</option>
                           </select>
                        </div>
                     </div>
                     <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                           <label className="text-[9px] font-black text-text-muted uppercase tracking-widest ml-1">Entry Criteria</label>
                           <textarea 
                            value={newStrat.entryCriteria}
                            onChange={(e) => setNewStrat({ ...newStrat, entryCriteria: e.target.value })}
                            placeholder="Define entry triggers..."
                            className="w-full bg-black/40 border border-border rounded-xl px-4 py-3 text-sm focus:border-accent/40 h-24 resize-none"
                           />
                        </div>
                        <div className="space-y-2">
                           <label className="text-[9px] font-black text-text-muted uppercase tracking-widest ml-1">Exit Protocol</label>
                           <textarea 
                            value={newStrat.exitCriteria}
                            onChange={(e) => setNewStrat({ ...newStrat, exitCriteria: e.target.value })}
                            placeholder="Define profit-taking levels..."
                            className="w-full bg-black/40 border border-border rounded-xl px-4 py-3 text-sm focus:border-accent/40 h-24 resize-none"
                           />
                        </div>
                     </div>
                     <button 
                      type="submit"
                      disabled={isSaving}
                      className="w-full bg-accent text-black py-4 rounded-xl font-black text-[11px] uppercase tracking-[3px] shadow-xl shadow-accent/5 hover:opacity-90 active:scale-95 transition-all"
                     >
                        Confirm Strategy Deployment
                     </button>
                  </form>
               </div>

               {/* Strategies List */}
               <div className="space-y-4">
                  <h4 className="text-[10px] font-black text-white uppercase tracking-widest flex items-center gap-2">
                    <Target className="w-3.5 h-3.5 text-accent" />
                    Deployed Models
                  </h4>
                  {stratLoading ? (
                    <div className="py-12 flex justify-center">
                       <Loader2 className="w-6 h-6 text-accent animate-spin" />
                    </div>
                  ) : strategies.length === 0 ? (
                    <div className="py-12 text-center bg-white/[0.01] border border-dashed border-border rounded-2xl">
                       <p className="text-[10px] font-black text-text-muted/40 uppercase tracking-widest">No Alpha Models Deployed</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                       {strategies.map((strat) => (
                         <div key={strat.id} className="p-5 bg-[#0d0d0d] border border-border rounded-2xl group hover:border-accent/30 transition-all relative">
                            <button 
                               onClick={() => deleteStrategy(strat.id)}
                               className="absolute top-4 right-4 p-2 text-text-muted/30 hover:text-accent-alt transition-colors"
                            >
                               <Trash2 className="w-3.5 h-3.5" />
                            </button>
                            <div className="space-y-4">
                               <div className="space-y-1">
                                  <div className="flex items-center gap-2">
                                     <span className="text-[8px] font-black bg-accent/10 text-accent px-1.5 py-0.5 rounded border border-accent/20 uppercase tracking-[1px]">{strat.timing}</span>
                                     <span className="text-[8px] font-bold text-text-muted uppercase">Deployed {strat.created_at ? format(new Date(strat.created_at), 'MMM d, yyyy') : 'Recently'}</span>
                                  </div>
                                  <h5 className="text-sm font-black text-white uppercase">{strat.name}</h5>
                               </div>
                               <div className="pt-4 mt-2 border-t border-white/5 flex gap-2">
                                  <button 
                                    onClick={() => setBacktestStrategy(strat)}
                                    className="flex-1 bg-white/5 hover:bg-accent/10 hover:text-accent border border-white/10 rounded-lg py-2 text-[10px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2"
                                  >
                                    <History className="w-3 h-3" />
                                    Run Backtest
                                  </button>
                               </div>
                               <div className="grid grid-cols-1 gap-2 pt-3 border-t border-white/5">
                                  <div className="flex items-start gap-2">
                                     <ChevronRight className="w-3 h-3 text-accent mt-0.5" />
                                     <p className="text-[10px] text-text-muted line-clamp-2 uppercase font-medium leading-relaxed">{strat.entry_criteria || 'No entry requirements specified.'}</p>
                                  </div>
                                </div>
                            </div>
                         </div>
                       ))}
                    </div>
                  )}
               </div>
            </div>
          )}

          {activeTab === 'security' && (
            <div className="space-y-8 animate-in slide-in-from-right-2 duration-300">
               <div className="p-6 bg-accent/5 border border-accent/20 rounded-2xl flex gap-5">
                  <div className="w-12 h-12 rounded-xl bg-accent/10 flex items-center justify-center">
                    <Shield className="w-6 h-6 text-accent" />
                  </div>
                  <div className="space-y-1">
                     <h3 className="text-[12px] font-black text-white uppercase tracking-widest">Encryption & Authorization</h3>
                     <p className="text-[10px] text-text-muted font-bold uppercase leading-relaxed">Your data is secured via institutional-grade Supabase RLS protocols. All transmissions are encrypted via SSL/TLS 1.3.</p>
                  </div>
               </div>

               <div className="space-y-6">
                  <h3 className="text-sm font-black text-white uppercase tracking-widest">Terminal Integrity</h3>
                  <div className="space-y-4 text-left">
                     {[
                       { label: 'Cloud Database RLS', status: 'Enforced', desc: 'Row Level Security active' },
                       { label: 'Token Cycle Management', status: 'Secure', desc: 'JWT Rotation implemented' },
                       { label: 'User Data Segregation', status: 'Isolated', desc: 'Strict multi-tenant architecture' }
                     ].map((item, i) => (
                       <div key={i} className="flex items-center justify-between p-5 bg-[#0d0d0d] border border-white/5 rounded-2xl">
                          <div className="space-y-1">
                             <p className="text-[11px] font-black text-white uppercase tracking-widest">{item.label}</p>
                             <p className="text-[9px] text-text-muted/60 font-medium mt-0.5">{item.desc}</p>
                          </div>
                          <div className="flex items-center gap-2 px-3 py-1 rounded bg-green-500/10 border border-green-500/20">
                             <div className="w-1.5 h-1.5 rounded-full bg-green-500" />
                             <span className="text-[8px] font-black text-green-500 uppercase tracking-widest">{item.status}</span>
                          </div>
                       </div>
                     ))}
                  </div>
               </div>
            </div>
          )}
        </div>
      </div>
      {/* Backtest Modal/Panel */}
      {backtestStrategy && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-black/80 backdrop-blur-xl" onClick={() => { if (!isBacktesting) setBacktestStrategy(null); }} />
          <div className="relative bg-[#0a0a0a] border border-border w-full max-w-2xl rounded-3xl overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="p-8 border-b border-white/5">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-lg font-black text-white uppercase tracking-wider flex items-center gap-2">
                  <History className="w-5 h-5 text-accent" />
                  Backtest Simulator: {backtestStrategy.name}
                </h3>
                <button onClick={() => setBacktestStrategy(null)} className="p-2 hover:bg-white/5 rounded-xl transition-all">
                  <X className="w-5 h-5 text-text-muted" />
                </button>
              </div>
              <p className="text-[10px] font-bold text-text-muted uppercase tracking-[2px]">Simulating historical edge against verified execution logs</p>
            </div>

            <div className="p-8 h-[70vh] overflow-y-auto custom-scrollbar">
              {!backtestResults ? (
                <div className="space-y-8">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <label className="text-[9px] font-black text-text-muted uppercase tracking-widest">Start Date</label>
                      <input 
                        type="date"
                        value={backtestParams.startDate}
                        onChange={(e) => setBacktestParams({ ...backtestParams, startDate: e.target.value })}
                        className="w-full bg-white/5 border border-border rounded-xl px-4 py-3 text-sm text-white focus:border-accent/40"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[9px] font-black text-text-muted uppercase tracking-widest">End Date</label>
                      <input 
                        type="date"
                        value={backtestParams.endDate}
                        onChange={(e) => setBacktestParams({ ...backtestParams, endDate: e.target.value })}
                        className="w-full bg-white/5 border border-border rounded-xl px-4 py-3 text-sm text-white focus:border-accent/40"
                      />
                    </div>
                    <div className="space-y-2 md:col-span-2">
                      <label className="text-[9px] font-black text-text-muted uppercase tracking-widest">Simulation Primary Balance</label>
                      <div className="relative">
                        <input 
                          type="number"
                          value={backtestParams.initialBalance}
                          onChange={(e) => setBacktestParams({ ...backtestParams, initialBalance: parseInt(e.target.value) || 0 })}
                          className="w-full bg-white/5 border border-border rounded-xl px-4 py-3 text-sm text-white focus:border-accent/40 pl-8 font-black"
                        />
                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-accent font-black">$</span>
                      </div>
                    </div>
                  </div>

                  <div className="bg-accent/5 p-6 rounded-2xl border border-accent/10">
                    <h4 className="text-[10px] font-black text-accent uppercase tracking-widest mb-2">Backtest Logic</h4>
                    <p className="text-[11px] text-text-muted font-bold leading-relaxed uppercase">
                      The engine will iterate through all CLOSED executions identified with this strategy within the sample window. It will calculate CAGR based on the duration, drawdown from peak equity, and risk-adjusted Sharpe Ratio assuming the provided initial balance.
                    </p>
                  </div>

                  <button 
                    onClick={runBacktest}
                    disabled={isBacktesting}
                    className="w-full bg-accent text-black py-4 rounded-xl font-black text-[12px] uppercase tracking-[3px] shadow-2xl shadow-accent/10 flex items-center justify-center gap-3 disabled:opacity-50"
                  >
                    {isBacktesting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Zap className="w-5 h-5" />}
                    {isBacktesting ? "Initializing Simulation Engine..." : "Start Neural Backtest Simulation"}
                  </button>
                </div>
              ) : (
                <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4">
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                    {[
                      { label: 'CAGR (%)', value: backtestResults.metrics.cagr.toFixed(2) + '%', icon: TrendingUp, color: 'text-accent' },
                      { label: 'Max Drawdown', value: backtestResults.metrics.maxDrawdown.toFixed(2) + '%', icon: Shield, color: 'text-accent-alt' },
                      { label: 'Sharpe Ratio', value: backtestResults.metrics.sharpeRatio.toFixed(2), icon: Target, color: 'text-blue-500' },
                      { label: 'Expectancy', value: '$' + backtestResults.metrics.expectancy.toFixed(2), icon: Zap, color: 'text-accent' },
                      { label: 'Win Rate', value: Math.round(backtestResults.metrics.winRate) + '%', icon: CheckCircle2, color: 'text-accent' },
                      { label: 'Total PnL', value: '$' + backtestResults.metrics.totalPnl.toFixed(2), icon: History, color: backtestResults.metrics.totalPnl >= 0 ? 'text-accent' : 'text-accent-alt' }
                    ].map((m) => (
                      <div key={m.label} className="p-4 bg-white/5 border border-white/5 rounded-2xl flex flex-col gap-2">
                        <div className="flex items-center gap-2 text-[8px] font-black text-text-muted uppercase tracking-widest">
                          <m.icon className="w-3 h-3" />
                          {m.label}
                        </div>
                        <div className={cn("text-xl font-black tabular-nums tracking-tighter", m.color)}>{m.value}</div>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-4">
                    <h4 className="text-[10px] font-black text-white uppercase tracking-widest flex items-center gap-2">
                      <Clock className="w-3.5 h-3.5 text-accent" />
                      Simulation Log: {backtestResults.trades.length} Executions
                    </h4>
                    <div className="space-y-2">
                      {backtestResults.trades.map((t) => (
                        <div key={t.id} className="p-3 bg-white/[0.02] border border-white/5 rounded-xl flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className={cn("w-1 h-6 rounded-full", (t.pnl || 0) >= 0 ? 'bg-accent' : 'bg-accent-alt')} />
                            <div className="flex flex-col">
                              <span className="text-[11px] font-bold text-white uppercase">{t.symbol}</span>
                              <span className="text-[9px] text-text-muted font-bold">{format(new Date(t.entryDate), 'MMM d, HH:mm')}</span>
                            </div>
                          </div>
                          <div className={cn("text-[11px] font-black tabular-nums", (t.pnl || 0) >= 0 ? 'text-accent' : 'text-accent-alt')}>
                            {(t.pnl || 0) >= 0 ? '+' : ''}{t.pnl?.toFixed(2)}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <button 
                    onClick={() => setBacktestResults(null)}
                    className="w-full bg-white/10 hover:bg-white/20 text-white py-4 rounded-xl font-black text-[11px] uppercase tracking-[2px] transition-all"
                  >
                    Reset Simulation Parameters
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
