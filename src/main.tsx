import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

window.addEventListener('unhandledrejection', (event) => {
  const message = event.reason?.message || String(event.reason || '');
  if (message.includes('WebSocket') || message.includes('websocket')) {
    event.preventDefault();
  }
});

window.addEventListener('error', (event) => {
  if (event.message?.includes('WebSocket') || event.message?.includes('websocket')) {
    event.preventDefault();
  }
});

// Suppress console errors for websocket and Recharts as they are expected or benign in this env
const originalError = console.error;
console.error = (...args) => {
  const msg = args[0] && typeof args[0] === 'string' ? args[0] : '';
  if (msg.includes('WebSocket') || msg.includes('websocket')) return;
  if (msg.includes('The width(-1) and height(-1) of chart should be greater than 0')) return;
  originalError.apply(console, args);
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
