// Presses every button at four widths, in light and dark.
import { chrome, URL1 } from './chrome.mjs';
await chrome(async ({ page }) => {
  const sizes = process.argv[2] ? [process.argv[2].split('x').map(Number)] : [[1280, 860], [700, 900], [390, 844], [330, 640]];
  await Promise.all(sizes.map(async ([w, h], i) => {
    const p = await page(w, h, { dark: i === 2 }); const t = Date.now(); await p.go(URL1 + '#today');
    const r = await p.js("import('/src/check-screens.js?' + Date.now()).then(m => m.run({ max: 40 })).then(r => JSON.stringify(r), e => JSON.stringify({ crash: String(e && e.stack || e) }))");
    const x = JSON.parse(r); if (i) delete x.notes; console.log(w + 'x' + h, Math.round((Date.now() - t) / 1000) + 's', JSON.stringify(x, null, 1)); if (p.errors.length) console.log('  page errors:', [...new Set(p.errors)].slice(0, 10));
  }));
});
process.exit(0);
