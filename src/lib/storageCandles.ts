import { supabase } from './supabase';

export const CANDLE_FILES = {
  'XAUUSD': {
    'M1': 'xausd_M1/XAUUSD_all.csv',
  }
} as const;

export function getCandleFileUrl(symbol: string, timeframe: string): string {
  const { data } = supabase.storage
    .from('Historical data')
    .getPublicUrl(`xausd_M1/XAUUSD_all.csv`);
  return data.publicUrl;
}
