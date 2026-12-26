import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './ui/App';
import './styles.css';

// Register offline-first service worker when served over http(s)
if (
  'serviceWorker' in navigator &&
  window.location.protocol !== 'file:' &&
  !window.location.search.includes('nosw=1')
) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Offline SW registration silently optional in dev
    });
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
