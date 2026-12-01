import { accessToken } from './_lib.js';
const G = async (t, url) => { const r = await fetch(url, { headers: { Authorization: 'Bearer ' + t } }); const j = await r.json(); if (!r.ok) throw new Error(j.error?.message || r.statusText); return j; };
export default async function handler(req, res) {
  const { service, q } = req.query;
  const t = await accessToken(req).catch(() => null);
  if (!t) return res.json({ connected: false, reason: 'Google is not connected. Connect it in Settings.' });
  try {
    if (service === 'email') {
      const list = await G(t, 'https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=15&q=' + encodeURIComponent(q || 'newer_than:2d -in:spam'));
      const items = await Promise.all((list.messages || []).map(async (m) => {
        const d = await G(t, `https://gmail.googleapis.com/gmail/v1/users/me/messages/${m.id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date`);
        const h = Object.fromEntries(d.payload.headers.map((x) => [x.name, x.value]));
        const l = d.labelIds || [];
        return { id: m.id, from: h.From, subject: h.Subject, date: h.Date, snippet: d.snippet, unread: l.includes('UNREAD'), important: l.includes('IMPORTANT'), promo: l.includes('CATEGORY_PROMOTIONS') };
      }));
      return res.json({ connected: true, items });
    }
    if (service === 'youtube') {
      const subs = await G(t, 'https://www.googleapis.com/youtube/v3/subscriptions?part=snippet&mine=true&maxResults=10&order=relevance');
      const items = (await Promise.all((subs.items || []).map(async (s) => {
        const cid = s.snippet.resourceId.channelId;
        const p = await G(t, `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&maxResults=2&playlistId=UU${cid.slice(2)}`).catch(() => ({ items: [] }));
        return p.items.map((v) => ({ id: v.snippet.resourceId.videoId, title: v.snippet.title, channel: s.snippet.title, date: v.snippet.publishedAt, desc: (v.snippet.description || '').slice(0, 160) }));
      }))).flat().sort((a, b) => new Date(b.date) - new Date(a.date));
      return res.json({ connected: true, items, note: 'YouTube API exposes subscriptions and uploads, not private recommendations or the notification bell.' });
    }
    res.status(400).json({ connected: false, reason: 'Unknown service.' });
  } catch (e) { res.json({ connected: false, reason: 'Google API error: ' + e.message }); }
}
