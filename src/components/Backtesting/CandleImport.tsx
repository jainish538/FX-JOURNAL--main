import { useState, useCallback } from 'react';
import { 
  FileUp, Database, Download, Loader2, AlertCircle, 
  CheckCircle2, Info, X, Play, Zap
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { cn } from '../../lib/utils';
import Papa from 'papaparse';
import { FinageService } from '../../services/finageService';
import ChartView from './ChartView';
import { fromZonedTime } from 'date-fns-tz';

interface FileJob {
  id: string;
  file: File;
  symbol: string;
  timeframe: string;
  sourceTimezone: string;
  marketType: string;
  status: 'pending' | 'uploading' | 'success' | 'error';
  totalRows: number;
  insertedRows: number;
  duplicateRows: number;
  invalidRows: number;
  error?: string;
  progress?: string;
}

const TIMEFRAMES = ['M1', 'M5', 'M15', 'M30', 'H1', 'H4', 'D1'];
const MARKET_TYPES = ['forex', 'crypto', 'indices', 'commodities', 'stocks'];
const SOURCE_TIMEZONES = [
  'UTC',
  'Europe/Athens',
  'Europe/London',
  'America/New_York',
  'Asia/Kolkata',
  'Asia/Tokyo',
  'Australia/Sydney',
];

function normalizeCsvTime(raw: string): string {
  let timeStr = String(raw || '').trim();
  timeStr = timeStr.replace(/UTC([+-])/, '$1');
  const dateParts = timeStr.match(/^(\d{2})\.(\d{2})\.(\d{4})/);
  if (dateParts) {
    const [full, day, month, year] = dateParts;
    timeStr = timeStr.replace(full, `${year}-${month}-${day}`);
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(timeStr)) timeStr += ' 00:00:00';
  return timeStr;
}

function parseCsvTime(raw: string, sourceTimezone: string): Date | null {
  const timeStr = normalizeCsvTime(raw);
  if (!timeStr) return null;
  const hasExplicitZone = /(?:Z|[+-]\d{2}:?\d{2})$/.test(timeStr);
  const date = hasExplicitZone ? new Date(timeStr) : fromZonedTime(timeStr, sourceTimezone || 'UTC');
  return Number.isNaN(date.getTime()) ? null : date;
}

export default function CandleImport({ user }: { user: any }) {
  const [jobs, setJobs] = useState<FileJob[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [activeTab, setActiveTab] = useState<'csv' | 'api'>('csv');
  
  // API Sync State
  const [apiSymbol, setApiSymbol] = useState('EURUSD');
  const [apiTimeframe, setApiTimeframe] = useState('H1');
  const [apiMarketType, setApiMarketType] = useState('forex');
  const [apiStartDate, setApiStartDate] = useState(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]);
  const [apiEndDate, setApiEndDate] = useState(new Date().toISOString().split('T')[0]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncProgress, setSyncProgress] = useState('');
  const [previewCandles, setPreviewCandles] = useState<any[]>([]);
  const [previewFilename, setPreviewFilename] = useState<string>('');

  const downloadSample = () => {
    const csvContent = "time,open,high,low,close,volume\n" +
      "2016-01-03 00:00:00,1.0873,1.0873,1.08451,1.08516,5557.58\n" +
      "2016-01-04 00:00:00,1.08515,1.09463,1.07812,1.08237,193941.52";
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'protocol_candle_sample.csv';
    a.click();
  };

  const detectSymbol = (filename: string) => {
    const base = filename.replace(/\.[^/.]+$/, "");
    const parts = base.split(/[_ ]/);
    for (const part of parts) {
      const clean = part.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
      if (clean.length >= 3 && clean.length <= 8 && !['MINUTE', 'HOUR', 'DAY', 'DAILY', 'MIN', 'CSV'].includes(clean)) {
         // rough guess
         return clean;
      }
    }
    return 'EURUSD';
  };

  const detectTimeframe = (filename: string) => {
    const lower = filename.toLowerCase();
    if (lower.includes('m15') || lower.includes('15min') || lower.includes('15minute')) return 'M15';
    if (lower.includes('m30') || lower.includes('30min') || lower.includes('30minute')) return 'M30';
    if (lower.includes('m5') || lower.includes('5min') || lower.includes('5minute')) return 'M5';
    if (lower.includes('m1') || lower.includes('1min') || lower.includes('minute') || lower.includes('min')) return 'M1';
    if (lower.includes('h4') || lower.includes('4hour')) return 'H4';
    if (lower.includes('h1') || lower.includes('1hour') || lower.includes('hour')) return 'H1';
    if (lower.includes('d1') || lower.includes('daily') || lower.includes('day')) return 'D1';
    return 'D1';
  };

  const parsePreviewData = (file: File) => {
    setPreviewCandles([]);
    setPreviewFilename(file.name);

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      preview: 800,
      complete: (results) => {
        const header = results.meta.fields || [];
        const timeKey = header.find(h => /time|date|datetime|timestamp|utc/i.test(h)) || header[0];
        const openKey = header.find(h => /open/i.test(h)) || header[1];
        const highKey = header.find(h => /high/i.test(h)) || header[2];
        const lowKey = header.find(h => /low/i.test(h)) || header[3];
        const closeKey = header.find(h => /close/i.test(h)) || header[4];

        const preview = (results.data as any[])
          .slice(0, 500)
          .map(row => ({
            time: row[timeKey],
            open: parseFloat(row[openKey]),
            high: parseFloat(row[highKey]),
            low: parseFloat(row[lowKey]),
            close: parseFloat(row[closeKey]),
          }))
          .filter(c => c.time && !Number.isNaN(c.open) && !Number.isNaN(c.high) && !Number.isNaN(c.low) && !Number.isNaN(c.close));

        setPreviewCandles(preview);
      },
      error: (error) => {
        console.error('CSV preview failed', error);
        setPreviewCandles([]);
      }
    });
  };

  const handleFilesAdded = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    if (files.length === 0) return;

    const newJobs: FileJob[] = files.map(file => {
      const symbol = detectSymbol(file.name);
      const timeframe = detectTimeframe(file.name);
      return {
        id: Math.random().toString(36).substring(7),
        file,
        symbol,
        timeframe,
        sourceTimezone: 'UTC',
        marketType: 'forex',
        status: 'pending',
        totalRows: 0,
        insertedRows: 0,
        duplicateRows: 0,
        invalidRows: 0
      };
    });

    setJobs(prev => [...prev, ...newJobs]);
    parsePreviewData(files[0]);
    event.target.value = '';
  };

  const removeJob = (id: string) => {
    setJobs(prev => prev.filter(j => j.id !== id));
  };

  const updateJob = (id: string, updates: Partial<FileJob>) => {
    setJobs(prev => prev.map(j => j.id === id ? { ...j, ...updates } : j));
  };

  const processJob = async (job: FileJob) => {
    updateJob(job.id, { status: 'uploading', progress: 'Reading file...' });

    return new Promise<void>((resolve) => {
      Papa.parse(job.file, {
        header: true,
        skipEmptyLines: true,
        complete: async (results) => {
          try {
            const data = results.data as any[];
            if (data.length === 0) throw new Error('CSV is empty');

            const header = results.meta.fields || [];
            const timeHeaders = ['time', 'date', 'datetime', 'timestamp', 'utc', 'asia/kolkata'];
            let timeKey = header.find(h => timeHeaders.some(th => h.toLowerCase().includes(th)));
            if (!timeKey) timeKey = header[0];

            let openKey = header.find(h => h.toLowerCase().includes('open'));
            let highKey = header.find(h => h.toLowerCase().includes('high'));
            let lowKey = header.find(h => h.toLowerCase().includes('low'));
            let closeKey = header.find(h => h.toLowerCase().includes('close'));
            let volKey = header.find(h => h.toLowerCase().includes('vol'));

            // Fallback to indices if headers not found explicitly but exist as positions
            if (!openKey && header.length >= 5) {
               openKey = header[1]; highKey = header[2]; lowKey = header[3]; closeKey = header[4]; 
               if (header.length > 5) volKey = header[5];
            }

            const candles: any[] = [];
            let invalidCount = 0;

            for (const row of data) {
               try {
                  const timeStr = row[timeKey as string];
                  if (!timeStr) { invalidCount++; continue; }

                  const date = parseCsvTime(timeStr, job.sourceTimezone);
                  if (!date) { invalidCount++; continue; }

                  const open = parseFloat(row[openKey as string]);
                  const high = parseFloat(row[highKey as string]);
                  const low = parseFloat(row[lowKey as string]);
                  const close = parseFloat(row[closeKey as string]);
                  const volume = volKey ? parseFloat(row[volKey]) : 0;

                  if ([open, high, low, close].some(isNaN)) { invalidCount++; continue; }

                  candles.push({
                     user_id: user.id,
                     symbol: job.symbol.toUpperCase(),
                     timeframe: job.timeframe,
                     market_type: job.marketType,
                     time: date.toISOString(),
                     open,
                     high,
                     low,
                     close,
                     volume: isNaN(volume) ? 0 : volume,
                     source: `csv_import:${job.sourceTimezone}`
                  });
               } catch (e) {
                  invalidCount++;
               }
            }

            if (candles.length === 0) throw new Error('No valid candle rows found.');

            let insertedCount = 0;
            const chunkSize = 1000;
            
            for (let i = 0; i < candles.length; i += chunkSize) {
              const chunk = candles.slice(i, i + chunkSize);
              updateJob(job.id, { progress: `Inserting ${i + chunk.length} / ${candles.length}...` });
              
              const { error } = await supabase
                .from('candles')
                .upsert(chunk, { onConflict: 'user_id,symbol,timeframe,time' });
                
              if (error) {
                 console.error(error);
                 throw new Error('Supabase insert failed.');
              }
              insertedCount += chunk.length;
            }

            // To get actual duplicates we could do a count before/after or just assume diff
            // upsert doesn't tell us how many were inserted vs updated unfortunately.
            // For UI purposes, we just report success.
            updateJob(job.id, { 
               status: 'success', 
               totalRows: data.length,
               insertedRows: insertedCount,
               invalidRows: invalidCount,
               progress: 'Complete'
            });

            resolve();
          } catch (err: any) {
             updateJob(job.id, { status: 'error', error: err.message });
             resolve();
          }
        },
        error: (err) => {
           updateJob(job.id, { status: 'error', error: err.message });
           resolve();
        }
      });
    });
  };

  const handleProcessAll = async () => {
     setIsProcessing(true);
     for (const job of jobs) {
        if (job.status === 'pending') {
           await processJob(job);
        }
     }
     setIsProcessing(false);
  };

  const handleApiSync = async () => {
    if (!apiSymbol || !apiStartDate || !apiEndDate) return;
    
    setIsSyncing(true);
    setSyncProgress('Initializing...');
    
    try {
      const from = new Date(apiStartDate).getTime();
      const to = new Date(apiEndDate).getTime();
      
      setSyncProgress(`Fetching ${apiSymbol} ${apiTimeframe} from Finage...`);
      const candles = await FinageService.fetchHistory(
        apiMarketType,
        apiSymbol.toUpperCase(),
        apiTimeframe,
        from,
        to
      );
      
      if (candles.length === 0) {
        throw new Error('No data returned from Finage for this range/symbol.');
      }
      
      setSyncProgress(`Processing ${candles.length} candles...`);
      
      const dbCandles = candles.map(c => ({
        user_id: user.id,
        symbol: apiSymbol.toUpperCase(),
        timeframe: apiTimeframe,
        market_type: apiMarketType,
        time: new Date(c.t).toISOString(),
        open: c.o,
        high: c.h,
        low: c.l,
        close: c.c,
        volume: c.v,
        source: 'finage_api'
      }));
      
      const chunkSize = 1000;
      for (let i = 0; i < dbCandles.length; i += chunkSize) {
        const chunk = dbCandles.slice(i, i + chunkSize);
        setSyncProgress(`Inserting ${i + chunk.length} / ${dbCandles.length}...`);
        
        const { error } = await supabase
          .from('candles')
          .upsert(chunk, { onConflict: 'user_id,symbol,timeframe,time' });
          
        if (error) throw error;
      }
      
      setSyncProgress(`Successfully synced ${candles.length} candles.`);
      setTimeout(() => setSyncProgress(''), 3000);
    } catch (err: any) {
      console.error(err);
      setSyncProgress(`Error: ${err.message}`);
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <div className="p-10 space-y-12">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-10">
         <div className="space-y-4 max-w-2xl">
            <div className="flex items-center gap-3">
               <div className="w-10 h-10 rounded-xl bg-accent/10 flex items-center justify-center border border-accent/20">
                  <Database className="w-5 h-5 text-accent" />
               </div>
               <h3 className="text-2xl font-black text-white uppercase tracking-tight">Signal Ingestion Node</h3>
            </div>
            <p className="text-text-muted text-xs font-medium uppercase tracking-[2px] leading-relaxed">
               Convert raw historical data into protocol-ready signal clusters. Supporting multi-file imports for rapid setup.
            </p>
         </div>

         <div className="flex gap-4">
            <button 
              onClick={downloadSample}
              className="px-6 py-2 bg-white/5 hover:bg-white/10 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all flex items-center gap-2 text-white"
            >
               <Download className="w-3 h-3" />
               SAMPLE.CSV
            </button>
            <button 
              onClick={handleProcessAll}
              disabled={isProcessing || jobs.filter(j => j.status === 'pending').length === 0}
              className="px-6 py-2 bg-accent hover:bg-accent/90 disabled:opacity-50 text-black rounded-xl text-[9px] font-black uppercase tracking-widest transition-all flex items-center gap-2"
            >
               {isProcessing ? <Loader2 className="w-3 h-3 animate-spin" /> : <Play className="w-3 h-3" />}
               IMPORT PENDING ({jobs.filter(j => j.status === 'pending').length})
            </button>
         </div>
      </div>

      <div className="flex border-b border-white/5 mb-8">
        <button 
          onClick={() => setActiveTab('csv')}
          className={cn(
            "px-8 py-4 text-[10px] font-black uppercase tracking-[3px] transition-all relative",
            activeTab === 'csv' ? "text-accent" : "text-text-muted hover:text-white"
          )}
        >
          CSV Ingestion
          {activeTab === 'csv' && <div className="absolute bottom-0 left-0 w-full h-0.5 bg-accent shadow-[0_0_10px_rgba(240,185,11,0.5)]" />}
        </button>
        <button 
          onClick={() => setActiveTab('api')}
          className={cn(
            "px-8 py-4 text-[10px] font-black uppercase tracking-[3px] transition-all relative",
            activeTab === 'api' ? "text-accent" : "text-text-muted hover:text-white"
          )}
        >
          API Synchronization
          {activeTab === 'api' && <div className="absolute bottom-0 left-0 w-full h-0.5 bg-accent shadow-[0_0_10px_rgba(240,185,11,0.5)]" />}
        </button>
      </div>

      {activeTab === 'csv' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
         {/* Upload Zone */}
         <div className="lg:col-span-1 relative group h-96">
            <input 
              type="file" 
              accept=".csv"
              multiple
              onChange={handleFilesAdded}
              disabled={isProcessing}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
            />
            <div className={cn(
              "h-full border-2 border-dashed rounded-[3rem] flex flex-col items-center justify-center gap-8 transition-all duration-700",
              isProcessing ? "border-accent/40 bg-accent/5 animate-pulse" : "border-white/5 bg-white/[0.02] group-hover:border-accent/40 group-hover:bg-accent/5"
            )}>
               <div className="w-24 h-24 rounded-[2.5rem] bg-black border border-white/5 flex items-center justify-center pnl-shadow group-hover:scale-110 transition-transform">
                  <FileUp className="w-10 h-10 text-white/20 group-hover:text-accent transition-colors" />
               </div>
               <div className="text-center space-y-3">
                  <span className="text-xs font-black text-white uppercase tracking-[5px]">
                     SELECT CSV FILES
                  </span>
                  <p className="text-[9px] font-bold text-text-muted uppercase tracking-[2px] opacity-50 px-10 leading-relaxed max-w-sm">
                     DRAG AND DROP OR CLICK TO BROWSE. MULTIPLE FILES SUPPORTED.
                  </p>
               </div>
            </div>
         </div>

         {/* File List */}
         <div className="lg:col-span-2 space-y-4 max-h-[600px] overflow-y-auto pr-4 custom-scrollbar">
            {jobs.length === 0 ? (
               <div className="h-96 bg-black/20 border border-white/5 rounded-[3rem] p-10 flex flex-col justify-center items-center text-center">
                  <div className="w-16 h-16 rounded-2xl bg-white/5 flex items-center justify-center mb-6">
                     <Info className="w-8 h-8 text-white/20" />
                  </div>
                  <h4 className="text-sm font-black text-white uppercase tracking-wider mb-2">No Files Queued</h4>
                  <p className="text-[10px] font-bold text-text-muted uppercase tracking-widest">
                     Add CSV files to begin the ingestion process.
                  </p>
               </div>
            ) : (
               jobs.map((job) => (
                  <div key={job.id} className="bg-black/40 border border-white/10 rounded-3xl p-6 relative group overflow-hidden">
                     {job.status === 'uploading' && (
                        <div className="absolute inset-0 bg-accent/5 animate-pulse pointer-events-none" />
                     )}
                     
                     <div className="flex items-start justify-between mb-6 relative z-10">
                        <div className="flex items-center gap-4">
                           <div className={cn(
                              "w-10 h-10 rounded-xl flex items-center justify-center",
                              job.status === 'success' ? 'bg-accent/20 text-accent' :
                              job.status === 'error' ? 'bg-red-500/20 text-red-500' :
                              'bg-white/5 text-white'
                           )}>
                              {job.status === 'success' ? <CheckCircle2 className="w-5 h-5" /> :
                               job.status === 'error' ? <AlertCircle className="w-5 h-5" /> :
                               job.status === 'uploading' ? <Loader2 className="w-5 h-5 animate-spin" /> :
                               <FileUp className="w-5 h-5" />}
                           </div>
                           <div>
                              <h4 className="text-sm font-black text-white truncate max-w-[200px] sm:max-w-xs">{job.file.name}</h4>
                              <p className="text-[10px] font-bold text-text-muted uppercase tracking-widest mt-1">
                                 {(job.file.size / 1024 / 1024).toFixed(2)} MB • {job.status}
                                 {job.progress && <span className="text-accent ml-2">{job.progress}</span>}
                              </p>
                           </div>
                        </div>
                        {job.status === 'pending' && (
                           <button onClick={() => removeJob(job.id)} className="p-2 bg-red-500/10 text-red-500 rounded-lg hover:bg-red-500 hover:text-white transition-all">
                              <X className="w-4 h-4" />
                           </button>
                        )}
                     </div>

                     {job.status === 'pending' && (
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 relative z-10">
                           <div className="space-y-2">
                              <label className="text-[9px] font-black text-text-muted uppercase tracking-widest ml-1">Symbol</label>
                              <input 
                                 type="text" 
                                 value={job.symbol}
                                 onChange={(e) => updateJob(job.id, { symbol: e.target.value.toUpperCase() })}
                                 className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-xs font-black text-white outline-none focus:border-accent/40 uppercase"
                              />
                           </div>
                           <div className="space-y-2">
                              <label className="text-[9px] font-black text-text-muted uppercase tracking-widest ml-1">Timeframe</label>
                              <select 
                                 value={job.timeframe}
                                 onChange={(e) => updateJob(job.id, { timeframe: e.target.value })}
                                 className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-xs font-black text-white outline-none focus:border-accent/40"
                              >
                                 {TIMEFRAMES.map(tf => <option key={tf} value={tf}>{tf}</option>)}
                              </select>
                           </div>
                           <div className="space-y-2">
                              <label className="text-[9px] font-black text-text-muted uppercase tracking-widest ml-1">Market</label>
                              <select 
                                 value={job.marketType}
                                 onChange={(e) => updateJob(job.id, { marketType: e.target.value })}
                                 className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-xs font-black text-white outline-none focus:border-accent/40 uppercase"
                              >
                                 {MARKET_TYPES.map(mt => <option key={mt} value={mt}>{mt}</option>)}
                              </select>
                           </div>
                           <div className="space-y-2">
                              <label className="text-[9px] font-black text-text-muted uppercase tracking-widest ml-1">Source TZ</label>
                              <select
                                 value={job.sourceTimezone}
                                 onChange={(e) => updateJob(job.id, { sourceTimezone: e.target.value })}
                                 className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-xs font-black text-white outline-none focus:border-accent/40"
                              >
                                 {SOURCE_TIMEZONES.map(tz => <option key={tz} value={tz}>{tz}</option>)}
                              </select>
                           </div>
                        </div>
                     )}

                     {job.status === 'success' && (
                        <div className="grid grid-cols-3 gap-4 mt-4 border-t border-white/5 pt-4">
                           <div className="text-center">
                              <span className="text-[9px] font-black text-text-muted uppercase tracking-widest block">ROWS</span>
                              <span className="text-lg font-black text-white">{job.totalRows}</span>
                           </div>
                           <div className="text-center">
                              <span className="text-[9px] font-black text-text-muted uppercase tracking-widest block">INSERTED</span>
                              <span className="text-lg font-black text-accent">{job.insertedRows}</span>
                           </div>
                           <div className="text-center">
                              <span className="text-[9px] font-black text-text-muted uppercase tracking-widest block">INVALID</span>
                              <span className="text-lg font-black text-red-500">{job.invalidRows}</span>
                           </div>
                        </div>
                     )}

                     {job.status === 'error' && (
                        <div className="mt-4 p-4 bg-red-500/10 border border-red-500/20 rounded-xl">
                           <p className="text-[10px] font-black text-red-500 uppercase tracking-widest">
                              {job.error}
                           </p>
                        </div>
                     )}
                  </div>
               ))
            )}
          </div>
          {previewCandles.length > 0 && (
            <div className="lg:col-span-2 mt-8">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h4 className="text-sm font-black text-white uppercase tracking-wider">Preview candles from {previewFilename}</h4>
                  <p className="text-[10px] font-bold text-text-muted uppercase tracking-widest mt-1">Showing up to 500 rows for verification before upload.</p>
                </div>
                <div className="text-[10px] font-black uppercase tracking-[3px] text-accent">{previewCandles.length} rows loaded</div>
              </div>
              <div className="rounded-[2rem] border border-white/10 bg-[#030303] overflow-hidden h-[420px]">
                <ChartView data={previewCandles} height={420} />
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="max-w-4xl mx-auto w-full">
          <div className="bg-black/40 border border-white/10 rounded-[3rem] p-12 space-y-10">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              <div className="space-y-3">
                <label className="text-[10px] font-black text-text-muted uppercase tracking-[3px] ml-1">Asset Pair</label>
                <input 
                  type="text" 
                  value={apiSymbol}
                  onChange={(e) => setApiSymbol(e.target.value.toUpperCase())}
                  placeholder="e.g. EURUSD"
                  className="w-full bg-white/5 border border-white/10 rounded-2xl p-5 text-sm font-black text-white outline-none focus:border-accent/40 uppercase transition-all"
                />
              </div>
              <div className="space-y-3">
                <label className="text-[10px] font-black text-text-muted uppercase tracking-[3px] ml-1">Timeframe</label>
                <select 
                  value={apiTimeframe}
                  onChange={(e) => setApiTimeframe(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-2xl p-5 text-sm font-black text-white outline-none focus:border-accent/40 transition-all"
                >
                  {TIMEFRAMES.map(tf => <option key={tf} value={tf}>{tf}</option>)}
                </select>
              </div>
              <div className="space-y-3">
                <label className="text-[10px] font-black text-text-muted uppercase tracking-[3px] ml-1">Market Segment</label>
                <select 
                  value={apiMarketType}
                  onChange={(e) => setApiMarketType(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-2xl p-5 text-sm font-black text-white outline-none focus:border-accent/40 uppercase transition-all"
                >
                  {MARKET_TYPES.map(mt => <option key={mt} value={mt}>{mt}</option>)}
                </select>
              </div>
              <div className="space-y-3">
                <label className="text-[10px] font-black text-text-muted uppercase tracking-[3px] ml-1">Historical Origin</label>
                <input 
                  type="date" 
                  value={apiStartDate}
                  onChange={(e) => setApiStartDate(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-2xl p-5 text-sm font-black text-white outline-none focus:border-accent/40 transition-all color-scheme-dark"
                />
              </div>
              <div className="space-y-3">
                <label className="text-[10px] font-black text-text-muted uppercase tracking-[3px] ml-1">Temporal Horizon</label>
                <input 
                  type="date" 
                  value={apiEndDate}
                  onChange={(e) => setApiEndDate(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-2xl p-5 text-sm font-black text-white outline-none focus:border-accent/40 transition-all color-scheme-dark"
                />
              </div>
              <div className="flex items-end">
                <button 
                  onClick={handleApiSync}
                  disabled={isSyncing}
                  className="w-full h-[62px] bg-accent hover:bg-accent/90 disabled:opacity-50 text-black rounded-2xl text-[11px] font-black uppercase tracking-[4px] transition-all flex items-center justify-center gap-3"
                >
                  {isSyncing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4 fill-current" />}
                  {isSyncing ? 'Synchronizing...' : 'Sync via Finage'}
                </button>
              </div>
            </div>

            {syncProgress && (
              <div className={cn(
                "p-6 rounded-2xl flex items-center gap-4 border",
                syncProgress.startsWith('Error') ? "bg-red-500/10 border-red-500/20 text-red-500" : 
                syncProgress.includes('Successfully') ? "bg-accent/10 border-accent/20 text-accent" :
                "bg-white/5 border-white/10 text-white/70"
              )}>
                {syncProgress.startsWith('Error') ? <AlertCircle className="w-5 h-5" /> : 
                 syncProgress.includes('Successfully') ? <CheckCircle2 className="w-5 h-5" /> :
                 <Loader2 className="w-5 h-5 animate-spin" />}
                <p className="text-[10px] font-black uppercase tracking-widest">{syncProgress}</p>
              </div>
            )}

            <div className="p-8 bg-white/[0.02] border border-white/5 rounded-3xl">
              <div className="flex gap-4 items-start">
                <div className="w-10 h-10 rounded-xl bg-accent/10 flex items-center justify-center shrink-0">
                  <Info className="w-5 h-5 text-accent" />
                </div>
                <div className="space-y-2">
                  <h5 className="text-xs font-black text-white uppercase tracking-wider">Protocol Synchronization</h5>
                  <p className="text-[10px] text-text-muted font-medium uppercase tracking-wider leading-relaxed opacity-60">
                    Direct integration with Finage API allows for high-precision historical data retrieval. 
                    Ensure your API key is correctly configured in the system environment.
                    Free tier limits may apply to consecutive requests.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
