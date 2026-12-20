// A private headless Chrome with its own empty profile. Always closed at the end.
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
const ROOT = new URL('../../', import.meta.url); // the ai-accountant-demo folder
export const A = mkdtempSync(tmpdir() + '/peso-guard-checks-') + '/'; mkdirSync(A + 'shots'); // pictures and the empty profile go here
export const FILE = new URL('AI%20Accountant%20Demo.html', ROOT).href;
// a small server for this folder only. It stops when the script ends.
const server = createServer(async (q, r) => { try { const u = new URL('.' + q.url.split('?')[0], ROOT); if (!u.href.startsWith(ROOT.href)) throw 0; const b = await readFile(fileURLToPath(u)); r.writeHead(200, { 'content-type': /js$/.test(u.pathname) ? 'text/javascript' : /html$/.test(u.pathname) ? 'text/html; charset=utf-8' : 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
export const URL1 = `http://127.0.0.1:${server.address().port}/AI%20Accountant%20Demo.html`;
export async function chrome(work) {
  const dir = mkdtempSync(A + 'chrome-profile-');
  const p = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + dir, '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-sync', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const stop = () => { try { p.kill('SIGTERM'); } catch { } }; process.on('exit', stop); process.on('SIGINT', () => process.exit(1)); process.on('SIGTERM', () => process.exit(1));
  const url = await new Promise((ok, no) => { let b = ''; p.stderr.on('data', d => { b += d; const m = b.match(/DevTools listening on (ws:\S+)/); if (m) ok(m[1]); }); setTimeout(() => no(new Error('Chrome did not start: ' + b.slice(-400))), 25000); });
  const ws = new WebSocket(url); await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  let id = 0; const wait = {}, hear = [];
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { const w = wait[m.id]; delete wait[m.id]; m.error ? w.no(new Error(m.error.message)) : w.ok(m.result); } else hear.forEach(f => f(m)); };
  const send = (method, params = {}, sessionId) => new Promise((ok, no) => { const n = ++id; wait[n] = { ok, no }; ws.send(JSON.stringify({ id: n, method, params, sessionId })); });
  const page = async (w, h, { dark = false, scale = 1 } = {}) => {
    const { browserContextId } = await send('Target.createBrowserContext'), { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId }), { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const s = (m, x) => send(m, x, sessionId), errors = [];
    hear.push(m => { if (m.sessionId !== sessionId) return; if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('console: ' + m.params.args.map(a => a.value || a.description).join(' ')); });
    await s('Page.enable'); await s('Runtime.enable'); await s('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: scale, mobile: w < 700 }); await s('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }] });
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const me = {
      errors, send: s, sleep, browserContextId,
      async go(u) { const done = new Promise(r => { const f = m => { if (m.sessionId === sessionId && m.method === 'Page.loadEventFired') { hear.splice(hear.indexOf(f), 1); r(); } }; hear.push(f); }); await s('Page.navigate', { url: u }); await Promise.race([done, sleep(8000)]); await sleep(400); },
      async reload() { const done = new Promise(r => { const f = m => { if (m.sessionId === sessionId && m.method === 'Page.loadEventFired') { hear.splice(hear.indexOf(f), 1); r(); } }; hear.push(f); }); await s('Page.reload'); await Promise.race([done, sleep(8000)]); await sleep(400); },
      async js(x) { const r = await s('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; },
      async shot(name, full) { const r = await s('Page.captureScreenshot', { format: 'jpeg', quality: 80, captureBeyondViewport: !!full, ...(full ? { clip: { x: 0, y: 0, width: w, height: Math.min(6000, await me.js('document.documentElement.scrollHeight')), scale: 1 } } : {}) }); writeFileSync(A + 'shots/' + name + '.jpg', Buffer.from(r.data, 'base64')); return A + 'shots/' + name + '.jpg'; },
      async at(sel, i = 0) { const r = await me.js(`(() => { const e = [...document.querySelectorAll(${JSON.stringify(sel)})][${i}]; if (!e) return null; e.scrollIntoView({ block: 'center', behavior: 'instant' }); const b = e.getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2, top = document.elementFromPoint(x, y); return { x, y, clear: !!top && (e === top || e.contains(top) || top.contains(e)), top: top && top.outerHTML.slice(0, 90) }; })()`); if (!r) throw new Error('not found: ' + sel); return r; },
      async tap(sel, i) { const p = await me.at(sel, i); if (!p.clear) errors.push('covered: ' + sel + ' by ' + p.top); for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await s('Input.dispatchMouseEvent', { type, x: p.x, y: p.y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: 1 }); await sleep(120); },
      async key(k, code, vk, text, mod = 0) { await s('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', key: k, code, windowsVirtualKeyCode: vk, text, modifiers: mod }); await s('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk, modifiers: mod }); await sleep(60); },
      async write(t) { await s('Input.insertText', { text: t }); await sleep(80); }
    };
    return me;
  };
  try { return await work({ page, send, dir }); } finally { try { await send('Browser.close'); } catch { } ws.close(); await new Promise(r => setTimeout(r, 400)); stop(); }
}
