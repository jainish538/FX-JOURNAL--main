/**
 * PostHog Product Analytics
 * Only activates in production when VITE_POSTHOG_KEY is set.
 */

let _posthog: any = null;

export const initPostHog = async () => {
  if (!import.meta.env.PROD || !import.meta.env.VITE_POSTHOG_KEY) {
    console.log('[Analytics] PostHog disabled (dev or no key configured)');
    return;
  }
  try {
    const { default: posthog } = await import('posthog-js');
    posthog.init(import.meta.env.VITE_POSTHOG_KEY, {
      api_host: import.meta.env.VITE_POSTHOG_HOST || 'https://app.posthog.com',
      capture_pageview: true,
      capture_pageleave: true,
      persistence: 'localStorage',
      autocapture: true,
    });
    _posthog = posthog;
  } catch {
    // PostHog not available – fail silently
  }
};

export const trackEvent = (eventName: string, properties?: Record<string, any>) => {
  // Sanitize – never send passwords or keys
  const safeProps = properties ? Object.fromEntries(
    Object.entries(properties).filter(([k]) => !['password','token','api_key','secret'].includes(k.toLowerCase()))
  ) : undefined;

  if (_posthog) {
    _posthog.capture(eventName, safeProps);
  } else {
    console.log(`[Analytics] ${eventName}`, safeProps);
  }
};

export const identifyUser = (userId: string, traits?: { email?: string; plan?: string }) => {
  // Use hashed userId for privacy if desired
  if (_posthog) {
    _posthog.identify(userId, traits);
  } else {
    console.log(`[Analytics] identify`, { userId, ...traits });
  }
};

export const resetUser = () => {
  if (_posthog) {
    _posthog.reset();
  }
};

// ── Key event helpers ──────────────────────────────────────────────
export const trackSignUp = (userId: string) =>
  trackEvent('User Signed Up', { userId });

export const trackLogIn = (userId: string) =>
  trackEvent('User Logged In', { userId });

export const trackBacktestStarted = (sessionId: string, symbol: string) =>
  trackEvent('Backtest Session Started', { sessionId, symbol });

export const trackTradeLogged = (tradeType: string) =>
  trackEvent('Trade Logged', { tradeType });

export const trackCheckoutInitiated = (plan: string) =>
  trackEvent('Checkout Initiated', { plan });

export const trackPaymentSuccess = (plan: string) =>
  trackEvent('Payment Successful', { plan });

export const trackPaymentFailed = (plan: string, reason?: string) =>
  trackEvent('Payment Failed', { plan, reason });
