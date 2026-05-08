import { useState, useEffect } from 'react';
import { signInWithGoogle, signUpEmail, loginEmail } from '../lib/supabase';
import { LogIn, TrendingUp, Loader2, Mail, Lock, UserPlus, Fingerprint } from 'lucide-react';
import { format } from 'date-fns';

interface LoginProps {
  onLoginSuccess: (user: any) => void;
}

type AuthMode = 'login' | 'signup';

export default function Login({ onLoginSuccess }: LoginProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');

  const handleGoogleLogin = async () => {
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      await signInWithGoogle();
      // Supabase OAuth redirects away. App.tsx will handle the return.
      // We keep loading true to show the transition state if the redirect takes a moment.
    } catch (err: any) {
      handleAuthError(err);
      setLoading(false);
    }
  };

  // Auto-check for session if we have hash params (OAuth return)
  // This helps when App.tsx initialization is slightly delayed
  useEffect(() => {
    if (window.location.hash.includes('access_token')) {
      setLoading(true);
    }
  }, []);

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    
    if (!email || !password || (mode === 'signup' && !displayName)) {
      setError("Please fill in all required fields");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      if (mode === 'signup') {
        const user = await signUpEmail(email, password, displayName);
        if (user) {
          onLoginSuccess(user);
        } else {
          setError("Check your email for confirmation!");
        }
      } else {
        const user = await loginEmail(email, password);
        onLoginSuccess(user);
      }
    } catch (err: any) {
      handleAuthError(err);
    } finally {
      setLoading(false);
    }
  };

  const handleAuthError = (err: any) => {
    console.error("Auth failed", err);
    let message = err.message || "Authentication failed.";
    
    if (message.includes('already registered') || message.includes('Email already exists')) {
      message = "This email is already registered. Try logging in or using the other sign-in method.";
    } else if (message.includes('different provider')) {
      message = "An account with this email exists via a different provider. Please use your original login method.";
    } else if (message.includes('Invalid login credentials')) {
      message = "Invalid email or password. Verify credentials and try again.";
    }
    
    setError(message);
  };

  return (
    <div className="min-h-screen bg-bg flex items-center justify-center p-4">
      <div className="max-w-md w-full space-y-8 text-center animate-in fade-in zoom-in duration-500">
        <div className="space-y-4">
          <div className="w-16 h-16 bg-black border-2 border-accent/30 rounded-2xl flex items-center justify-center mx-auto pnl-shadow rotate-3 transition-transform hover:rotate-0">
            <TrendingUp className="w-8 h-8 text-accent stroke-[2.5px]" />
          </div>
          <h1 className="text-[28px] font-black text-white tracking-[2px] uppercase">
            FX JOURNAL
          </h1>
          <p className="text-text-muted text-[10px] font-black leading-relaxed max-w-xs mx-auto uppercase tracking-widest opacity-60">
            Institutional Quantitative Analytics Foundation
          </p>
        </div>

        <div className="bg-card border border-border p-8 rounded-2xl shadow-2xl space-y-6 relative overflow-hidden">
          {/* Subtle Accent Gradient */}
          <div className="absolute top-0 right-0 w-32 h-32 bg-accent/5 rounded-full blur-3xl -mr-16 -mt-16 pointer-events-none" />

          {/* Mode Switcher */}
          <div className="flex p-1 bg-white/5 rounded-xl border border-white/5">
             <button 
              onClick={() => { setMode('login'); setError(null); }}
              className={`flex-1 py-3 text-[10px] font-black uppercase tracking-widest rounded-lg transition-all ${mode === 'login' ? 'bg-accent text-black shadow-lg shadow-accent/20' : 'text-text-muted hover:text-text'}`}
             >
                Login
             </button>
             <button 
              onClick={() => { setMode('signup'); setError(null); }}
              className={`flex-1 py-3 text-[10px] font-black uppercase tracking-widest rounded-lg transition-all ${mode === 'signup' ? 'bg-accent text-black shadow-lg shadow-accent/20' : 'text-text-muted hover:text-text'}`}
             >
                Signup
             </button>
          </div>

          <form onSubmit={handleEmailAuth} className="space-y-5 text-left">
            {mode === 'signup' && (
              <div className="space-y-2 animate-in slide-in-from-top-2 duration-300">
                <label className="text-[10px] font-black uppercase tracking-[1.5px] text-text-muted ml-1">Full Name</label>
                <div className="relative group">
                  <Fingerprint className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted group-focus-within:text-accent transition-colors" />
                  <input 
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="John Doe"
                    required
                    className="w-full bg-black/20 border border-border rounded-xl py-3.5 pl-10 pr-4 text-sm focus:outline-none focus:border-accent/50 placeholder:text-text-muted transition-all"
                  />
                </div>
              </div>
            )}

            <div className="space-y-2">
              <label className="text-[10px] font-black uppercase tracking-[1.5px] text-text-muted ml-1">Email Address</label>
              <div className="relative group">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted group-focus-within:text-accent transition-colors" />
                <input 
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="trader@quant.com"
                  required
                  className="w-full bg-black/20 border border-border rounded-xl py-3.5 pl-10 pr-4 text-sm focus:outline-none focus:border-accent/50 placeholder:text-text-muted transition-all"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-black uppercase tracking-[1.5px] text-text-muted ml-1">Password</label>
              <div className="relative group">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted group-focus-within:text-accent transition-colors" />
                <input 
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full bg-black/20 border border-border rounded-xl py-3.5 pl-10 pr-4 text-sm focus:outline-none focus:border-accent/50 placeholder:text-text-muted transition-all"
                />
              </div>
            </div>

            <button 
              type="submit"
              disabled={loading}
              className="w-full bg-accent text-black py-4 rounded-xl font-black text-xs uppercase tracking-[2px] flex items-center justify-center gap-3 hover:opacity-90 transition-all active:scale-95 shadow-xl shadow-accent/10 disabled:opacity-50 mt-2"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                mode === 'signup' ? <UserPlus className="w-4 h-4" /> : <LogIn className="w-4 h-4" />
              )}
              {loading ? 'Processing Terminal...' : (mode === 'signup' ? 'Create Secure Account' : 'Initialize Session')}
            </button>
          </form>

          <div className="relative flex items-center py-2">
            <div className="flex-grow border-t border-white/5"></div>
            <span className="flex-shrink mx-4 text-[9px] font-black text-text-muted uppercase tracking-[2px]">OAuth Gateway</span>
            <div className="flex-grow border-t border-white/5"></div>
          </div>

          <button 
            type="button"
            onClick={handleGoogleLogin}
            disabled={loading}
            className="w-full bg-white text-black py-3.5 rounded-xl font-bold text-[11px] uppercase tracking-widest flex items-center justify-center gap-3 hover:bg-slate-100 transition-all active:scale-95 border border-transparent shadow-md"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
            </svg>
            Sign in with Google
          </button>

          {error && (
            <div className="bg-accent-alt/10 border border-accent-alt/20 p-3 rounded-xl animate-shake duration-300">
               <p className="text-[10px] text-accent-alt font-black uppercase tracking-widest text-center">
                {error}
              </p>
            </div>
          )}

          {loading && (
            <button 
              type="button" 
              onClick={() => window.location.reload()}
              className="text-[9px] font-black text-accent/40 hover:text-accent uppercase tracking-widest transition-all"
            >
              Sync Terminals
            </button>
          )}
        </div>

        <p className="text-[10px] text-text-muted uppercase font-black tracking-widest opacity-30">
          Encrypted Connection • Supabase SSL
        </p>
      </div>
    </div>
  );
}
