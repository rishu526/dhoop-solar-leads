// Stands between the website and n8n, so the n8n address and key never reach the browser.
import { createHash, timingSafeEqual } from 'node:crypto';
import { clean, publicActions, teamActions } from '../public/js/rules.js';

const digest = (value) => createHash('sha256').update(String(value ?? '')).digest();
const matches = (a, b) => timingSafeEqual(digest(a), digest(b));
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST.' });

  const { N8N_WEBHOOK_URL, N8N_KEY, TEAM_PASSCODE } = process.env;
  if (!N8N_WEBHOOK_URL || !N8N_KEY || !TEAM_PASSCODE) {
    return res.status(503).json({ error: 'The website is not connected to n8n yet.' });
  }

  const { action, payload } = req.body ?? {};
  if (teamActions.includes(action)) {
    if (!matches(req.headers['x-team-key'], encodeURIComponent(TEAM_PASSCODE))) {
      await wait(800);
      return res.status(401).json({ error: 'That passcode is not right.' });
    }
  } else if (!publicActions.includes(action)) {
    return res.status(400).json({ error: 'Unknown action.' });
  }

  let cleaned;
  try {
    cleaned = clean(action, payload ?? {});
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }

  try {
    const answer = await fetch(N8N_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': N8N_KEY },
      body: JSON.stringify({ action, payload: cleaned }),
      // n8n Cloud can need half a minute when it has been idle
      signal: AbortSignal.timeout(55000),
    });
    const data = await answer.json();
    if (answer.ok && (data.record || data.records)) return res.status(200).json(data);
    if (answer.status === 404 && data.error) return res.status(404).json({ error: data.error });
    console.error('n8n answered', answer.status, data.message ?? '');
  } catch (error) {
    console.error('n8n could not be reached:', error.message);
  }
  return res.status(502).json({ error: 'The system did not answer in time. Wait a minute and try again.' });
}
