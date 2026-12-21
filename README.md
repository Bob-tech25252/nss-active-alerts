# NSS Active Alerts on GitHub Pages

Upload this folder's contents to a dedicated repository. In **Settings → Pages**, choose **Deploy from a branch**, then **main /docs**. The page is static and not connected until you configure the HTTPS bridge.

## Bridge
The Base44 /feed URL renders its JSON in the browser. GitHub Pages cannot run the bridge, and GitHub Actions cannot schedule reads three seconds apart. Run the included Node bridge on your PC or a host that supports Playwright Chromium. It only reads the public NSS page and returns stripped-down active alert records, never credentials or raw polygons.

In a Windows Command Prompt:
```
cd bridge
npm install
npx playwright install chromium
set PAGES_ORIGIN=https://bob-tech25252.github.io
npm start
```

Use just the Pages **origin** (no repo path or trailing slash), or your actual custom domain instead. The bridge listens on 127.0.0.1:8787 by default. For a public site, route an HTTPS hostname you control to this service with your HTTPS reverse proxy or tunnel. On a host with its own HTTPS router, bind as directed by that host using HOST and PORT. Expose only this separate bridge, not your NSS admin or Outlook sender. No Base44 credentials are needed. Edit docs/config.js to point at https://your-bridge-host/api/alerts. A public GitHub Pages page and reachable bridge display only the public feed's filtered data.

## Refresh
The page checks the shared bridge every **3 seconds** while visible. The bridge reads Base44 at most **once per minute** across all visitors and backs off on failures. The UI shows the actual upstream check time. New Base44 alerts can therefore take about a minute plus load time to appear. A true three-second upstream target needs a push or lightweight JSON feed that can support that cadence; this ZIP does not promise three-second delivery from Base44.

Expired, cancelled, upcoming and flagged test/sample rows are hidden. If a request fails, the page shows that alert status is unavailable, not an all-clear. Run npm test from bridge to test the filter.
