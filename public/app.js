const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const st = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const NO_IG = 'Instagram only shares data for Business or Creator accounts through the Meta Graph API, after Meta app review. Personal notifications are not available through any official API.';
const NO_MSG = 'A website cannot read Android SMS or WhatsApp. This needs a native bridge app or a Business API adapter (see README).';
const A = {
  email: { name: 'Email Manager', short: 'Gmail', desc: 'Ranks your inbox, finds people, drafts replies for your approval.', google: 1 },
  youtube: { name: 'YouTube Manager', short: 'YouTube', desc: 'Tracks uploads from your subscriptions and keeps your watchlist.', google: 1 },
  instagram: { name: 'Instagram Manager', short: 'Instagram', desc: 'Activity for Business and Creator accounts via the Meta Graph API.', off: NO_IG },
  messages: { name: 'Message Manager', short: 'Messages', desc: 'Unified inbox through platform adapters.', off: NO_MSG }
};
const G = { email: '<path d="M-9-6h18v12h-18zM-9-6l9 7 9-7"/>', youtube: '<path d="M-9-6h18v12h-18z"/><path d="M-2-3l5 3-5 3z"/>', instagram: '<rect x="-8" y="-8" width="16" height="16" rx="5"/><circle r="3.5"/>', messages: '<path d="M-9-7h18v11h-9l-5 4v-4h-4z"/>' };
const avatar = (k) => `<svg class="av" viewBox="-50 -50 100 100"><circle class="r1" r="44"/><circle class="r2" r="34"/><g class="core" fill="none" stroke="var(--c)" stroke-width="1.5" stroke-linejoin="round" transform="scale(1.7)">${G[k]}</g></svg>`;
const ICON = { command: '<circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>', email: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>', youtube: '<rect x="3" y="6" width="18" height="12" rx="3"/><path d="M10 9.5l5 2.5-5 2.5z"/>', instagram: '<rect x="4" y="4" width="16" height="16" rx="5"/><circle cx="12" cy="12" r="3.5"/>', messages: '<path d="M4 5h16v11H9l-5 4z"/>', history: '<path d="M4 12a8 8 0 1 0 3-6.3M4 4v4h4M12 8v4l3 2"/>', settings: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2 2M16.4 16.4l2 2M18.4 5.6l-2 2M7.6 16.4l-2 2"/>' };
const VIEWS = [['command', 'Command Center'], ['email', 'Email'], ['youtube', 'YouTube'], ['instagram', 'Instagram'], ['messages', 'Messages'], ['history', 'Activity History'], ['settings', 'Settings']];
const S = { data: {}, sync: {}, view: 'command', report: '', nf: { agent: 'all', q: '' }, draft: '' };
const ago = (d) => { const m = Math.round((Date.now() - new Date(d)) / 6e4); return m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; };

async function pull(k, q) {
  if (A[k].off) return { connected: false, reason: A[k].off };
  try { const r = await fetch(`/api/google?service=${k}${q ? '&q=' + encodeURIComponent(q) : ''}`); const j = await r.json(); if (j.connected) S.sync[k] = new Date().toISOString(); S.data[k] = j; return j; }
  catch (e) { return (S.data[k] = { connected: false, reason: 'Backend unreachable: ' + e.message }); }
}
const stats = {
  email: (d) => { const i = d.items, n = i.length, u = i.filter((x) => x.unread).length, im = i.filter((x) => x.important).length; return `${n} emails in the last 2 days, ${u} unread, ${im} marked important by Gmail.`; },
  youtube: (d) => { const n = d.items.filter((v) => Date.now() - new Date(v.date) < 864e5).length; return `${d.items.length} recent uploads from subscribed channels, ${n} in the last 24 hours.`; }
};
function notes() {
  const out = [], read = st.get('read', []), gone = st.get('gone', []);
  (S.data.email?.items || []).filter((m) => m.unread).forEach((m) => out.push({ id: 'e' + m.id, agent: 'email', text: `${m.subject || '(no subject)'} from ${m.from}`, ts: m.date, imp: m.important }));
  (S.data.youtube?.items || []).filter((v) => Date.now() - new Date(v.date) < 864e5).forEach((v) => out.push({ id: 'y' + v.id, agent: 'youtube', text: `${v.channel}: ${v.title}`, ts: v.date }));
  return out.filter((n) => !gone.includes(n.id)).map((n) => ({ ...n, read: read.includes(n.id) })).sort((a, b) => new Date(b.ts) - new Date(a.ts));
}
const unreadCount = (k) => notes().filter((n) => n.agent === k && !n.read).length;

/* routing + universal assistant */
const route = (t) => { t = t.toLowerCase(); const r = []; if (/mail|inbox|bill|receipt|college|reply/.test(t)) r.push('email'); if (/youtube|video|watch|subscri|channel/.test(t)) r.push('youtube'); if (/insta/.test(t)) r.push('instagram'); if (/message|sms|text|whatsapp|conversation/.test(t)) r.push('messages'); return r.length ? r : Object.keys(A); };
async function run(text) {
  if (!text.trim()) return;
  S.view = 'command'; S.report = 'Checking your connected services…'; draw();
  const agents = route(text), reports = {}; let out = '';
  await Promise.all(agents.map((k) => pull(k)));
  for (const k of agents) { const d = S.data[k]; reports[k] = d; out += `${A[k].name.toUpperCase()}\n${d.connected ? stats[k](d) : 'Not connected: ' + d.reason}\n\n`; }
  let spoken = out;
  try { const r = await fetch('/api/ai', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ command: text, reports }) }); const j = await r.json(); if (!r.ok) throw new Error(j.error); out += 'FINAL SUMMARY\n' + j.text; spoken = j.text; }
  catch (e) { out += 'AI summary unavailable: ' + e.message; }
  S.report = out; st.set('hist', [{ t: text, at: new Date().toISOString(), agents, out }, ...st.get('hist', [])].slice(0, 50)); draw(); speak(spoken);
}

/* voice */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition; let rec;
function speak(t) { if (!('speechSynthesis' in window) || !st.get('voice', true)) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t.slice(0, 900)); u.onstart = () => { $('#mic').className = 'say'; $('#stop').hidden = false; }; u.onend = u.onerror = () => { $('#mic').className = ''; $('#stop').hidden = true; }; speechSynthesis.speak(u); }
$('#mic').innerHTML = '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
$('#mic').onclick = () => { if (!SR) return alert('Speech recognition is not supported in this browser. Chrome on Android supports it.'); if ($('#mic').className === 'live') return rec.stop(); rec = new SR(); rec.lang = navigator.language; rec.onstart = () => ($('#mic').className = 'live'); rec.onend = () => ($('#mic').className = ''); rec.onresult = (e) => { $('#cmd').value = e.results[0][0].transcript; run($('#cmd').value); }; rec.start(); };
$('#stop').onclick = () => speechSynthesis.cancel();
$('#send').onclick = () => run($('#cmd').value); $('#cmd').onkeydown = (e) => e.key === 'Enter' && run($('#cmd').value);

/* views */
const off = (k, d) => `<div class="panel warn"><b>${A[k].name} is not connected</b><p>${esc(d?.reason || A[k].off || '')}</p>${A[k].google ? '<a class="btn" href="/api/auth?action=start">Connect Google</a>' : ''}</div>`;
const V = {
  command() {
    const n = notes().filter((x) => (S.nf.agent === 'all' || x.agent === S.nf.agent) && x.text.toLowerCase().includes(S.nf.q.toLowerCase()));
    return `<h1>Command Center</h1><p class="sub">Four agents, one room. Ask above or tap an agent.</p>
<div class="room">${Object.entries(A).map(([k, a]) => { const ok = S.data[k]?.connected, c = unreadCount(k); return `<div class="tile" style="--c:var(--${k})">${c ? `<span class="badge">${c}</span>` : ''}<div class="top">${avatar(k)}<div><h3>${a.name}</h3><div class="state"><span class="dot ${ok ? 'ok' : ''}"></span>${ok ? 'Connected' : a.off ? 'Unavailable' : S.data[k] ? 'Offline' : 'Not checked'}</div></div></div><p>${a.desc}</p><button class="btn ghost" data-go="${k}">Talk to agent</button></div>`; }).join('')}</div>
<div class="tools" style="margin-top:18px"><button class="btn" data-run="Give me my morning briefing">Morning briefing</button><button class="btn ghost" data-run="Check all my notifications">Refresh all</button></div>
${S.report ? `<div class="panel report">${esc(S.report)}</div>` : ''}
<h2>Notifications</h2><div class="tools"><select id="nfa"><option value="all">All agents</option>${Object.keys(A).map((k) => `<option value="${k}" ${S.nf.agent === k ? 'selected' : ''}>${A[k].short}</option>`).join('')}</select><input id="nfq" placeholder="Search notifications" value="${esc(S.nf.q)}"><button class="btn ghost" id="mark">Mark all read</button><button class="btn ghost" id="clr">Clear all</button></div>
<div class="panel">${n.length ? n.map((x) => `<div class="row ${x.imp ? 'imp' : ''} ${x.read ? 'read' : ''}" style="--c:var(--${x.agent})"><span class="chip" style="color:var(--${x.agent})">${A[x.agent].short}</span>${x.imp ? '<span class="chip">Important</span>' : ''}${esc(x.text)}<br><small>${ago(x.ts)} ${x.read ? '' : `· <a href="#" data-read="${x.id}" style="color:var(--blue)">Mark as read</a>`}</small></div>`).join('') : '<small>No notifications. Run a check above to load real data from connected services.</small>'}</div>`;
  },
  email() {
    const d = S.data.email; if (!d?.connected) return `<h1>Email</h1>${off('email', d)}<button class="btn ghost" data-load="email">Check connection</button>`;
    const q = (S.q || '').toLowerCase(); const items = d.items.filter((m) => `${m.from} ${m.subject} ${m.snippet}`.toLowerCase().includes(q));
    return `<h1>Email</h1><p class="sub">${stats.email(d)}</p><div class="tools"><input id="eq" placeholder="Filter by person, subject or word" value="${esc(S.q || '')}"><input id="gq" placeholder="Gmail search, e.g. from:college" ><button class="btn ghost" id="gs">Search Gmail</button></div>
<div class="panel">${items.map((m) => `<div class="row ${m.important ? 'imp' : ''}"><b>${esc(m.subject || '(no subject)')}</b> ${m.unread ? '<span class="chip">Unread</span>' : ''}${m.promo ? '<span class="chip">Promotion</span>' : ''}<br><small>${esc(m.from)} · ${ago(m.date)}</small><br>${esc(m.snippet)}<br><button class="btn ghost" data-reply="${m.id}" style="margin-top:6px">Draft reply</button></div>`).join('') || '<small>No emails match.</small>'}</div>
${S.draft ? `<div class="panel"><b>Draft for your approval</b><textarea id="dr">${esc(S.draft)}</textarea><div class="tools"><a class="btn" id="mt" href="#">Open in mail app</a><button class="btn ghost" id="dc">Copy</button></div></div>` : ''}`;
  },
  youtube() {
    const d = S.data.youtube; if (!d?.connected) return `<h1>YouTube</h1>${off('youtube', d)}<button class="btn ghost" data-load="youtube">Check connection</button>`;
    const w = st.get('watch', []);
    return `<h1>YouTube</h1><p class="sub">${stats.youtube(d)} ${esc(d.note)}</p><div class="panel">${d.items.map((v) => `<div class="row"><b>${esc(v.title)}</b><br><small>${esc(v.channel)} · ${ago(v.date)}</small><br>${esc(v.desc)}<div class="tools"><a class="btn ghost" target="_blank" rel="noopener" href="https://youtu.be/${v.id}">Open</a><button class="btn ghost" data-watch="${v.id}" data-t="${esc(v.title)}">Add to watchlist</button></div></div>`).join('')}</div>
<h2>Watchlist</h2><div class="panel">${w.map((x) => `<div class="row"><a style="color:var(--blue)" target="_blank" rel="noopener" href="https://youtu.be/${x.id}">${esc(x.t)}</a> <button class="btn ghost" data-unwatch="${x.id}">Remove</button></div>`).join('') || '<small>Nothing saved yet.</small>'}</div>`;
  },
  instagram: () => `<h1>Instagram</h1>${off('instagram')}<div class="panel"><b>How to complete it</b><p>Convert the account to Business or Creator, create a Meta app, request instagram_manage_comments and instagram_manage_insights, then add an /api/instagram.js function that reads comments, mentions and insights. Steps are in the README.</p></div>`,
  messages: () => `<h1>Messages</h1>${off('messages')}<div class="panel"><b>Adapters to build</b><p>Android SMS needs a small native companion app that posts messages to your own API. WhatsApp needs the WhatsApp Business Cloud API. Add an /api/messages.js function and fill the adapter in app.js.</p></div>`,
  history: () => `<h1>Activity History</h1><div class="tools"><button class="btn ghost" id="hc">Clear history</button></div>${st.get('hist', []).map((h) => `<div class="panel"><b>${esc(h.t)}</b><br><small>${ago(h.at)} · ${h.agents.map((a) => A[a].short).join(', ')}</small><div class="report" style="margin-top:8px">${esc(h.out)}</div></div>`).join('') || '<small>No commands yet.</small>'}`,
  settings() {
    const row = (k) => { const a = A[k], d = S.data[k], ok = d?.connected; return `<div class="panel"><div class="state"><span class="dot ${ok ? 'ok' : ''}"></span><b>${a.name}</b></div><p>${ok ? 'Connected' : 'Not connected'} · Last sync: ${S.sync[k] ? ago(S.sync[k]) : 'never'}</p><small>${a.google ? 'Permissions: read-only access to Gmail and YouTube.' : 'Permissions: ' + esc(a.off)}</small>${d && !ok && d.reason ? `<p style="color:#ffb84d">${esc(d.reason)}</p>` : ''}<div class="tools">${a.google ? (ok ? '<button class="btn ghost" id="dis">Disconnect Google</button><a class="btn" href="/api/auth?action=start">Reconnect</a>' : '<a class="btn" href="/api/auth?action=start">Connect Google</a>') : '<button class="btn" disabled>Unavailable</button>'}</div></div>`; };
    return `<h1>Settings</h1><p class="sub">Sign-in happens on Google's own page. This app never sees your password.</p>${Object.keys(A).map(row).join('')}<div class="panel"><label><input type="checkbox" id="vo" ${st.get('voice', true) ? 'checked' : ''}> Speak responses aloud</label></div>`;
  }
};
function draw() {
  $('#nav').innerHTML = '<b>Command Center</b>' + VIEWS.map(([k, n]) => `<a data-v="${k}" class="${S.view === k ? 'on' : ''}"><svg viewBox="0 0 24 24">${ICON[k === 'command' ? 'command' : k]}</svg>${n}</a>`).join('');
  $('#view').innerHTML = V[S.view](); bind();
}
function bind() {
  const q = (s) => $(s), on = (s, f) => { const e = q(s); if (e) e.onclick = f; };
  document.querySelectorAll('[data-go]').forEach((b) => (b.onclick = () => go(b.dataset.go)));
  document.querySelectorAll('[data-run]').forEach((b) => (b.onclick = () => run(b.dataset.run)));
  document.querySelectorAll('[data-load]').forEach((b) => (b.onclick = async () => { await pull(b.dataset.load); draw(); }));
  document.querySelectorAll('[data-read]').forEach((b) => (b.onclick = (e) => { e.preventDefault(); st.set('read', [...st.get('read', []), b.dataset.read]); draw(); }));
  document.querySelectorAll('[data-watch]').forEach((b) => (b.onclick = () => { const w = st.get('watch', []); if (!w.some((x) => x.id === b.dataset.watch)) st.set('watch', [...w, { id: b.dataset.watch, t: b.dataset.t }]); draw(); }));
  document.querySelectorAll('[data-unwatch]').forEach((b) => (b.onclick = () => { st.set('watch', st.get('watch', []).filter((x) => x.id !== b.dataset.unwatch)); draw(); }));
  document.querySelectorAll('[data-reply]').forEach((b) => (b.onclick = async () => { const m = S.data.email.items.find((x) => x.id === b.dataset.reply); b.textContent = 'Drafting…'; try { const r = await fetch('/api/ai', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ task: 'reply', command: 'Draft a reply', reports: m }) }); const j = await r.json(); if (!r.ok) throw new Error(j.error); S.draft = j.text; S.to = m; } catch (e) { S.draft = ''; alert('Could not draft: ' + e.message); } draw(); }));
  const nfa = q('#nfa'); if (nfa) nfa.onchange = () => { S.nf.agent = nfa.value; draw(); };
  const nfq = q('#nfq'); if (nfq) nfq.oninput = () => { S.nf.q = nfq.value; const p = nfq.selectionStart; draw(); const n = q('#nfq'); n.focus(); n.setSelectionRange(p, p); };
  on('#mark', () => { st.set('read', notes().map((n) => n.id)); draw(); });
  on('#clr', () => { if (confirm('Clear all notifications? This only hides them in this app.')) { st.set('gone', [...st.get('gone', []), ...notes().map((n) => n.id)]); draw(); } });
  const eq = q('#eq'); if (eq) eq.oninput = () => { S.q = eq.value; const p = eq.selectionStart; draw(); const n = q('#eq'); n.focus(); n.setSelectionRange(p, p); };
  on('#gs', async () => { await pull('email', q('#gq').value); draw(); });
  on('#dc', () => navigator.clipboard.writeText(q('#dr').value));
  const mt = q('#mt'); if (mt) mt.onclick = (e) => { e.preventDefault(); const to = (S.to.from.match(/<(.+)>/) || [, S.to.from])[1]; location.href = `mailto:${to}?subject=${encodeURIComponent('Re: ' + S.to.subject)}&body=${encodeURIComponent(q('#dr').value)}`; };
  on('#hc', () => { if (confirm('Clear all activity history?')) { st.set('hist', []); draw(); } });
  on('#dis', async () => { await fetch('/api/auth?action=logout'); S.data = {}; S.sync = {}; draw(); });
  const vo = q('#vo'); if (vo) vo.onchange = () => st.set('voice', vo.checked);
}
const go = async (v) => { S.view = v; if (A[v]?.google && !S.data[v]) await pull(v); draw(); };
$('#nav').onclick = (e) => { const a = e.target.closest('[data-v]'); if (a) go(a.dataset.v); };
draw(); Promise.all(['email', 'youtube'].map((k) => pull(k))).then(draw);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js');
