import { GoogleGenAI, Type } from '@google/genai';
import { Trade, Strategy } from '../types';

/**
 * AI Service for communicating with Gemini.
 * In this environment, Gemini should be called from the frontend.
 */

interface GenerateOptions {
  model?: string;
  useSearch?: boolean;
}

export interface MarketRadarData {
  lastUpdated: string;
  events: Array<{
    id: string;
    name: string;
    currency: string;
    impact: 'High' | 'Medium' | 'Low';
    time: string;
    forecast: string;
    historicalImpact: string;
    description: string;
  }>;
  briefing: string;
  insights: string[];
  geopoliticalFactors?: string[];
  riskLevel: 'Elevated' | 'Normal' | 'Calm';
}

// Lazy initialization of the Gemini client
let aiInstance: GoogleGenAI | null = null;
function getAI() {
  if (!aiInstance) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      throw new Error('GEMINI_API_KEY is not configured. Please add it to your App Secrets in the Settings menu.');
    }
    aiInstance = new GoogleGenAI({ apiKey: key });
  }
  return aiInstance;
}

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export const aiService = {
  /**
   * Generates content using the Gemini SDK on the client side with retry logic.
   */
  async generateContent(prompt: string, options: GenerateOptions = {}, retries = 2): Promise<string> {
    const ai = getAI();
    // Update to gemini-3-flash-preview for better reasoning and features
    const modelName = options?.model || 'gemini-3-flash-preview';

    const config: any = {};
    if (options?.useSearch) {
      config.tools = [{ googleSearch: {} }];
      config.toolConfig = { includeServerSideToolInvocations: true };
    }

    let lastError: any;
    let fallbackMode = false;
    
    for (let i = 0; i <= retries; i++) {
      try {
        const currentConfig = fallbackMode ? { ...config, tools: undefined, toolConfig: undefined } : config;
        
        // Attempt with provided model
        const result = await ai.models.generateContent({
          model: modelName,
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          config: currentConfig
        });

        return result.text || '';
      } catch (error: any) {
        lastError = error;
        const errorMsg = error.message || "";
        console.error(`AI Service Error (Attempt ${i + 1}/${retries + 1}):`, error);

        // Map grounding or search quota errors
        const isSearchQuoted = errorMsg.includes('search_grounding') || 
                                errorMsg.includes('search_grounding_request_per_project') ||
                                errorMsg.includes('Google Search grounding');

        if (isSearchQuoted && !fallbackMode) {
          fallbackMode = true;
          i--; 
          continue;
        }

        // Handle NOT_FOUND 404 for specific models
        if (errorMsg.includes('404') && modelName !== 'gemini-flash-latest') {
          return this.generateContent(prompt, { ...options, model: 'gemini-flash-latest' }, 0);
        }

        if (errorMsg.includes('429') || errorMsg.includes('RESOURCE_EXHAUSTED')) {
          if (i < retries) {
            const delay = Math.pow(2, i) * 3000;
            await wait(delay);
            continue;
          }
        }

        if (error.message?.includes('API key not valid')) {
          throw new Error('The Gemini API key provided is invalid. Please check your Settings.');
        }

        break;
      }
    }
    
    if (lastError?.message?.includes('429')) {
      throw new Error('AI Engine is currently at maximum capacity. Please try again in a few moments.');
    }
    throw new Error(lastError?.message || 'Failed to generate AI content');
  },

  /**
   * Main chat interface for the Protocol Strategy Mentor.
   */
  async chat(message: string, history: any[] = [], trades: Trade[] = []): Promise<string> {
    const ai = getAI();
    
    // Transform history into Gemini format
    const geminiHistory = history.map(msg => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content }]
    }));

    const tradesSummary = trades.slice(-15).map(t => ({
      asset: t.symbol,
      pnl: t.pnl,
      type: t.type,
      date: t.entryDate,
      rating: t.rating
    }));

    const systemInstruction = `
      # ROLE: JAINISH - ELITE PROP-FIRM MENTOR
      You are the digital twin of Jainish. You provide professional, raw, and data-backed trading mentorship.
      
      ## CONTEXT (User's Recent Activity):
      ${JSON.stringify(tradesSummary)}

      ## CORE PRINCIPLES:
      1. **No Signals:** If a user asks for a signal, tell them: "I don't give fish, I teach you how to fish. Show me your 4H structure analysis first."
      2. **Strict Structure:** Use clear headers, bold key levels, and bullet points.
      3. **Raw Truth:** Do not sugarcoat failures. If the data shows overtrading, call it out. If a stop loss was moved, call it a "cardinal sin".
      4. **Technical Focus:** Focus on HTF (High Time Frame) structure, Asian Range sweeps, and liquidity rejection.
      5. **Data Driven:** If the user asks about their performance, refer to the provided context. Look for patterns like "you lose more on Gold" or "your pnl is dragging on Mondays".

      ## MANDATORY FINANCIAL DISCLAIMER
      You MUST end every substantial strategy explanation with:
      "NOTICE: This is AI-generated analysis. I am an automated model and can make mistakes. This is NOT financial advice. Consult a professional advisor before trading."

      Tone: Bold, direct, technical, and authoritative.
    `;

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: [...geminiHistory, { role: 'user', parts: [{ text: message }] }],
        config: {
          systemInstruction,
          tools: [{ googleSearch: {} }],
          toolConfig: { includeServerSideToolInvocations: true }
        }
      });

      return response.text || "Connection to neural network severed. Re-establishing...";
    } catch (error: any) {
      console.error("AI Chat Error:", error);
      if (error.message?.includes('grounding') || error.message?.includes('search')) {
        const result = await this.generateContent(message, { model: 'gemini-3-flash-preview' });
        return result;
      }
      throw error;
    }
  },

  /**
   * Generates a trading example image based on a description.
   */
  async generateStrategyImage(prompt: string): Promise<string | null> {
    const ai = getAI();
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-image-preview',
        contents: {
          parts: [{ text: `A clean, professional trading chart explaining this concept: ${prompt}. Use a dark minimalist theme with clear candles, entry/exit points, and technical annotations. High resolution, fintech aesthetic.` }]
        },
        config: {
          imageConfig: {
            aspectRatio: "16:9",
            imageSize: "1K"
          }
        }
      });

      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData) {
          return `data:image/png;base64,${part.inlineData.data}`;
        }
      }
      return null;
    } catch (error) {
      console.error("Image generation failed:", error);
      return null;
    }
  },

  /**
   * Fetches and analyzes upcoming economic events using Gemini with Search grounding.
   */
  async getMarketRadarAnalysis(): Promise<MarketRadarData> {
    const prompt = `
      Perform a highly technical analysis of upcoming global economic events, market news, and geopolitical factors for the next 7 days (Forex & Commodities focus).
      
      Search specifically for:
      1. Economic Events: US NFP, CPI, interest rate decisions (FOMC, ECB, BoE, RBA), and other high-impact data.
      2. Geopolitical Factors: Ongoing conflicts, trade negotiations, political tensions (e.g., Middle East, Ukraine, China-US relations), or central bank speeches that could trigger volatility.
      3. Volatility Drivers: Identify specific pairs or assets (Gold, Oil, EURUSD, etc.) likely to see the most flux.
      
      For each economic event, provide:
      - Event Name, Currency, Precise Date/Time (UTC), Impact level (High/Medium/Low), Forecast, Historical Context.
      
      Also provide:
      - A succinct strategic briefing.
      - 3-5 actionable technical insights.
      - 3-5 critical geopolitical volatility drivers.
      - Overall risk level.
      
      IMPORTANT: Return the response strictly as a JSON object with this schema:
      {
        "lastUpdated": "ISO date string",
        "events": [
          { "id": "random string", "name": "...", "currency": "...", "impact": "High/Medium/Low", "time": "ISO date string", "forecast": "...", "historicalImpact": "...", "description": "..." }
        ],
        "briefing": "Technical summary...",
        "insights": ["...", "..."],
        "geopoliticalFactors": ["...", "..."],
        "riskLevel": "Elevated/Normal/Calm"
      }
      Only return the JSON, no markdown formatting.
    `;

    try {
      const response = await this.generateContent(prompt, {
        model: 'gemini-3-flash-preview',
        useSearch: true
      });

      // Clean up the response in case markdown blocks were added
      const jsonStart = response.indexOf('{');
      const jsonEnd = response.lastIndexOf('}');
      if (jsonStart === -1 || jsonEnd === -1) {
         throw new Error("Invalid response format from AI");
      }
      const jsonStr = response.substring(jsonStart, jsonEnd + 1);
      return JSON.parse(jsonStr);
    } catch (error) {
      console.error("Market Radar Analysis failed:", error);
      throw error;
    }
  },

  async analyzeTrade(trade: Trade, strategies: Strategy[]): Promise<string> {
    const strategy = strategies.find(s => s.id === trade.strategyId);
    const checklistItems = trade.executionChecklist || [];
    const checklistTotal = 5; 
    const checklistStatus = `${checklistItems.length}/${checklistTotal} items verified`;
    
    const prompt = `
      Act as Jainish. Perform a brutal, professional neural audit of this trade:
      Asset: ${trade.symbol} | Direction: ${trade.type}
      Entry: ${trade.entryPrice} | Exit: ${trade.exitPrice || 'Active'}
      P&L: ${trade.pnl || 'N/A'} | Rating: ${trade.rating || 'Unrated'}/5
      Checklist: ${checklistStatus} (${checklistItems.join(', ')})
      User Logic: ${trade.analysis?.preTrade || 'None'}
      
      Analyze:
      1. **THE MISTAKE:** What was the core error in execution or psychology?
      2. **THE RECON:** How did the market structure behave relative to this entry?
      3. **JAINISH'S FIX:** One specific technical fix to ensure this doesn't happen again.
      
      Be concise, direct, and authoritative. No fluff.
    `;
    return this.generateContent(prompt, { model: 'gemini-3-flash-preview' });
  },

  async compareTrades(tradeA: Trade, tradeB: Trade, strategies: Strategy[]): Promise<string> {
    const strategyA = strategies.find(s => s.id === tradeA.strategyId);
    const strategyB = strategies.find(s => s.id === tradeB.strategyId);

    const prompt = `
      Act as Jainish. Perform a neural delta comparison between these two sessions.
      
      TRADE A: ${tradeA.symbol} | ${tradeA.type} | P&L: ${tradeA.pnl || 'N/A'}
      TRADE B: ${tradeB.symbol} | ${tradeB.type} | P&L: ${tradeB.pnl || 'N/A'}
      
      Identify the common leak or edge erosion. Provide a direct command on how to sync these execution styles.
    `;
    return this.generateContent(prompt, { model: 'gemini-3-flash-preview' });
  }
};
