import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn("Supabase credentials missing. Please check your .env file or environment variables.");
}

export const supabase = createClient(supabaseUrl || '', supabaseAnonKey || '');

// Authentication helpers
export const signInWithGoogle = async () => {
  const loginUrl = window.location.href.split('#')[0].split('?')[0]; // Clean URL for callback
  
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: loginUrl,
      skipBrowserRedirect: true,
    }
  });
  
  if (error) throw error;

  if (data?.url) {
    // Open the auth URL in a popup window to bypass iframe 403/SAMEORIGIN errors
    const width = 600;
    const height = 750;
    const left = window.screenX + (window.outerWidth - width) / 2;
    const top = window.screenY + (window.outerHeight - height) / 2;
    
    const popup = window.open(
      data.url,
      'supabase-auth-popup',
      `width=${width},height=${height},left=${left},top=${top},status=no,menubar=no,toolbar=no`
    );

    if (!popup) {
      alert("Popup blocked! AI Studio environment requires popups for Google Sign-in to function inside frames. Please allow popups for this site.");
    }
  }

  return data;
};

export const signUpEmail = async (email: string, pass: string, displayName: string) => {
  const { data, error } = await supabase.auth.signUp({
    email,
    password: pass,
    options: {
      data: {
        display_name: displayName,
      }
    }
  });
  if (error) throw error;
  return data.user;
};

export const loginEmail = async (email: string, pass: string) => {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password: pass,
  });
  if (error) throw error;
  return data.user;
};

export const logout = async () => {
  try {
    await supabase.auth.signOut();
  } catch (error) {
    console.error("Supabase signOut error:", error);
  } finally {
    // Force clear any stale auth data from localStorage to prevent "Refresh Token Not Found" loops
    const keys = Object.keys(localStorage);
    keys.forEach(key => {
      if (key.startsWith('sb-') || key.includes('supabase.auth.token')) {
        localStorage.removeItem(key);
      }
    });
    // Optional: Refresh the page to ensure all clean-up is handled by initialization
    window.location.reload();
  }
};

// Storage helpers
export const uploadScreenshot = async (userId: string, file: File) => {
  const fileExt = file.name.split('.').pop();
  const fileName = `${Math.random().toString(36).substring(2)}_${Date.now()}.${fileExt}`;
  
  // Organization: trades/USER_ID/FILENAME
  const filePath = `trades/${userId}/${fileName}`;

  const { data, error } = await supabase.storage
    .from('trade-screenshots')
    .upload(filePath, file);

  if (error) throw error;

  const { data: { publicUrl } } = supabase.storage
    .from('trade-screenshots')
    .getPublicUrl(filePath);

  return publicUrl;
};

// --- Backup & Recovery (Disabled as trades_backup table is removed) ---
export const getDeletedTrades = async (_userId: string) => {
  return [];
};

export const restoreTrade = async (_tradeId: string) => {
  throw new Error("Backup/Restore functionality is currently disabled");
};

export const permanentlyDeleteBackup = async (_tradeId: string, _userId: string) => {
  // No-op
};

