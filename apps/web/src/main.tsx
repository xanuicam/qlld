import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { khoiTaoCsrf } from './api';
import './styles.css';

khoiTaoCsrf();
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  });
}
const goc = document.getElementById('root');
if (!goc) throw new Error('Thiếu phần tử #root');
createRoot(goc).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
