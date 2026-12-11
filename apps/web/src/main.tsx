import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { khoiTaoCsrf } from './api';
import './styles.css';

khoiTaoCsrf();
const goc = document.getElementById('root');
if (!goc) throw new Error('Thiếu phần tử #root');
createRoot(goc).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
