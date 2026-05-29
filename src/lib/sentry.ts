/**
 * Sentry Error Monitoring
 * Only activates in production when VITE_SENTRY_DSN is set.
 */
export const initSentry = async () => {
  if (!import.meta.env.PROD || !import.meta.env.VITE_SENTRY_DSN) return;

  try {
    const Sentry = await import('@sentry/react');
    Sentry.init({
      dsn: import.meta.env.VITE_SENTRY_DSN,
      integrations: [
        Sentry.browserTracingIntegration(),
        Sentry.replayIntegration(),
      ],
      tracesSampleRate: 1.0,
      replaysSessionSampleRate: 0.1,
      replaysOnErrorSampleRate: 1.0,
      environment: import.meta.env.MODE,
      // Never capture passwords or secrets
      beforeSend(event) {
        // Strip sensitive fields from request/response data
        if (event.request?.data) {
          const data = event.request.data as any;
          if (data?.password) data.password = '[Filtered]';
          if (data?.token) data.token = '[Filtered]';
          if (data?.api_key) data.api_key = '[Filtered]';
        }
        return event;
      },
    });
  } catch {
    // Sentry not available – fail silently
  }
};

export const captureException = async (error: any, context?: any) => {
  console.error('[FX Journal]', error);
  if (!import.meta.env.PROD) return;
  try {
    const Sentry = await import('@sentry/react');
    Sentry.captureException(error, { extra: context });
  } catch {
    // ignore
  }
};
