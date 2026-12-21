import {test} from 'node:test';
import assert from 'node:assert/strict';
import {activeAlerts} from './alerts.mjs';
const now = Date.parse('2026-12-21T19:30:00Z');
const base = {status:'Active',issued_at:'2026-12-21T19:00:00Z',expires_at:'2026-12-21T20:00:00Z'};
const feed = alerts => ({feed:'noah-storm-scan/receiver-alerts',updated_at:new Date(now).toISOString(),alerts});
test('keeps only active, in-window, non-test alerts', () => {
  const rows = [
    {...base, alert_id:'keep', headline:'Example advisory', alert_level:'Yellow'},
    {...base, status:'scheduled'}, {...base, status:'cancelled'}, {...base, status:'expired'},
    {...base, expires_at:'2026-12-21T19:30:00Z'}, {...base, expires_at:'corrupted'},
    {...base, issued_at:'2026-12-21T19:31:00Z'}, {...base, test:true}, {...base, is_sample:true},
    {...base, alert_id:'NSS-TEST-1'}
  ];
  assert.deepEqual(activeAlerts(feed(rows), now).map(a => a.id), ['keep']);
});
test('accepts a loaded empty feed, rejects loading placeholder and wrong schemas', () => {
  assert.deepEqual(activeAlerts(feed([]), now), []);
  assert.throws(() => activeAlerts({...feed([]), updated_at:''}, now));
  assert.throws(() => activeAlerts({alerts:[]}, now));
});
