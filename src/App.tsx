/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// FX Journal Application Entry Point
import { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { ViewType, Trade, Strategy } from './types';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import TradesList from './components/TradesList';
import AIMentorChat from './components/AIMentorChat';
import AnalysisView from './components/AnalysisView';
import JournalView from './components/JournalView';
import LoungeView from './components/LoungeView';
import MarketView from './components/MarketView';
import SettingsView from './components/SettingsView';
import ToolsView from './components/ToolsView';
import TradeModal from './components/TradeModal';
import BacktestingView from './components/Backtesting/BacktestingView';
import Login from './components/Login';
import FeedbackModal from './components/FeedbackModal';
import CommandPalette from './components/CommandPalette';
import { SplashScreen } from './components/SplashScreen';
import { AnimatePresence, motion } from 'motion/react';
import { Search, Clock, Loader2, User, History, TrendingUp, Menu, X } from 'lucide-react';
import { format } from 'date-fns';
import { formatInTimeZone } from 'date-fns-tz';
import { cn, formatCurrency } from './lib/utils';
import { supabase, logout, uploadScreenshot } from './lib/supabase';
import { User as SupabaseUser } from '@supabase/supabase-js';
import { ToastContainer, ToastType } from './components/Toast';

interface AppProps {
  onOpenBackup: () => void;
}

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [activeView, setActiveView] = useState<ViewType>('Dashboard');
  const [trades, setTrades] = useState<Trade[]>([]);
  const [strategies, setStrategies] = useState<Strategy[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isFeedbackModalOpen, setIsFeedbackModalOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [dbStatus, setDbStatus] = useState<'connected' | 'error' | 'syncing'>('syncing');
  const [dbError, setDbError] = useState<string | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(localStorage.getItem('fx-sidebar-collapsed') === 'true');
  const [editingTrade, setEditingTrade] = useState<Trade | null>(null);

  const toggleSidebarCollapse = () => {
    setIsSidebarCollapsed(prev => {
      const newVal = !prev;
      localStorage.setItem('fx-sidebar-collapsed', String(newVal));
      return newVal;
    });
  };
  const [loading, setLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [timezone, setTimezone] = useState(localStorage.getItem('fx-timezone') || 'UTC');
  const [currency, setCurrency] = useState(localStorage.getItem('fx-currency') || 'USD');
  const [theme, setTheme] = useState(localStorage.getItem('fx-theme') || 'Matrix Green');
  const [aiEnabled, setAiEnabled] = useState(localStorage.getItem('fx-notif-ai') !== 'false');
  const [terminalConfig, setTerminalConfig] = useState({
    showEquityChart: true,
    showRadar: true,
    showAIExtractions: true,
    showMarketHours: true,
    compactMode: false
  });
  const [currentTime, setCurrentTime] = useState(new Date());
  const [toasts, setToasts] = useState<{id: string, message: string, type: ToastType}[]>([]);

  // Command Palette Shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const addToast = (message: string, type: ToastType = 'info') => {
    const id = Math.random().toString(36).substr(2, 9);
    setToasts(prev => [...prev, { id, message, type }]);
  };

  const removeToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  // Theme Applicator
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  // Expose timezone globally for components that might need it outside props
  useEffect(() => {
    (window as any).__FX_TIMEZONE__ = timezone;
  }, [timezone]);

  // Clock Update
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Timezone Listener
  useEffect(() => {
    const handleTzChange = (e: any) => setTimezone(e.detail);
    window.addEventListener('fx-timezone-change', handleTzChange);
    return () => window.removeEventListener('fx-timezone-change', handleTzChange);
  }, []);

  // Handle OAuth Popup/Redirect Return
  useEffect(() => {
    const handleOAuthReturn = async () => {
      // 1. Check if we have hash params (standard for redirects/popups)
      if (window.location.hash.includes('access_token')) {
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user) {
          setUser(session.user);
          setAuthLoading(false);
          
          // Notify parent if we are a popup
          if (window.opener) {
            try {
              window.opener.postMessage({ type: 'SUPABASE_AUTH_SUCCESS', session }, window.location.origin);
              window.close();
            } catch (e) {
              // cross-origin or other issues, fallback to automatic closing
              setTimeout(() => window.close(), 1000);
            }
          } else {
            // Clean URL for main window
            window.history.replaceState(null, '', window.location.pathname);
          }
        }
      }
    };
    handleOAuthReturn();

    // 2. Listen for messages from popups
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'SUPABASE_AUTH_SUCCESS' && event.data.session?.user) {
        setUser(event.data.session.user);
        setAuthLoading(false);
        addToast("FX Journal Access Granted", "success");
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  // Auth Listener
  useEffect(() => {
    let mounted = true;
    let authTimeout: NodeJS.Timeout;

    const initAuth = async () => {
      try {
        console.log("Initializing Auth Protocol...");
        
        // Failsafe timeout: if session check takes more than 2s, resolve loading anyway
        authTimeout = setTimeout(() => {
          if (mounted && authLoading) {
            console.warn("Auth initialization taking too long, resolving loading failsafe.");
            setAuthLoading(false);
          }
        }, 2000);

        const { data: { session }, error } = await supabase.auth.getSession();
        if (!mounted) return;

        if (error) {
          if (error.message.includes('Refresh Token') || error.message.includes('Invalid Refresh Token')) {
             console.warn("Stale auth session detected, clearing data...");
             await supabase.auth.signOut();
          }
          throw error;
        }
        
        if (session?.user) {
          console.log("Active Session Detected:", session.user.email);
          setUser(session.user);
        } else {
          console.log("No Active Session Found.");
        }
      } catch (err) {
        console.error("Auth Initialization Error:", err);
        if (mounted) setUser(null);
      } finally {
        if (mounted) {
          setAuthLoading(false);
          clearTimeout(authTimeout);
        }
      }
    };

    initAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      console.log(`Auth Event Triggered: ${event}`, session?.user?.email);
      
      if (mounted) {
        if (session?.user) {
          setUser(session.user);
        } else if (event === 'SIGNED_OUT') {
          setUser(null);
          setActiveView('Dashboard');
        }
        setAuthLoading(false);
      }
    });

    // Storage Sync check periodically to catch external logins (e.g. from popups)
    const storageCheck = setInterval(async () => {
      if (!user && mounted) {
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user && mounted) {
          setUser(session.user);
          setAuthLoading(false);
        }
      }
    }, 3000);

    return () => {
      mounted = false;
      subscription.unsubscribe();
      clearInterval(storageCheck);
      clearTimeout(authTimeout);
    };
  }, []); // Run ONCE on mount



  const fetchStrategies = useCallback(async () => {
    if (!user) return;
    try {
      const { data, error } = await supabase
        .from('strategies')
        .select('*')
        .eq('user_id', user.id);
      if (error) throw error;
      setStrategies(data || []);
    } catch (err) {
      console.error("Error fetching strategies:", err);
    }
  }, [user]);

  const isFirstLoadRef = useRef(true);

  const fetchTrades = useCallback(async () => {
    if (!user) return;
    
    if (isFirstLoadRef.current) {
      setLoading(true);
    }
    
    // Failsafe to ensure loading state resolves
    const timeout = setTimeout(() => {
      setLoading(false);
    }, 5000);

    try {
      setDbStatus('syncing');
      const { data, error } = await supabase
        .from('trades')
        .select('*')
        .eq('user_id', user.id)
        .order('entry_date', { ascending: false });

      if (error) throw error;
      setDbStatus('connected');
      
      const transformedData = (data || [])
        .filter((t: any) => t && t.id)
        .map((t: any) => ({
          ...t,
          userId: t.user_id,
          entryPrice: Number(t.entry_price),
          exitPrice: t.exit_price ? Number(t.exit_price) : undefined,
          entryDate: t.entry_date,
          exitDate: t.exit_date,
          quantity: Number(t.quantity),
          pnl: t.pnl ? Number(t.pnl) : undefined,
          riskReward: t.risk_reward,
          lessonsLearned: t.lessons_learned,
          executionChecklist: t.execution_checklist,
          analysis: {
            preTrade: t.pre_trade_analysis,
            postTrade: t.post_trade_analysis,
          },
          aiSummary: t.ai_summary,
          strategyId: t.strategy_id,
          createdAt: t.created_at,
          updatedAt: t.updated_at,
        }));
      
      setTrades(transformedData as Trade[]);
      isFirstLoadRef.current = false;
    } catch (err: any) {
      console.error("Critical error in fetchTrades:", err);
      setDbStatus('error');
      setDbError(err.message || "Failed to sync with ledger");
    } finally {
      clearTimeout(timeout);
      setLoading(false);
    }
  }, [user]); 

  useEffect(() => {
    const handleOpenSync = () => {
      setIsModalOpen(true);
    };
    const handleUpdate = () => {
      fetchTrades();
    };
    window.addEventListener('open-mt-sync', handleOpenSync);
    window.addEventListener('trade-updated', handleUpdate);
    return () => {
      window.removeEventListener('open-mt-sync', handleOpenSync);
      window.removeEventListener('trade-updated', handleUpdate);
    };
  }, [fetchTrades]);

  // Supabase Data Fetcher & Real-time
  useEffect(() => {
    if (!user) {
      setTrades([]);
      setStrategies([]);
      return;
    }

    // Sync user metadata to app state for persistent settings
    const meta = user.user_metadata;
    if (meta?.currency) {
      localStorage.setItem('fx-currency', meta.currency);
      setCurrency(meta.currency);
    }
    if (meta?.timezone) {
      localStorage.setItem('fx-timezone', meta.timezone);
      setTimezone(meta.timezone);
    }
    if (meta?.risk_per_trade) localStorage.setItem('fx-risk', meta.risk_per_trade);
    if (meta?.theme) {
      localStorage.setItem('fx-theme', meta.theme);
      setTheme(meta.theme);
    }
    if (meta?.notif_ai !== undefined) {
      localStorage.setItem('fx-notif-ai', meta.notif_ai.toString());
      setAiEnabled(meta.notif_ai);
    }
    
    setTerminalConfig({
      showEquityChart: meta?.show_equity_chart !== false,
      showRadar: meta?.show_radar !== false,
      showAIExtractions: meta?.show_ai_extrations !== false,
      showMarketHours: meta?.show_market_hours !== false,
      compactMode: meta?.compact_mode === true
    });

    fetchTrades();
    fetchStrategies();

    // Set up Real-time listener
    const channel = supabase
      .channel(`data_${user.id}`)
      .on('postgres_changes', { 
        event: '*', 
        schema: 'public', 
        table: 'trades',
        filter: `user_id=eq.${user.id}`
      }, () => {
        fetchTrades();
      })
      .on('postgres_changes', { 
        event: '*', 
        schema: 'public', 
        table: 'strategies',
        filter: `user_id=eq.${user.id}`
      }, () => {
        fetchStrategies();
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          console.log('Realtime trades channel subscribed');
        }
      });

    return () => {
      channel.unsubscribe();
    };
  }, [user, fetchTrades, fetchStrategies]);

  const handleSaveTrade = async (tradeData: any, selectedFiles: File[] = []) => {
    // Robust session check
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    if (sessionError || !session || !session.user) {
       console.error("No authenticated session for trade save.");
       addToast("Auth session missing! We couldn't verify your identity. Try logging out and back in.", "error");
       return;
    }
    const currentUser = session.user;

    setLoading(true);
    try {
      // Data Validation & Sanitization
      const sanitizedQuantity = Number(tradeData.quantity) || 1;
      const sanitizedEntry = Number(tradeData.entryPrice) || 0;
      const sanitizedExit = tradeData.exitPrice ? Number(tradeData.exitPrice) : undefined;
      
      // Calculate P&L safely
      let pnl = undefined;
      if (sanitizedExit !== undefined) {
        // Multiplier based on trade type
        const mult = (tradeData.type || 'Long') === 'Long' ? 1 : -1;
        pnl = (sanitizedExit - sanitizedEntry) * mult * sanitizedQuantity * 100;
      }

      // Handle file uploads
      let uploadedUrls: string[] = [];
      if (selectedFiles.length > 0) {
        const uploadPromises = selectedFiles.map(file => uploadScreenshot(currentUser.id, file));
        uploadedUrls = await Promise.all(uploadPromises);
      }

      const allScreenshots = [...(tradeData.screenshots || []), ...uploadedUrls];

      const transformLessons = (val: any) => {
        if (Array.isArray(val)) return val;
        if (typeof val === 'string' && val.trim()) {
           return val.split('\n').map(s => s.trim()).filter(Boolean);
        }
        return [];
      };

      // Alignment fix: TradeModal sends preTradeAnalysis/postTradeAnalysis as top level
      // JournalView sends them nested in analysis: { preTrade, postTrade }
      // We handle both here to be robust.
      const preTrade = tradeData.analysis?.preTrade || tradeData.preTradeAnalysis || '';
      const postTrade = tradeData.analysis?.postTrade || tradeData.postTradeAnalysis || '';

      const payload: any = {
        symbol: String(tradeData.symbol || 'PAIR').toUpperCase(),
        type: tradeData.type || 'Long',
        entry_price: sanitizedEntry,
        exit_price: sanitizedExit,
        quantity: sanitizedQuantity,
        entry_date: tradeData.entryDate ? new Date(tradeData.entryDate).toISOString() : new Date().toISOString(),
        exit_date: tradeData.exitDate ? new Date(tradeData.exitDate).toISOString() : null,
        pnl: pnl,
        status: sanitizedExit !== undefined ? 'Closed' : 'Open',
        notes: tradeData.notes || '',
        emotions: Array.isArray(tradeData.emotions) ? tradeData.emotions : [],
        lessons_learned: transformLessons(tradeData.lessonsLearned),
        rating: (tradeData.rating && Number(tradeData.rating) > 0) ? Number(tradeData.rating) : null,
        risk_reward: tradeData.riskReward || '',
        tags: Array.isArray(tradeData.tags) ? tradeData.tags : [],
        screenshots: allScreenshots,
        execution_checklist: Array.isArray(tradeData.executionChecklist) ? tradeData.executionChecklist : [],
        pre_trade_analysis: preTrade,
        post_trade_analysis: postTrade,
        ai_summary: tradeData.aiSummary || '',
        user_id: currentUser.id,
        updated_at: new Date().toISOString(),
      };

      if (tradeData.strategyId && tradeData.strategyId.trim() !== '') {
        payload.strategy_id = tradeData.strategyId;
      } else {
        payload.strategy_id = null;
      }

      if (tradeData.id) {
        const { error } = await supabase
          .from('trades')
          .update(payload)
          .eq('id', tradeData.id)
          .eq('user_id', currentUser.id);
        if (error) throw error;
        
        let toastType: ToastType = "success";
        if (payload.status === 'Closed' && payload.pnl !== undefined) {
          toastType = payload.pnl > 0 ? 'profit' : 'loss';
        }
        addToast(payload.pnl !== undefined ? `Execution synchronized: ${payload.pnl > 0 ? "Profit" : "Loss"} recorded` : "Execution log synchronized", toastType);
      } else {
        const { error } = await supabase
          .from('trades')
          .insert([{ ...payload, created_at: new Date().toISOString() }]);
        if (error) throw error;
        
        let toastType: ToastType = "success";
        if (payload.status === 'Closed' && payload.pnl !== undefined) {
          toastType = payload.pnl > 0 ? 'profit' : 'loss';
        }
        addToast(payload.pnl !== undefined ? `New position recorded: ${payload.pnl > 0 ? "Profit" : "Loss"} secured` : "New position recorded in ledger", toastType);
      }
      
      await fetchTrades();
      setIsModalOpen(false); // Close modal on success
      setEditingTrade(null);
    } catch (err: any) {
      console.error("Trade Save Failure:", err);
      addToast(err.message || "Failed to finalize execution log", "error");
    } finally {
      setIsSaving(false);
      setLoading(false);
    }
  };

  const handleDeleteTrade = useCallback(async (id: string) => {
    const { data: { session } } = await supabase.auth.getSession();
    const currentUser = session?.user || user;
    
    if (!currentUser) {
      addToast("Authentication session expired. Please log in again.", "error");
      return;
    }

    try {
      setLoading(true);
      
      // Delete record from trades table
      const { data, error } = await supabase
        .from('trades')
        .delete()
        .eq('id', id)
        .eq('user_id', currentUser.id)
        .select();
      
      if (error) throw error;
      
      // Update local state
      setTrades(prev => prev.filter(t => t.id !== id));
      
      if (!data || data.length === 0) {
        addToast("Record protected or already removed", "error");
      } else {
        addToast("Trade successfully purged", "success");
      }
      
      setIsModalOpen(false);
      setEditingTrade(null);
    } catch (error: any) {
      console.error("Critical error in handleDeleteTrade:", error);
      
      // Handle the specific "relation does not exist" error which usually points to a broken trigger
      if (error.code === '42P01' && error.message?.includes('trades_backup')) {
        addToast("Database Conflict: A legacy trigger is looking for 'trades_backup'. Please delete the trigger in Supabase SQL editor.", "error");
      } else {
        addToast(error.message || "Failed to purge trade record", "error");
      }
    } finally {
      setLoading(false);
    }
  }, [user]);

  const handleAddNewTrade = () => {
    setEditingTrade(null);
    setIsModalOpen(true);
  };

  const handleEditClick = (trade: Trade) => {
    setEditingTrade(trade);
    setIsModalOpen(true);
  };

  const stats = useMemo(() => {
    const closedTrades = trades.filter(t => t.status === 'Closed');
    const openTrades = trades.filter(t => t.status === 'Open');
    
    // Realized is strictly from closed trades in the DB
    const realizedPnl = closedTrades.reduce((acc, t) => acc + (t.pnl || 0), 0);
    
    // Unrealized is calculated for open trades that have an exitPrice (used as current price)
    const unrealizedPnl = openTrades.reduce((acc, t) => {
      if (t.entryPrice !== undefined && t.exitPrice !== undefined) {
        const mult = t.type === 'Long' ? 1 : -1;
        // Check for common multiplier if needed, assuming 100 as default or per instrument
        return acc + (t.exitPrice - t.entryPrice) * mult * t.quantity * 100;
      }
      return acc;
    }, 0);

    const winners = closedTrades.filter(t => (t.pnl || 0) > 0);
    const winRate = closedTrades.length > 0 ? Math.round((winners.length / closedTrades.length) * 100) : 0;
    
    return { 
      totalPnl: realizedPnl + unrealizedPnl, 
      winRate, 
      realized: realizedPnl, 
      unrealized: unrealizedPnl, 
      closedCount: closedTrades.length,
      openCount: openTrades.length
    };
  }, [trades]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const query = searchQuery.toLowerCase().trim();
    
    // Command Navigation Map
    const commands: Record<string, ViewType> = {
      'settings': 'Settings',
      'journal': 'Journal',
      'dashboard': 'Dashboard',
      'trades': 'Trades',
      'history': 'Trades',
      'analysis': 'Analysis',
      'performance': 'Performance',
      'market': 'Market',
      'lounge': 'Traders Lounge',
      'tools': 'Tools',
      'calendar': 'Tools',
      'feedback': 'Dashboard' // We can trigger the modal instead
    };

    if (commands[query]) {
       setActiveView(commands[query]);
       setSearchQuery('');
       addToast(`Navigated to ${commands[query]} Protocol`, "info");
       return;
    }

    if (query === 'new trade' || query === 'add trade' || query === 'new') {
       handleAddNewTrade();
       setSearchQuery('');
       return;
    }

    if (query === 'feedback') {
       setIsFeedbackModalOpen(true);
       setSearchQuery('');
       return;
    }

    // Default: If it looks like a symbol, switch to trades list and filter
    if (query.length >= 3 && query.length <= 10) {
       setActiveView('Trades');
       addToast(`Filtering and searching for ${query.toUpperCase()}...`, "info");
    }
  };

  const renderView = () => {
    const liveTrades = trades;

    if (loading && trades.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center min-h-[400px] space-y-4">
           <Loader2 className="w-8 h-8 text-accent animate-spin" />
           <p className="text-xs font-black uppercase tracking-widest text-text-muted">Querying Postgres...</p>
        </div>
      );
    }

    switch (activeView) {
      case 'Dashboard':
        return <Dashboard user={user} stats={stats} trades={liveTrades} strategies={strategies} timezone={timezone} onEditTrade={handleEditClick} onDeleteTrade={handleDeleteTrade} aiEnabled={aiEnabled} terminalConfig={terminalConfig} />;
      case 'Trades':
        return <TradesList trades={liveTrades} strategies={strategies} timezone={timezone} onAddTrade={handleAddNewTrade} onEditTrade={handleEditClick} onDeleteTrade={handleDeleteTrade} />;
      case 'Analysis':
      case 'Performance':
      case 'Trade Analysis':
      case 'AI Report':
        return <AnalysisView trades={liveTrades} strategies={strategies} timezone={timezone} view={activeView} user={user} aiEnabled={aiEnabled} onUpdateTrade={handleSaveTrade} onDeleteTrade={handleDeleteTrade} />;
      case 'Traders Lounge':
        return <LoungeView user={user} trades={trades} />;
      case 'Market':
        return <MarketView />;
      case 'Tools':
        return <ToolsView timezone={timezone} strategies={strategies} />;
      case 'Journal':
        return <JournalView trades={liveTrades} timezone={timezone} onUpdateTrade={handleSaveTrade} onDeleteTrade={handleDeleteTrade} />;
      case 'Settings':
        return <SettingsView trades={trades} user={user} onUpdateUser={setUser} />;
      case 'Backtesting':
        return <BacktestingView user={user} />;
      default:
        return (
          <div className="flex items-center justify-center min-h-[400px] text-slate-500">
            <div className="text-center space-y-4">
               <div className="w-16 h-16 bg-slate-900 rounded-2xl flex items-center justify-center mx-auto border border-slate-800">
                  <span className="text-2xl">⏳</span>
               </div>
               <p className="font-bold text-lg text-slate-300">{activeView} module is currently under development.</p>
               <button 
                onClick={() => setActiveView('Dashboard')}
                className="text-blue-400 hover:underline font-bold text-sm"
               >
                 Back to Dashboard
               </button>
            </div>
          </div>
        );
    }
  };

  const handleSendFeedback = async (data: { type: string; feedback: string }) => {
    // In a real environment, we would save this to Supabase or specialized feedback table
    // For now, simulate the transmission with a polished AI-style feedback loop
    console.log("Feedback Transmission Received:", data);
    await new Promise(resolve => setTimeout(resolve, 2000));
    addToast("Signal Received. Feedback transmitted to engineering core.", "success");
  };

  // Combined boot logic
  const isBooting = showSplash || (authLoading && !user);

  return (
    <div className="w-full h-full min-h-screen bg-bg">
      <AnimatePresence mode="wait">
        {isBooting ? (
          <motion.div 
            key="splash-boot"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
            className="w-full h-full"
          >
            <SplashScreen onComplete={() => setShowSplash(false)} />
          </motion.div>
        ) : !user ? (
          <motion.div 
            key="login"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full h-full"
          >
            <Login onLoginSuccess={setUser} />
          </motion.div>
        ) : (
          <motion.div 
            key="app"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex h-screen bg-bg text-text overflow-hidden font-sans w-full relative"
          >
            {/* Mobile Sidebar Overlay */}
            <AnimatePresence>
              {isSidebarOpen && (
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setIsSidebarOpen(false)}
                  className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
                />
              )}
            </AnimatePresence>

            <div className={cn(
               "fixed inset-y-0 left-0 z-50 lg:relative lg:z-0 lg:block transition-transform duration-300 transform shadow-2xl lg:shadow-none",
               isSidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
            )}>
              <Sidebar 
                user={user}
                activeView={activeView} 
                onViewChange={(view) => {
                  setActiveView(view);
                  setIsSidebarOpen(false);
                }} 
                onOpenFeedback={() => {
                  setIsFeedbackModalOpen(true);
                  setIsSidebarOpen(false);
                }}
                aiEnabled={aiEnabled}
                timezone={timezone}
                isCollapsed={isSidebarCollapsed}
                onToggleCollapse={toggleSidebarCollapse}
              />
            </div>

            <main className="flex-1 flex flex-col min-h-0 relative w-full overflow-hidden">
              {/* Header */}
              <header className="h-16 border-b border-border/60 flex items-center justify-between px-4 sm:px-8 bg-bg/80 backdrop-blur-md sticky top-0 z-10 w-full">
                <div className="flex items-center gap-4 sm:gap-10 flex-1 max-w-4xl">
                     <div className="flex items-baseline gap-2">
                        <span className="text-[10px] items-center gap-1.5 text-text-muted font-black uppercase tracking-[2px] hidden xl:flex">
                          FXJ <span className="opacity-30">/</span>
                        </span>
                        <h1 className="text-sm font-black text-white uppercase tracking-[1px] whitespace-nowrap">{activeView}</h1>
                     </div>

                     <button 
                       onClick={() => setIsSidebarOpen(true)}
                       className="lg:hidden p-2 hover:bg-white/5 rounded-lg text-text-muted transition-colors shrink-0"
                     >
                       <Menu className="w-5 h-5 text-accent" />
                     </button>

                     <div className="flex gap-2 sm:gap-10 shrink-0">
                        <div className="flex flex-col gap-0.5 sm:gap-1">
                           <span className="text-[8px] sm:text-[11px] uppercase text-text-muted tracking-[1px]">PnL</span>
                           <span className={cn("text-[10px] sm:text-[20px] font-semibold whitespace-nowrap", stats.totalPnl >= 0 ? 'text-accent' : 'text-accent-alt')}>
                              {formatCurrency(stats.totalPnl)}
                           </span>
                        </div>
                        <div className="flex flex-col gap-0.5 sm:gap-1 hidden xs:flex">
                           <span className="text-[8px] sm:text-[11px] uppercase text-text-muted tracking-[1px]">Win%</span>
                           <span className="text-[10px] sm:text-[20px] font-semibold">{stats.winRate}%</span>
                        </div>
                     </div>

                    <div onClick={() => setIsCommandPaletteOpen(true)} className="relative flex-1 max-w-sm group cursor-pointer hidden md:block">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted group-hover:text-accent transition-colors" />
                      <div className="w-full bg-card border border-border rounded-lg py-2 pl-10 pr-4 text-[12px] font-bold tracking-tight text-text-muted/40 hover:border-accent/30 transition-all uppercase flex items-center justify-between">
                        <span>Search or type command...</span>
                        <div className="flex items-center gap-1 opacity-60">
                           <span className="text-[8px] font-black bg-white/5 border border-border px-1.5 py-0.5 rounded leading-none">⌘</span>
                           <span className="text-[8px] font-black bg-white/5 border border-border px-1.5 py-0.5 rounded leading-none">K</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 sm:gap-4 shrink-0">
                    <button 
                      onClick={handleAddNewTrade}
                      className="bg-accent hover:opacity-90 text-black px-3 sm:px-5 py-2 sm:py-2.5 rounded-md transition-all font-semibold text-[10px] sm:text-sm active:scale-95 whitespace-nowrap"
                    >
                      + <span className="hidden xs:inline">NEW TRADE</span><span className="xs:hidden">TRADE</span>
                    </button>
                    <div className="flex items-center gap-1.5 sm:gap-4 bg-card px-3 py-1.5 rounded-lg border border-border hidden sm:flex">
                      <div className="flex items-center gap-2 pr-3 border-r border-border">
                         <div className={cn(
                           "w-2 h-2 rounded-full",
                           dbStatus === 'connected' ? "bg-accent animate-pulse shadow-[0_0_8px_var(--accent)]" : 
                           dbStatus === 'syncing' ? "bg-blue-400 animate-pulse" : "bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]"
                         )} />
                         <span className="text-[10px] font-black text-text-muted uppercase tracking-widest hidden xl:block">
                           {dbStatus === 'connected' ? ' Ledger Live' : dbStatus === 'syncing' ? 'Syncing...' : 'Ledger Error'}
                         </span>
                      </div>
                      <Clock className="w-4 h-4 text-text-muted" />
                      <div className="flex flex-col items-start leading-none gap-0.5">
                        <span className="text-[11px] font-medium text-text font-mono tabular-nums">
                          {formatInTimeZone(currentTime, timezone, 'HH:mm:ss')}
                        </span>
                        <span className="text-[8px] font-black text-accent uppercase tracking-tighter">
                          {timezone.split('/').pop()?.replace('_', ' ') || timezone}
                        </span>
                      </div>
                    </div>
                    
                    <div className="h-8 w-px bg-border mx-2" />
                    <div className="flex items-center gap-3">
                       <div className="flex flex-col items-end hidden sm:flex">
                          <span className="text-[10px] font-black text-text uppercase tracking-tight">
                            {user.user_metadata?.display_name || user.email?.split('@')[0] || 'Trader'}
                          </span>
                          <button onClick={() => logout()} className="text-[9px] font-black text-accent hover:text-accent-alt uppercase tracking-widest transition-colors">
                             Logout
                          </button>
                       </div>
                       <div className="w-10 h-10 rounded-xl bg-accent/10 border border-accent/20 flex items-center justify-center overflow-hidden">
                          <User className="w-5 h-5 text-accent" />
                       </div>
                    </div>
                  </div>
                </header>

              <div className="flex-1 overflow-y-auto p-4 sm:p-8 custom-scrollbar relative bg-bg">
                <div className="max-w-full lg:max-w-7xl mx-auto space-y-4 sm:space-y-6 pb-12">
                  {dbStatus === 'error' && (
                    <div className="bg-accent-alt/10 border border-accent-alt/20 p-4 rounded-xl flex items-center justify-between animate-in fade-in slide-in-from-top-4">
                      <div className="flex items-center gap-3">
                         <div className="w-8 h-8 rounded-lg bg-accent-alt/10 flex items-center justify-center">
                            <X className="w-4 h-4 text-accent-alt" />
                         </div>
                         <div className="flex flex-col">
                            <span className="text-xs font-black text-white uppercase tracking-widest">Protocol Outage Detected</span>
                            <span className="text-[10px] font-bold text-accent-alt/80 uppercase tracking-wider">{dbError || 'Direct Postgres connection failed.'}</span>
                         </div>
                      </div>
                      <button 
                        onClick={() => fetchTrades()} 
                        className="px-4 py-2 bg-accent-alt/20 hover:bg-accent-alt text-white hover:text-black rounded-lg text-[9px] font-black uppercase tracking-widest transition-all"
                      >
                        RETRY_CONNECTION
                      </button>
                    </div>
                  )}
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activeView}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={{ duration: 0.2, ease: "easeOut" }}
                      className="w-full"
                    >
                      {renderView()}
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>

              <TradeModal 
                isOpen={isModalOpen} 
                onClose={() => {
                  setIsModalOpen(false);
                  setEditingTrade(null);
                }} 
                onSave={handleSaveTrade} 
                onDelete={async (id) => {
                  await handleDeleteTrade(id);
                  setIsModalOpen(false);
                  setEditingTrade(null);
                }}
                editingTrade={editingTrade}
                strategies={strategies}
                allTrades={trades}
              />

              <FeedbackModal 
                isOpen={isFeedbackModalOpen}
                onClose={() => setIsFeedbackModalOpen(false)}
                onSubmit={handleSendFeedback}
              />
              <ToastContainer toasts={toasts} removeToast={removeToast} />
              
              <CommandPalette 
                isOpen={isCommandPaletteOpen}
                onClose={() => setIsCommandPaletteOpen(false)}
                onNavigate={setActiveView}
                onTradeSelect={(t) => handleEditClick(t)}
                trades={trades}
              />
              
              <AIMentorChat trades={trades} />
            </main>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}


