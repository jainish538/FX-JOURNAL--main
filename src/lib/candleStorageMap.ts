// lib/candleStorageMap.ts

// IMPORTANT: XAGUSD folder is named "XAGUSD(Silver)" in storage
const SYMBOL_FOLDER_MAP: Record<string, string> = {
  'XAUUSD': 'FOREX/XAUUSD/M1',
  'EURUSD': 'FOREX/EURUSD/M1',
  'XAGUSD': 'FOREX/XAGUSD(Silver)/M1',
  'BTCUSD': 'CRYPTO/BTCUSD/M1',  // future
};

// EURUSD 2019 is split into monthly files — handle specially
const EURUSD_2019_MONTHS = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'];

function getFileNames(symbol: string, year: number): string[] {
  if (symbol === 'EURUSD' && year === 2019) {
    // Monthly files: EURUSD_2019_01..csv, EURUSD_2019_02.csv etc
    return EURUSD_2019_MONTHS.map(m => {
      // Note: Jan file has double dot "EURUSD_2019_01..csv" — exact name
      const suffix = m === '01' ? `${year}_${m}..csv` : `${year}_${m}.csv`;
      return `${symbol}_${suffix}`;
    });
  }
  return [`${symbol}_${year}_all.csv`];
}

function getStoragePath(symbol: string, fileName: string): string {
  const folder = SYMBOL_FOLDER_MAP[symbol];
  if (!folder) throw new Error(`Unknown symbol: ${symbol}`);
  return `${folder}/${fileName}`;
}

export function getFileUrls(symbol: string, startYear: number, endYear: number): string[] {
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || "https://zggohvtygtixzphtquug.supabase.co";
  const urls: string[] = [];

  for (let year = startYear; year <= endYear; year++) {
    const fileNames = getFileNames(symbol, year);
    for (const fileName of fileNames) {
      const path = getStoragePath(symbol, fileName);
      // URL encode the path (spaces and parentheses)
      const encoded = path
        .split('/')
        .map(p => encodeURIComponent(p))
        .join('/');
      urls.push(`${supabaseUrl}/storage/v1/object/public/Historical%20data/${encoded}`);
    }
  }

  return urls;
}
