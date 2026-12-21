import {createServer} from 'node:http';
import {chromium} from 'playwright';
import {activeAlerts} from './alerts.mjs';

const FEED = 'https://noah-storm-scan.base44.app/feed';
const TTL = 60_000;
const FAILURE_COOLDOWN = 120_000;
const allowedOrigin = process.env.PAGES_ORIGIN || '';
let cached = null, checkedAt = 0, pending, retryAfter = 0;

async function readPublicFeed() {
  const browser = await chromium.launch({headless: true, timeout: 20_000});
  try {
    const page = await browser.newPage();
    const response = await page.goto(FEED, {waitUntil: 'domcontentloaded', timeout: 20_000});
    if (!response?.ok() || new URL(page.url()).origin !== new URL(FEED).origin) {
      throw new Error('NSS feed was not available.');
    }
    // The feed is a rendered page, not an HTTP JSON endpoint.
    await page.waitForFunction(() => {
      const pre = document.querySelector('pre');
      if (!pre) return false;
      try {
        const d = JSON.parse(pre.textContent);
        return d.feed === 'noah-storm-scan/receiver-alerts' &&
          Array.isArray(d.alerts) && Number.isFinite(Date.parse(d.updated_at));
      } catch { return false; }
    }, undefined, {timeout: 20_000});
    return JSON.parse(await page.locator('pre').first().textContent());
  } finally {
    await browser.close();
  }
}

async function loadFeed() {
  if (cached && Date.now() - checkedAt < TTL) return cached;
  if (pending) return pending;
  if (Date.now() < retryAfter) throw new Error('Feed temporarily unavailable.');
  pending = (async () => {
    try {
      const data = await readPublicFeed();
      activeAlerts(data);
      checkedAt = Date.now();
      return cached = data;
    } catch (error) {
      retryAfter = Date.now() + FAILURE_COOLDOWN;
      console.error('NSS feed check failed:', error.message);
      throw error;
    } finally {
      pending = null;
    }
  })();
  return pending;
}

function send(res, status, type, body, headers = {}) {
  res.writeHead(status, {'Content-Type': type, 'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff', ...headers});
  res.end(body);
}

const server = createServer(async (req, res) => {
  if (req.method !== 'GET') return send(res, 405, 'text/plain', 'Use GET', {Allow: 'GET'});
  const path = (req.url || '').split('?')[0];
  if (path === '/api/alerts') {
    const origin = req.headers.origin;
    if (origin && origin !== allowedOrigin) {
      return send(res, 403, 'text/plain', 'Origin not allowed', {Vary:'Origin'});
    }
    const headers = {Vary:'Origin'};
    if (origin) headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Expose-Headers'] = 'Retry-After';
    try {
      const data = await loadFeed();
      return send(res, 200, 'application/json', JSON.stringify({
        checkedAt: new Date(checkedAt).toISOString(), alerts: activeAlerts(data)
      }), headers);
    } catch {
      return send(res, 503, 'application/json', JSON.stringify({
        error: 'NSS feed unavailable. Active alert status cannot be confirmed.'
      }), {...headers, 'Retry-After': String(Math.max(1, Math.ceil((retryAfter - Date.now()) / 1000)))});
    }
  }
  send(res, 404, 'text/plain', 'Not found');
});
const port = Number(process.env.PORT || 8787);
const host = process.env.HOST || '127.0.0.1';
server.listen(port, host, () => console.log('NSS Active Alerts listening at http://' + host + ':' + port));
