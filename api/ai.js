export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  const { AI_BASE_URL, AI_API_KEY, AI_MODEL } = process.env;
  if (!AI_API_KEY) return res.status(503).json({ error: 'No AI provider configured. Set AI_API_KEY, AI_BASE_URL and AI_MODEL in Vercel.' });
  const { command, reports, task } = req.body || {};
  const system = task === 'reply'
    ? 'Draft a short, polite email reply for the user to approve. Output only the reply body.'
    : 'You are the summariser for a personal command center. Use ONLY the JSON reports provided. If an agent is disconnected, say so and never invent data. Be concise and finish with a one-paragraph summary of what needs attention.';
  try {
    const r = await fetch((AI_BASE_URL || 'https://api.openai.com/v1') + '/chat/completions', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + AI_API_KEY },
      body: JSON.stringify({ model: AI_MODEL || 'gpt-4o-mini', messages: [{ role: 'system', content: system }, { role: 'user', content: `Request: ${command}\n\nData:\n${JSON.stringify(reports).slice(0, 24000)}` }] })
    });
    const j = await r.json();
    if (!r.ok) return res.status(502).json({ error: j.error?.message || 'AI provider error' });
    res.json({ text: j.choices[0].message.content });
  } catch (e) { res.status(502).json({ error: e.message }); }
}
