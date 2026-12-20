// Real taps, real keys, reload, downloads, print, opening the file itself, colour contrast.
import { chrome, FILE, URL1, A } from './chrome.mjs';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
let n = 0, bad = 0; const ok = (t, x, got) => { n++; if (!x) { bad++; console.log('FAIL', t, got === undefined ? '' : JSON.stringify(got)); } };
const CONTRAST = `(() => {
  const rgb = c => { const m = c.match(/[\\d.]+/g).map(Number); return { r: m[0], g: m[1], b: m[2], a: m[3] === undefined ? 1 : m[3] }; };
  const over = (f, b) => ({ r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 });
  const lum = c => { const f = x => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }; return .2126 * f(c.r) + .7152 * f(c.g) + .0722 * f(c.b); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const back = e => { const l = []; for (; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c.a) l.push(c); if (c.a === 1) break; } return l.reduceRight((b, c) => over(c, b), rgb(getComputedStyle(document.body).backgroundColor)); };
  const out = {}; let seen = 0;
  const dialog = document.querySelector('dialog[open]');
  for (const e of (dialog || document.body).querySelectorAll('*')) {
    const own = [...e.childNodes].some(c => c.nodeType === 3 && c.data.trim()) || (e.matches('input,select,textarea') && !e.matches('[type=range]')); if (!own || e.closest('option,script,style,noscript,.vh,.skip,.smudge')) continue; const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue; const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none') continue;
    const svg = !!e.closest('svg'), f = rgb(svg ? cs.fill : cs.color); if (svg) f.a *= +cs.fillOpacity; let op = 1; for (let p = e; p; p = p.parentElement) op *= +getComputedStyle(p).opacity; f.a *= op; const b = back(e), size = parseFloat(cs.fontSize), big = size >= 24 || size >= 18.66 && +cs.fontWeight >= 700, c = ratio(over(f, b), b); seen++;
    if (c < (big ? 3 : 4.5)) out[(e.className.baseVal ?? e.className) + ' | ' + (e.textContent || e.value || '').trim().slice(0, 30)] = +c.toFixed(2);
  } return { seen, low: out }; })()`;

await chrome(async ({ page, send }) => {
  // ---------- the file itself, opened by a double click
  const p = await page(390, 844), asked = []; await p.send('Network.enable'); await p.go(FILE); const T = s => p.js(`(document.querySelector(${JSON.stringify(s)})?.innerText || '').replace(/\\s+/g, ' ').trim()`);
  ok('opens from the folder', (await T('.hero .big')) === '\u20b1148,552', await T('.hero .big'));
  ok('title', (await p.js('document.title')) === 'Peso Guard demo');
  await p.tap('.todo button', 0); ok('a tap opens the bill', /^Payment details changed/.test((await T('#detail .note'))), await T('#detail .note'));
  await p.shot('real-1-bill'); await p.tap('#detail [data-do=fake]'); ok('stopped', /Stopped/.test(await T('#toast')), await T('#toast')); await p.tap('#toast button'); ok('undone', /Undone/.test(await T('#toast')), await T('#toast')); await p.tap('[data-to="bills-i1"]'); await p.tap('#detail [data-do=fake]');
  await p.tap('[data-do=tab][data-to=sales]'); await p.tap('#line'); await p.write('sold 3 walk-ins 450'); await p.shot('real-2-ask'); ok('asks which total', /Is that the total/.test(await T('#read')), await T('#read'));
  await p.tap('.read .opt', 1); ok('amount filled', (await p.js("document.querySelector('#eamt').value")) === '1350'); await p.tap('#quick .btn.go'); ok('sale saved', /Sale saved\. Cash is now \u20b1149,902/.test(await T('#toast')), await T('#toast')); await p.shot('real-3-saved');
  await p.reload(); await p.tap('[data-do=tab][data-to=today]'); ok('kept after a reload', (await T('.hero .big')) === '\u20b1149,902' && /28,500/.test(await T('.saved')), [await T('.hero .big'), await T('.saved')]);
  // typing with keys
  await p.tap('[data-do=tab][data-to=sales]'); await p.tap('#line'); await p.write('spent 450 ice'); await p.key('Enter', 'Enter', 13, '\r'); ok('Enter saves', /Cost saved/.test(await T('#toast')), await T('#toast')); ok('ready for the next line', (await p.js('document.activeElement.id')) === 'line'); await p.write('refund 500'); await p.key('Enter', 'Enter', 13, '\r'); ok('Enter never saves a guess', /Choose what this is/.test(await T('#lineerr')) && (await p.js('document.activeElement.id')) === 'ekind', await T('#lineerr')); await p.shot('real-4-choose');
  // a box lights up its place on the paper
  await p.tap('[data-do=tab][data-to=bills]'); await p.tap('[data-to="bills-i3"]'); await p.tap('#bform [name=amt]'); ok('the total lights up', (await p.js("document.querySelector('.paper mark.on')?.dataset.f")) === 'amt'); await p.tap('#bform [name=sup]'); ok('then the name', (await p.js("document.querySelector('.paper mark.on')?.dataset.f")) === 'sup'); await p.shot('real-5-paper');
  await p.tap('.back'); ok('back to the list', (await p.js("document.querySelector('#detail').classList.contains('open')")) === false && (await p.js('document.activeElement.dataset.to')) === 'bills-i3', await p.js('document.activeElement.outerHTML.slice(0, 80)'));
  // windows and keys
  await p.tap('.ask'); ok('window opens', await p.js("document.querySelector('#dlg').open")); for (let i = 0; i < 12; i++) await p.key('Tab', 'Tab', 9); ok('Tab stays in the window', await p.js("document.querySelector('#dlg').contains(document.activeElement) || document.activeElement === document.body"), await p.js('document.activeElement.outerHTML.slice(0, 90)')); await p.key('Escape', 'Escape', 27); ok('Escape closes it', !(await p.js("document.querySelector('#dlg').open"))); ok('focus goes back', (await p.js('document.activeElement.className')) === 'ask');
  await p.tap('[data-do=tab][data-to=sales]'); await p.js("document.querySelector('#daychart').focus()"); await p.key('ArrowLeft', 'ArrowLeft', 37); await p.key('ArrowLeft', 'ArrowLeft', 37); ok('arrow keys move on the chart', /19 December/.test(await T('.tip')), await T('.tip')); ok('no errors', !p.errors.length, p.errors);
  // phone Back button
  await p.tap('[data-do=tab][data-to=bills]'); await p.tap('[data-to="bills-i4"]'); await p.js('history.back()'); await p.sleep(300); ok('Back closes the bill', !(await p.js("document.querySelector('#detail').classList.contains('open')"))); await p.tap('.ask'); await p.js('history.back()'); await p.sleep(300); ok('Back closes a window', !(await p.js("document.querySelector('#dlg').open")));

  // ---------- downloads and print, on a laptop
  const q = await page(1280, 860), dir = A + 'downloads-' + Date.now(); mkdirSync(dir); await send('Browser.setDownloadBehavior', { behavior: 'allow', browserContextId: q.browserContextId, downloadPath: dir }); const hits = []; await q.send('Network.enable');
  await q.go(FILE + '#reports'); for (let i = 0; i < 3; i++) { await q.tap('[data-do=file]', i); await q.sleep(500); }
  const files = readdirSync(dir).sort(); ok('three files came down', files.length === 3 && files.every(f => /^sample-gym-.*\.csv$/.test(f)), files); for (const f of files) { const t = readFileSync(dir + '/' + f, 'utf8'); ok(f + ' is filled', t.split('\r\n').length > 3 && t.charCodeAt(0) === 0xfeff, t.slice(0, 60)); console.log('  ', f, t.split('\r\n').length - 2, 'rows:', t.split('\r\n')[0].slice(1, 110)); }
  const pdf = await q.send('Page.printToPDF', { printBackground: false, paperWidth: 8.27, paperHeight: 11.69 }); writeFileSync(A + 'shots/print.pdf', Buffer.from(pdf.data, 'base64')); ok('print makes a page', pdf.data.length > 8000);
  ok('no errors on the laptop', !q.errors.length, q.errors);

  // ---------- colours you can read, light and dark
  for (const dark of [false, true]) for (const [w, h] of [[1280, 860], [390, 844]]) {
    const c = await page(w, h, { dark }); await c.go(URL1 + '#today'); let seen = 0; const low = {};
    const look = async where => { const r = await c.js(CONTRAST); seen += r.seen; for (const [x, v] of Object.entries(r.low)) low[where + ' > ' + x] = v; };
    for (const t of ['today', 'bills', 'bills-i1', 'bills-i2', 'bills-i3', 'bills-i4', 'bills-i5', 'bills-i6', 'bills-missing', 'sales', 'ahead', 'reports']) { await c.js(`location.hash = '${t}'`); await c.sleep(120); await look(t); }
    await c.js("location.hash = 'sales'"); await c.sleep(120); for (const l of ['sold 3500 gcash', 'sold 3 walk-ins 450', 'refund 500', 'sold']) { await c.js(`(() => { const x = document.querySelector('#line'); x.value = ${JSON.stringify(l)}; x.dispatchEvent(new Event('input', { bubbles: true })); if (${JSON.stringify(l)} !== 'sold') document.querySelector('#quick').requestSubmit(); })()`); await c.sleep(100); await look('sales "' + l + '"'); }
    for (const [name, x] of [['ask', "document.querySelector('.ask').click(); document.querySelector('[data-do=q]').click()"], ['businesses', "document.querySelector('.who').click()"], ['about', "document.querySelector('.strip button').click()"], ['why', "location.hash = 'today'; document.querySelector('.why').click()"]]) { await c.js(x); await c.sleep(120); await look(name); await c.js("document.querySelector('#dlg').close()"); }
    ok(`${dark ? 'dark' : 'light'} ${w}: all text is readable`, !Object.keys(low).length, low); console.log(`   ${dark ? 'dark' : 'light'} ${w}px: ${seen} pieces of text measured`);
  }
});
console.log(bad ? `${bad} of ${n} real checks FAILED` : `All ${n} real checks passed`); process.exit(0);
