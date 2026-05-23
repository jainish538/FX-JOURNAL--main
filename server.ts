import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import axios from 'axios';
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import crypto from 'crypto';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Supabase client for backend (Service Role)
const supabaseAdmin = createClient(
  process.env.VITE_SUPABASE_URL || '',
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || ''
);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '10mb' }));

  // API routes
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // --- MetaTrader Bridge API ---
  const bridgeRouter = express.Router();

  // Middleware to authenticate EA requests
  bridgeRouter.use(async (req, res, next) => {
    const apiToken = req.headers['x-api-token'] as string;
    if (!apiToken) {
      return res.status(401).json({ error: 'Unauthorized', message: 'Missing x-api-token header' });
    }

    // Hash the incoming token to match stored hash
    const tokenHash = crypto.createHash('sha256').update(apiToken).digest('hex');

    const { data: account, error } = await supabaseAdmin
      .from('broker_accounts')
      .select('id, user_id, status')
      .eq('api_token_hash', tokenHash)
      .single();

    if (error || !account) {
      return res.status(401).json({ error: 'Unauthorized', message: 'Invalid API token' });
    }

    if (account.status !== 'active') {
      return res.status(403).json({ error: 'node_inactive', message: 'Bridge node is suspended' });
    }

    // Attach account info to request
    (req as any).bridgeContext = {
      userId: account.user_id,
      accountId: account.id
    };

    next();
  });

  // 1. Account Snapshot Update (Balance, Equity)
  bridgeRouter.post('/snapshot', async (req, res) => {
    const { userId, accountId } = (req as any).bridgeContext;
    const { balance, equity, margin, free_margin } = req.body;

    const { error } = await supabaseAdmin
      .from('broker_accounts')
      .update({ 
        balance, 
        equity, 
        updated_at: new Date().toISOString() 
      })
      .eq('id', accountId);

    if (error) return res.status(500).json({ error: error.message });
    res.json({ success: true });
  });

  // 2. Synchronize Trades (Open/Closed)
  bridgeRouter.post('/sync-trades', async (req, res) => {
    const { userId, accountId } = (req as any).bridgeContext;
    const { trades } = req.body; // Array of trade objects

    if (!Array.isArray(trades)) return res.status(400).json({ error: 'Invalid trades payload' });

    // Map EA fields to database fields
    const formattedTrades = trades.map((t: any) => ({
      user_id: userId,
      broker_account_id: accountId,
      ticket: t.ticket,
      symbol: t.symbol,
      side: t.side, // 'buy' or 'sell'
      lots: t.lots,
      open_price: t.open_price,
      close_price: t.close_price || null,
      open_time: t.open_time,
      close_time: t.close_time || null,
      tp: t.tp || null,
      sl: t.sl || null,
      pnl: t.pnl || 0,
      swap: t.swap || 0,
      commission: t.commission || 0,
      comment: t.comment || '',
      status: t.close_time ? 'closed' : 'open'
    }));

    // Upsert into technical_trades (we'll need this table or similar)
    // For now, let's assume 'trades' table is used for journaling, 
    // but the bridge might need a dedicated technical log to avoid messing with user journals.
    // We'll upsert into a 'synced_trades' table.
    const { error } = await supabaseAdmin
      .from('synced_trades')
      .upsert(formattedTrades, { onConflict: 'user_id,ticket,broker_account_id' });

    if (error) return res.status(500).json({ error: error.message });
    res.json({ success: true, count: formattedTrades.length });
  });

  // 3. Real-time Candle Push
  bridgeRouter.post('/candles', async (req, res) => {
    const { userId } = (req as any).bridgeContext;
    const { symbol, timeframe, candles } = req.body;

    if (!Array.isArray(candles)) return res.status(400).json({ error: 'Invalid candles payload' });

    const formattedCandles = candles.map((c: any) => ({
      user_id: userId,
      symbol: symbol.toUpperCase(),
      timeframe,
      time: c.time,
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
      volume: c.volume || 0,
      source: 'bridge'
    }));

    const { error } = await supabaseAdmin
      .from('candles')
      .upsert(formattedCandles, { onConflict: 'user_id,symbol,timeframe,time' });

    if (error) return res.status(500).json({ error: error.message });
    res.json({ success: true });
  });

  app.use('/api/mt-bridge', bridgeRouter);

  // News Cache
  let newsCache: any = null;
  let lastFetchTime = 0;
  const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

  app.get('/api/news', async (req, res) => {
    const apiKey = process.env.RAPIDAPI_KEY;
    
    // Check cache first
    const now = Date.now();
    if (newsCache && (now - lastFetchTime < CACHE_DURATION)) {
      return res.json(newsCache);
    }

    if (!apiKey) {
      return res.status(500).json({ error: 'RAPIDAPI_KEY not configured' });
    }

    try {
      const response = await axios.get('https://forex-news-alerts.p.rapidapi.com/api/v1/Articles', {
        params: {
          reqId: 'Req123456',
        },
        headers: {
          'x-rapidapi-key': apiKey,
          'x-rapidapi-host': 'forex-news-alerts.p.rapidapi.com'
        },
        timeout: 10000 // 10s timeout
      });

      newsCache = response.data;
      lastFetchTime = now;
      res.json(response.data);
    } catch (error: any) {
      const isQuota = error.message?.includes('429') || error.message?.includes('403');
      if (isQuota) {
        console.warn('RapidAPI News Quota reached or Forbidden. Using fallback data.');
      } else {
        console.error('Error fetching news:', error.message);
      }
      
      // If we have cached data, return it even if expired rather than failing
      if (newsCache) {
        console.log('Returning stale cache due to error');
        return res.json(newsCache);
      }

      // Fallback to high-quality mock news if API fails and no cache exists
      const mockNews = [
        {
          id: 'mock-1',
          title: 'USD Strength Persists as FOMC Minutes Signal Stays on Rates',
          description: 'The greenback maintained its bullish momentum after the latest meeting minutes revealed a consensus on maintaining restrictive policy to combat stubborn inflation markers.',
          pubDate: new Date().toISOString(),
          url: 'https://www.reuters.com/markets/currencies',
          category: 'High Impact'
        },
        {
          id: 'mock-2',
          title: 'EUR/USD Touches Major Support Level Ahead of ECB Briefing',
          description: 'Traders are eyeing the 1.0800 level as technical indicators show oversold conditions. Market sentiment remains cautious before the European Central Bank policy announcement.',
          pubDate: new Date(now - 3600000).toISOString(),
          url: 'https://www.bloomberg.com/markets/currencies',
          category: 'Market News'
        },
        {
          id: 'mock-3',
          title: 'Gold Retreats from Record Highs as Yields Climb',
          description: 'Safe-haven demand for bullion cooled slightly as Treasury yields rose. Analysts suggest a consolidation phase before the next leg of the long-term trend.',
          pubDate: new Date(now - 7200000).toISOString(),
          url: 'https://www.cnbc.com/commodities',
          category: 'Market News'
        }
      ];

      console.log('Returning mock news fallback');
      res.json({ data: mockNews, isMock: true });
    }
  });

  // Catch-all for /api routes to prevent HTML fall-through
  app.all('/api/*', (req, res) => {
    res.status(404).json({ error: 'Not Found', message: `API route ${req.path} does not exist.` });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
