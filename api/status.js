// Tells the website whether n8n is connected. With no settings at all it runs as a demo.
export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const names = ['N8N_WEBHOOK_URL', 'N8N_KEY', 'TEAM_PASSCODE'];
  const missing = names.filter((name) => !process.env[name]);
  if (missing.length === names.length) return res.status(200).json({ mode: 'demo' });
  if (missing.length) {
    console.error('Missing settings:', missing.join(', '));
    return res.status(503).json({ error: 'The website setup is not finished.' });
  }
  return res.status(200).json({ mode: 'live' });
}
