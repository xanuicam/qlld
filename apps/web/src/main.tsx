import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

const goc = document.getElementById('root');
if (!goc) throw new Error('Thiếu phần tử #root');
createRoot(goc).render(
  <StrictMode>
    <h1>Hệ thống quản lý lao động xã Núi Cấm</h1>
  </StrictMode>,
);
