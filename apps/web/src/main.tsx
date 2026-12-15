import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { khoiTaoCsrf } from './api';
import { apDungCheDo } from './giao-dien/che-do';
import { khoiTaoDieuHuong } from './giao-dien/dieu-huong';
import { ganNutQuayLaiAndroid } from './giao-dien/quay-lai-android';
import './styles.css';

khoiTaoCsrf(); // đọc rồi xoá #csrf=... TRƯỚC khi điều hướng dùng hash
khoiTaoDieuHuong();
apDungCheDo();
ganNutQuayLaiAndroid();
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
