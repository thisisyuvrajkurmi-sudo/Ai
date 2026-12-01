import { seal, session, cookie } from './_lib.js';
const SCOPES = ['openid', 'email', 'https://www.googleapis.com/auth/gmail.readonly', 'https://www.googleapis.com/auth/youtube.readonly'];
export default async function handler(req, res) {
  const { action, code } = req.query;
  const redirect = `${process.env.APP_URL}/api/auth?action=callback`;
  if (action === 'start') {
    if (!process.env.GOOGLE_CLIENT_ID) return res.status(500).send('GOOGLE_CLIENT_ID is not set on the server.');
    const q = new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID, redirect_uri: redirect, response_type: 'code', scope: SCOPES.join(' '), access_type: 'offline', prompt: 'consent' });
    return res.redirect('https://accounts.google.com/o/oauth2/v2/auth?' + q);
  }
  if (action === 'callback') {
    if (!code) return res.redirect('/?auth=denied');
    const r = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ code, client_id: process.env.GOOGLE_CLIENT_ID, client_secret: process.env.GOOGLE_CLIENT_SECRET, redirect_uri: redirect, grant_type: 'authorization_code' })
    });
    const t = await r.json();
    if (!t.refresh_token) return res.redirect('/?auth=failed');
    res.setHeader('Set-Cookie', cookie(seal({ rt: t.refresh_token, at: Date.now() }), 60 * 60 * 24 * 30));
    return res.redirect('/?auth=ok');
  }
  if (action === 'logout') {
    res.setHeader('Set-Cookie', cookie('', 0));
    return res.json({ ok: true });
  }
  return res.json({ google: !!session(req) });
}
