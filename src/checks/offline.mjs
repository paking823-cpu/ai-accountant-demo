// The demo with no internet: the Google font is blocked, so the device's own font is used.
import { chrome, FILE, URL1 } from './chrome.mjs';
await chrome(async ({ page }) => {
  for (const [w, h] of [[1280, 860], [700, 900], [390, 844], [330, 640]]) {
    const p = await page(w, h); await p.send('Network.enable'); await p.send('Network.setBlockedURLs', { urls: ['*fonts.googleapis.com*', '*fonts.gstatic.com*'] });
    await p.go(URL1 + '#today'); await p.sleep(300);
    const font = await p.js("document.fonts.size + ' web fonts'");
    const r = JSON.parse(await p.js("import('/src/check-screens.js?' + Date.now()).then(m => m.run({ max: 40 })).then(r => JSON.stringify(r), e => JSON.stringify({ crash: String(e && e.stack || e) }))"));
    console.log(w, font, '| checks', r.checks, 'failed', r.failed, (r.different || []).slice(0, 4), r.crash || '');
    await p.go(FILE); await p.sleep(300); await p.shot('offline-' + w + '-today', true); await p.js("location.hash = '#ahead'"); await p.sleep(300); await p.shot('offline-' + w + '-ahead', true); if (p.errors.length) console.log('errors', p.errors.slice(0, 3));
  }
});
process.exit(0);
