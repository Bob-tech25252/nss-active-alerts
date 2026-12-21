const text = v => typeof v === 'string' ? v.trim() : '';
export function activeAlerts(feed, now = Date.now()) {
  if (feed?.feed !== 'noah-storm-scan/receiver-alerts' ||
      !Array.isArray(feed.alerts) || !Number.isFinite(Date.parse(feed.updated_at))) {
    throw new Error('NSS feed did not finish loading or changed format.');
  }
  const result = [];
  for (const a of feed.alerts) {
    if (text(a?.status).toLowerCase() !== 'active' || a.test === true ||
        a.is_sample === true || /^NSS-TEST-/i.test(text(a.alert_id))) continue;
    const start = Date.parse(a.issued_at);
    const end = Date.parse(a.expires_at);
    // Do not show future or expired alerts, even if the status has not caught up.
    if ((text(a.issued_at) && (!Number.isFinite(start) || start > now)) ||
        (text(a.expires_at) && (!Number.isFinite(end) || end <= now))) continue;
    result.push({
      id: text(a.source_warning_id) || text(a.alert_id),
      level: text(a.alert_level).toUpperCase(),
      headline: text(a.headline) || text(a.warning_type) || 'NSS weather alert',
      location: Array.isArray(a.affected_locations)
        ? a.affected_locations.map(text).filter(Boolean).join(', ') || text(a.location)
        : text(a.location),
      message: text(a.message),
      expiresAt: Number.isFinite(end) ? new Date(end).toISOString() : null
    });
  }
  const rank = {RED: 4, ORANGE: 3, YELLOW: 2, GREEN: 1};
  return result.sort((a, b) => (rank[b.level] || 0) - (rank[a.level] || 0));
}
