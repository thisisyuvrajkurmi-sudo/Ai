import crypto from 'node:crypto';
const key = () => crypto.createHash('sha256').update(process.env.SESSION_SECRET || '').digest();
export const seal = (o) => {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const d = Buffer.concat([c.update(JSON.stringify(o)), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), d]).toString('base64url');
};
export const unseal = (s) => {
  try {
    const b = Buffer.from(s, 'base64url'), d = crypto.createDecipheriv('aes-256-gcm', key(), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]));
  } catch { return null; }
};
export const session = (req) => { const m = (req.headers.cookie || '').match(/(?:^|;\s*)cc=([^;]+)/); return m ? unseal(m[1]) : null; };
export const cookie = (v, age) => `cc=${v}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`;
export async function accessToken(req) {
  const s = session(req);
  if (!s?.rt) return null;
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID, client_secret: process.env.GOOGLE_CLIENT_SECRET, refresh_token: s.rt, grant_type: 'refresh_token' })
  });
  return (await r.json()).access_token || null;
}
