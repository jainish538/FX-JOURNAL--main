import { useState } from 'react';
import { ViewType } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X,
  Lock,
  LayoutDashboard, 
  BarChart3, 
  BookOpen, 
  PieChart, 
  Globe, 
  Bot,
  Users, 
  Settings, 
  HelpCircle,
  Wrench,
  ChevronDown,
  Activity,
  FileText,
  CalendarDays,
  MessageSquare,
  History,
  TrendingUp,
  BrainCircuit,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronRight,
  ArrowRightLeft
} from 'lucide-react';
import { cn } from '../lib/utils';

interface SidebarProps {
  user: any;
  activeView: ViewType;
  onViewChange: (view: ViewType) => void;
  onOpenFeedback: () => void;
  aiEnabled?: boolean;
  timezone: string;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
}

export default function Sidebar({ 
  user, 
  activeView, 
  onViewChange, 
  onOpenFeedback, 
  aiEnabled = true, 
  timezone,
  isCollapsed,
  onToggleCollapse
}: SidebarProps) {
  const [expandedMenus, setExpandedMenus] = useState<string[]>(['Analysis']);

  const isAdmin = user?.email === 'sathwarajainish0@gmail.com';
  const isVip = user?.user_metadata?.role === 'vip' || isAdmin;

  const toggleMenu = (name: string) => {
    setExpandedMenus(prev => 
      prev.includes(name) ? prev.filter(m => m !== name) : [...prev, name]
    );
  };

  const menuItems = [
    { name: 'Dashboard' as ViewType, icon: LayoutDashboard },
    { name: 'Trades' as ViewType, icon: BarChart3 },
    { name: 'Journal' as ViewType, icon: BookOpen },
    { name: 'Backtesting' as ViewType, icon: History },
    { 
      name: 'Analysis' as ViewType, 
      icon: PieChart, 
      hasSub: true,
      subItems: [
        { name: 'Performance', icon: Activity },
        { name: 'Trade Analysis', icon: FileText }
      ]
    },
    { name: 'Market' as ViewType, icon: Globe },
    aiEnabled ? { name: 'AI Report' as ViewType, icon: Bot, isPro: true } : null,
    { name: 'Traders Lounge' as ViewType, icon: Users },
    { name: 'Tools' as ViewType, icon: Wrench },
  ].filter(Boolean) as any[];

  const isActive = (item: any) => {
    if (activeView === item.name) return true;
    if (item.subItems?.some((sub: any) => activeView === sub.name)) return true;
    return false;
  };

  const SidebarItem = ({ item, activeView, onViewChange, isActive }: any) => (
    <button
      onClick={() => onViewChange(item.name)}
      title={isCollapsed ? item.name : undefined}
      className={cn(
        "w-full flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all duration-200 group relative text-sm font-medium",
        isActive
          ? "bg-accent/10 text-accent" 
          : "text-text-muted hover:text-white hover:bg-white/5",
        isCollapsed && "justify-center px-0"
      )}
    >
      <item.icon className={cn(
        "w-5 h-5 transition-all shrink-0",
        isActive ? "text-accent" : "text-text-muted group-hover:text-white"
      )} />
      {!isCollapsed && <span className="flex-1 text-left whitespace-nowrap overflow-hidden">{item.name}</span>}
      {isActive && !isCollapsed && (
        <div className="w-1 h-1 rounded-full bg-accent" />
      )}
    </button>
  );

  return (
    <aside className={cn(
      "border-r border-border/60 bg-[#050505] flex flex-col h-full shrink-0 relative overflow-hidden transition-all duration-500 ease-in-out",
      isCollapsed ? "w-[80px]" : "w-[260px]"
    )}>
      {/* Decorative background element */}
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-accent/5 blur-[120px] rounded-full -translate-y-1/2 translate-x-1/2 pointer-events-none" />

      <div className="p-6 pb-2 relative z-10 flex flex-col">
        <div className="flex items-center justify-between mb-8 h-10">
          <AnimatePresence mode="wait">
            {!isCollapsed ? (
              <motion.button 
                key="logo-expanded"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                onClick={() => onViewChange('Dashboard')}
                className="logo text-[15px] font-black tracking-[3px] text-white flex items-center gap-3 uppercase hover:opacity-80 transition-opacity"
              >
                <div className="w-9 h-9 bg-black border border-accent/30 rounded-xl flex items-center justify-center pnl-shadow shrink-0">
                  <TrendingUp className="w-5 h-5 text-accent" />
                </div>
                <div className="flex flex-col leading-tight text-left">
                  <span>FX Journal</span>
                  <span className="text-[9px] text-accent tracking-[2px] font-black">Professional</span>
                </div>
              </motion.button>
            ) : (
              <motion.button
                key="logo-collapsed"
                initial={{ opacity: 0, scale: 0.5 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.5 }}
                onClick={() => onViewChange('Dashboard')}
                className="w-10 h-10 bg-black border border-accent/30 rounded-xl flex items-center justify-center pnl-shadow shrink-0 mx-auto"
              >
                <TrendingUp className="w-5 h-5 text-accent" />
              </motion.button>
            )}
          </AnimatePresence>

          <button 
            onClick={onToggleCollapse}
            className="hidden lg:flex p-2 hover:bg-white/5 rounded-lg text-text-muted transition-colors"
          >
            {isCollapsed ? <PanelLeftOpen className="w-5 h-5" /> : <PanelLeftClose className="w-5 h-5" />}
          </button>
          
          <button 
            onClick={() => onViewChange(activeView)}
            className="lg:hidden p-2 hover:bg-white/5 rounded-lg text-text-muted transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* User Profile */}
        <div className={cn(
          "flex items-center gap-3 mb-6 transition-all duration-300",
          isCollapsed ? "justify-center" : "px-4"
        )}>
           <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-accent/20 to-accent/5 border border-accent/20 flex items-center justify-center shrink-0">
              <span className="text-sm font-black text-accent">{user?.email?.[0].toUpperCase()}</span>
           </div>
           {!isCollapsed && (
             <div className="flex flex-col min-w-0">
                <span className="text-xs font-bold text-white truncate">{user?.email?.split('@')[0]}</span>
                <span className="text-[9px] font-medium text-text-muted uppercase tracking-widest truncate">{isAdmin ? 'Admin' : 'Trader'}</span>
             </div>
           )}
        </div>
      </div>

      <nav className="flex-1 px-4 pb-4 space-y-6 overflow-y-auto scrollbar-hide relative z-10 custom-scrollbar">
        <div>
          {!isCollapsed && <span className="px-4 text-[10px] font-bold text-text-muted/60 uppercase tracking-[2px] block mb-2">Main</span>}
          <div className="space-y-0.5">
            {menuItems.slice(0, 3).map((item) => (
              <SidebarItem 
                key={item.name} 
                item={item} 
                activeView={activeView} 
                onViewChange={onViewChange} 
                isActive={isActive(item)} 
              />
            ))}
          </div>
        </div>

        <div>
          {!isCollapsed && <span className="px-4 text-[10px] font-bold text-text-muted/60 uppercase tracking-[2px] block mb-2">Systems</span>}
          <div className="space-y-0.5">
            {menuItems.slice(3).map((item) => (
              <div key={item.name} className="space-y-0.5">
                <button
                  onClick={() => item.hasSub ? toggleMenu(item.name) : onViewChange(item.name)}
                  title={isCollapsed ? item.name : undefined}
                  className={cn(
                    "w-full flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all duration-200 group relative text-sm font-medium",
                    isActive(item) && !item.hasSub
                      ? "bg-accent/10 text-accent" 
                      : "text-text-muted hover:text-white hover:bg-white/5",
                    isCollapsed && "justify-center px-0"
                  )}
                >
                  <item.icon className={cn(
                    "w-5 h-5 transition-all shrink-0",
                    isActive(item) ? "text-accent" : "text-text-muted group-hover:text-white"
                  )} />
                  {!isCollapsed && <span className="flex-1 text-left whitespace-nowrap overflow-hidden">{item.name}</span>}
                  
                  {item.hasSub && !isCollapsed && (
                    <ChevronDown className={cn(
                      "w-4 h-4 transition-transform duration-300 opacity-50",
                      expandedMenus.includes(item.name) ? "rotate-0" : "-rotate-90"
                    )} />
                  )}
                  {item.isPro && !isCollapsed && (
                    <span className="text-[8px] font-black bg-ai-accent/20 text-ai-accent px-1.5 py-0.5 rounded-md uppercase tracking-tighter">AI</span>
                  )}
                </button>
                
                <AnimatePresence>
                  {item.hasSub && expandedMenus.includes(item.name) && item.subItems && !isCollapsed && (
                    <motion.div 
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="pl-10 space-y-1 overflow-hidden"
                    >
                      {item.subItems.map((sub: any) => (
                        <button
                          key={sub.name}
                          onClick={() => onViewChange(sub.name as any)}
                          className={cn(
                            "w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-all relative text-[13px] font-medium border-l border-white/5 ml-1",
                            activeView === sub.name 
                              ? "text-accent bg-accent/5 border-accent" 
                              : "text-text-muted hover:text-white hover:bg-white/5"
                          )}
                        >
                          <sub.icon className="w-3.5 h-3.5" />
                          <span className="flex-1 text-left">{sub.name}</span>
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))}
          </div>
        </div>
      </nav>

      <div className={cn(
        "p-4 mt-auto border-t border-border/40 bg-black/20 backdrop-blur-md relative z-10 space-y-1 transition-all duration-300",
        isCollapsed ? "items-center" : ""
      )}>
        <button
          onClick={() => onViewChange('Settings')}
          title={isCollapsed ? 'Control Panel' : undefined}
          className={cn(
            "w-full flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all group text-sm font-semibold",
            activeView === 'Settings' 
              ? "bg-accent/5 text-accent" 
              : "text-text-muted hover:text-white hover:bg-white/5",
            isCollapsed && "justify-center px-0"
          )}
        >
          <Settings className={cn(
            "w-[20px] h-[20px] transition-all shrink-0",
            activeView === 'Settings' ? "text-accent scale-110" : "text-text-muted group-hover:text-white group-hover:scale-110"
          )} />
          {!isCollapsed && <span className="flex-1 text-left whitespace-nowrap overflow-hidden transition-all duration-300">Control Panel</span>}
        </button>

        <button
          onClick={onOpenFeedback}
          title={isCollapsed ? 'Direct Intel' : undefined}
          className={cn(
            "w-full flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all group text-sm font-semibold text-text-muted hover:text-white hover:bg-white/5 border border-dashed border-white/5 hover:border-accent/40",
            isCollapsed && "justify-center px-0"
          )}
        >
          <MessageSquare className="w-[20px] h-[20px] transition-colors group-hover:text-accent shrink-0" />
          {!isCollapsed && <span className="flex-1 text-left whitespace-nowrap overflow-hidden transition-all duration-300">Direct Intel</span>}
        </button>

        {!isCollapsed ? (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-4 px-3 py-3 bg-white/[0.03] border border-border/40 rounded-xl space-y-3"
          >
             <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                   <div className="w-1.5 h-1.5 bg-accent rounded-full animate-pulse shadow-[0_0_8px_var(--accent)]" />
                   <span className="text-[8px] font-black text-text-muted uppercase tracking-widest">LIVE DATA</span>
                </div>
                <div className="flex items-center gap-2">
                   <Globe className="w-3 h-3 text-text-muted" />
                   <span className="text-[9px] font-black text-accent uppercase tabular-nums">
                      {timezone.split('/').pop()?.replace('_', ' ') || timezone}
                   </span>
                </div>
             </div>
             
             <div className="pt-2 border-t border-white/5 flex flex-col gap-2">
                <div className="flex items-center justify-between mb-1">
                   <div className="flex items-center gap-2">
                      <div className={cn(
                        "w-2.5 h-2.5 rounded-lg flex items-center justify-center transition-all duration-500",
                        localStorage.getItem('fx-mt-credentials') ? "bg-accent/20 shadow-[0_0_15px_rgba(var(--accent-rgb),0.3)]" : "bg-white/5"
                      )}>
                         <Globe className={cn("w-2.5 h-2.5", localStorage.getItem('fx-mt-credentials') ? "text-accent" : "text-white/20")} />
                      </div>
                      <span className="text-[9px] font-black text-text-muted/60 uppercase tracking-widest">MT5 Node</span>
                   </div>
                   <div className="flex items-center gap-1.5">
                      <span className={cn(
                        "text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded-md border transition-all duration-500",
                        localStorage.getItem('fx-mt-credentials') 
                          ? "bg-accent/10 border-accent/20 text-accent" 
                          : "bg-white/5 border-white/10 text-white/20"
                      )}>
                         {localStorage.getItem('fx-mt-credentials') ? 'SYNCED' : 'OFFLINE'}
                      </span>
                   </div>
                </div>

                {!localStorage.getItem('fx-mt-credentials') ? (
                  <button 
                    onClick={() => window.dispatchEvent(new CustomEvent('open-mt-sync'))}
                    className="w-full py-3.5 bg-accent text-black rounded-xl text-[9px] font-black uppercase tracking-[0.3em] shadow-xl shadow-accent/10 hover:scale-[1.02] active:scale-95 transition-all group overflow-hidden relative"
                  >
                    <div className="absolute inset-0 bg-white/20 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000 skew-x-12" />
                    CONNECT MT5
                  </button>
                ) : (
                  <button 
                    onClick={() => {
                        localStorage.removeItem('fx-mt-credentials');
                        window.location.reload();
                    }}
                    className="w-full py-2.5 bg-white/5 hover:bg-white/10 border border-white/5 rounded-xl text-[8px] font-black text-text-muted hover:text-white uppercase tracking-widest transition-all"
                  >
                    DISCONNECT NODE
                  </button>
                )}
             </div>
          </motion.div>
        ) : (
          <div className="mt-4 flex flex-col items-center gap-3">
             <div className="w-2 h-2 bg-accent rounded-full animate-pulse shadow-[0_0_8px_var(--accent)]" />
             <div className="p-1.5 bg-white/[0.03] rounded-lg border border-white/5">
                <Globe className="w-3.5 h-3.5 text-text-muted" />
             </div>
          </div>
        )}
      </div>
    </aside>
  );
}
