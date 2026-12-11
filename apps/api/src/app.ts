import { Hono } from 'hono';
import { secureHeaders } from 'hono/secure-headers';

export const app = new Hono();
app.use('*', secureHeaders());
app.get('/api/suc-khoe', (c) => c.json({ ok: true, dich_vu: 'qlld-api' }));
