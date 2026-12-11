// Tiện ích mật mã dựa trên Web Crypto (chạy trên Workers và Node).

const HEX = '0123456789abcdef';

export function sangHex(buf: ArrayBuffer | Uint8Array): string {
  const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = '';
  for (const x of b) s += HEX[x >> 4]! + HEX[x & 15]!;
  return s;
}

export function sangBase64Url(buf: Uint8Array): string {
  let bin = '';
  for (const x of buf) bin += String.fromCharCode(x);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Chuỗi ngẫu nhiên an toàn mật mã, 32 byte (256 bit) mặc định, mã hoá base64url. */
export function ngauNhien(soByte = 32): string {
  return sangBase64Url(crypto.getRandomValues(new Uint8Array(soByte)));
}

export async function bamSha256(chuoi: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(chuoi));
  return sangHex(d);
}

export async function pkceThuThach(verifier: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return sangBase64Url(new Uint8Array(d));
}

/** So sánh thời gian không đổi theo độ dài chuỗi bằng nhau; khác độ dài trả false. */
export function soSanhAnToan(a: string, b: string): boolean {
  const ea = new TextEncoder().encode(a);
  const eb = new TextEncoder().encode(b);
  if (ea.length !== eb.length) return false;
  let khac = 0;
  for (let i = 0; i < ea.length; i++) khac |= ea[i]! ^ eb[i]!;
  return khac === 0;
}
