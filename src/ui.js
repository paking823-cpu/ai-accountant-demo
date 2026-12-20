'use strict';
// Screens, charts and buttons. Every number on screen comes from engine.js.

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const phone = matchMedia('(max-width: 899px)');
const amtOf = x => x.amt, whole = c => peso(Math.round(c / 100) * 100), cap = s => s[0].toUpperCase() + s.slice(1);

const IC = {
  shield: '<path d="M12 3l8 3v6c0 5-3.4 8-8 9-4.6-1-8-4-8-9V6z"/><path d="M12 8v4.5M12 16v.01"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M4 16V6a2 2 0 0 1 2-2h10"/>',
  up: '<path d="M5 17l6-6 3 3 6-7M14 7h6v6"/>', eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', check: '<path d="M4 12.5l5.5 5.5L20 6.5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>', people: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.5-4 3-6 6.5-6s6 2 6.5 6M16 5a3.5 3.5 0 0 1 0 6.5M18 14.5c2 .8 3.200 2.600 3.5 5.5"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', left: '<path d="M15 5l-7 7 7 7"/>', down: '<path d="M6 9l6 6 6-6"/>',
  stop: '<circle cx="12" cy="12" r="9"/><path d="M6 6l12 12"/>', plus: '<path d="M12 5v14M5 12h14"/>', save: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>', print: '<path d="M7 9V4h10v5M7 17H4v-8h16v8h-3"/><rect x="7" y="14" width="10" height="6"/>', talk: '<path d="M4 5h16v11H10l-5 4v-4H4z"/>'
};
const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;

// ---------- what is kept on this device ----------
const KEY = 'ai-accountant-demo-2';
const fresh = () => ({ v: 2, cur: 'gym', biz: { gym: { type: 'gym', name: TYPES.gym.name, log: [] }, cafe: { type: 'cafe', name: TYPES.cafe.name, log: [] } } });
let S = fresh(), canSave = true;
try {
  const x = JSON.parse(localStorage.getItem(KEY));
  if (x && x.v === 2 && x.biz && x.biz[x.cur]) { Object.values(x.biz).forEach(b => { if (!TYPES[b.type] || !Array.isArray(b.log)) throw 0; derive(b); }); S = x; }
} catch { S = fresh(); }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); canSave = true; } catch { canSave = false; } };
const B = () => S.biz[S.cur];

let k, f, tab = 'today', U;                  // books, forecast, screen, and what is being tried out
const clean = () => { U = { open: null, month: NOW, mult: 1, grow: 0, extra: 0, draw: null, buy: null, line: '', said: -1, pick: null }; };
clean();
const buyNow = () => U.buy || (U.buy = { item: k.t.buy.item, price: String(k.t.buy.price), times: 1, mine: false });
const slug = s => (s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'my-business').slice(0, 30);
const HOW = { cash: 'Cash', gcash: 'GCash', bank: 'Bank', credit: 'Not paid yet' };
const kinds = () => [...new Set([...k.cats.map(c => c.cat), 'Other costs'])];
const opts = (list, on) => list.map(x => { const [v, t] = Array.isArray(x) ? x : [x, x]; return `<option value="${h(v)}"${v === on ? ' selected' : ''}>${h(t)}</option>`; }).join('');
const seg = (label, name, list, on) => `<div class="seg" role="group" aria-label="${h(label)}">${list.map(([v, t]) => `<button type="button" data-do="${name}" data-v="${h(v)}" aria-pressed="${String(v) === String(on)}">${h(t)}</button>`).join('')}</div>`;
const why = (key, text, cls = '') => `<button type="button" class="why ${cls}" data-do="why" data-k="${h(key)}" title="See what makes up this number">${text}</button>`;

// ---------- charts ----------
const compact = c => { const p = Math.abs(c) / 100; return (c < 0 ? '\u2212' : '') + '\u20b1' + (p >= 1e6 ? +(p / 1e6).toFixed(1) + 'M' : p >= 1000 ? +(p / 1000).toFixed(1) + 'K' : Math.round(p)); };
const nice = x => { const p = 10 ** Math.floor(Math.log10(x)), m = x / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p; };
function scale(values, rows) {
  let lo = Math.min(0, ...values), hi = Math.max(0, ...values); if (hi === lo) hi = 1e6;
  const st = nice((hi - lo) / rows); lo = Math.floor(lo / st + 1e-9) * st; hi = Math.ceil(hi / st - 1e-9) * st;
  return { lo, hi, ticks: Array.from({ length: Math.round((hi - lo) / st) + 1 }, (_, i) => lo + i * st) };
}
const esc = h;
// Lines over time. Solid is what happened, dashes are what is expected.
function drawLines(svg, c) {
  const W = svg.clientWidth || 320, H = c.h, L = 50, R = c.right || 14, T = 22, Bm = 28;
  const { lo, hi, ticks } = scale([...c.series.flatMap(s => s.vals), ...(c.ref ? [c.ref.v] : [])], c.rows || 4);
  const X = i => L + (W - L - R) * i / Math.max(1, c.n - 1), Y = v => T + (H - T - Bm) * (1 - (v - lo) / (hi - lo));
  const path = (vals, a, b) => vals.slice(a, b + 1).map((v, i) => (i ? 'L' : 'M') + X(a + i).toFixed(1) + ' ' + Y(v).toFixed(1)).join('');
  let o = ticks.map(v => `<line class="grid" x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${compact(v)}</text>`).join('');
  o += c.ticks.map(t => `<text x="${X(t.i)}" y="${H - 8}" text-anchor="${t.a || 'middle'}">${esc(t.t)}</text>`).join('');
  if (c.ref) o += `<line class="ref" style="${c.ref.color ? 'stroke:' + c.ref.color : ''}" x1="${L}" x2="${W - R}" y1="${Y(c.ref.v)}" y2="${Y(c.ref.v)}"/>`;
  for (const s of c.series) {
    const cut = s.cut ?? c.n - 1;
    if (cut > 0) o += `<path class="ln" style="stroke:${s.color}" d="${path(s.vals, 0, cut)}"/>`;
    if (cut < c.n - 1) o += `<path class="ln" style="stroke:${s.color}" stroke-dasharray="1.5 6" d="${path(s.vals, cut, c.n - 1)}"/>`;
    if (s.end) o += `<circle cx="${X(c.n - 1)}" cy="${Y(s.vals.at(-1))}" r="4.5" style="fill:${s.color};stroke:var(--bg);stroke-width:2"/>`;
  }
  for (const m of c.marks || []) {
    const x = X(m.i), w = m.t.length * 7.4, gap = c.ref && m.below ? Y(c.ref.v) - Y(m.v) : 0;
    m.dy = m.below ? 24 : -14; m.at = 'middle'; m.x = Math.min(Math.max(x, L + w / 2), W - 4 - w / 2);
    if (gap > 6 && gap < 33) { const right = x + 13 + m.t.length * 6.4 < W - 2; m.at = right ? 'start' : 'end'; m.x = right ? x + 13 : x - 13; m.dy = Math.min(5, gap - 5); } // no room under the dot, so its name goes beside it
    m.a = m.at === 'start' ? m.x : m.at === 'end' ? m.x - w : m.x - w / 2; m.b = m.a + w;
  }
  if (c.ref) { // its name goes where the lines leave the most room
    const w = c.ref.t.length * 7.4, y = Y(c.ref.v), room = [[L + 6, 17], [W - R - 6 - w, 17], [L + 6, -8], [W - R - 6 - w, -8]].filter(s => y + s[1] < H - Bm + 4).map(([x, up]) => ({ x, up, gap: Math.min(...c.series.flatMap(s => s.vals.map((v, i) => X(i) > x - 10 && X(i) < x + w + 10 ? Math.abs(Y(v) - (y + up - 4)) : 999)), ...(c.marks || []).map(m => m.a < x + w + 8 && m.b > x - 8 ? Math.abs(Y(m.v) + m.dy - (y + up)) : 999)) }));
    const s = room.find(s => s.gap > 15) || room.sort((a, b) => b.gap - a.gap)[0];
    o += `<text class="strong" x="${s.x}" y="${y + s.up}">${esc(c.ref.t)}</text>`;
  }
  // names at the line ends, pushed apart so they never overlap
  const ends = c.series.filter(s => s.end).map(s => ({ s, y: Y(s.vals.at(-1)) })).sort((a, b) => a.y - b.y);
  ends.forEach((e, i) => { if (i) e.y = Math.max(e.y, ends[i - 1].y + 17); });
  o += ends.map(e => `<text class="strong" x="${W - R + 9}" y="${e.y + 4}">${esc(e.s.end)}</text>`).join('');
  for (const m of c.marks || []) {
    const x = X(m.i), y = Y(m.v);
    o += `<circle cx="${x}" cy="${y}" r="6" style="fill:${m.fill};stroke:${m.ring};stroke-width:3"/><text class="strong" x="${m.x}" y="${y + m.dy}" text-anchor="${m.at}">${esc(m.t)}</text>`;
  }
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('height', H);
  svg.innerHTML = o + '<g class="live"></g>';
  hover(svg, c.n, X, i => ({ html: c.tip(i), dots: c.series.map(s => [X(i), Y(s.vals[i]), s.color]), top: T, bottom: H - Bm }), p => (p - L) / (W - L - R) * (c.n - 1), W);
}
// One bar per day, with the line each day has to reach.
function drawBars(svg, c) {
  const W = svg.clientWidth || 320, H = c.h, L = 50, R = 10, T = 14, Bm = 44, n = c.vals.length;
  const { lo, hi, ticks } = scale([...c.vals, c.ref.v], 4), Y = v => T + (H - T - Bm) * (1 - (v - lo) / (hi - lo));
  const slot = (W - L - R) / n, w = Math.min(24, slot - 4), X = i => L + slot * (i + .5);
  let o = ticks.map(v => `<line class="grid" x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${compact(v)}</text>`).join('');
  o += c.vals.map((v, i) => { const y = Y(v), b = Y(0), r = Math.min(4, (b - y) / 2); return v > 0 ? `<path style="fill:var(--sales)" d="M${X(i) - w / 2} ${b}V${y + r}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}V${b}z"/>` : ''; }).join('');
  o += c.names.map((t, i) => slot < 34 && (n - 1 - i) % 2 ? '' : `<text x="${X(i)}" y="${H - 26}" text-anchor="middle">${t[0]}</text><text x="${X(i)}" y="${H - 9}" text-anchor="middle">${t[1]}</text>`).join('');
  if (c.ref.v) o += `<line class="ref" x1="${L}" x2="${W - R}" y1="${Y(c.ref.v)}" y2="${Y(c.ref.v)}"/>`;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('height', H);
  svg.innerHTML = o + '<g class="live"></g>';
  hover(svg, n, X, i => ({ html: c.tip(i), dots: [], top: T, bottom: H - Bm }), p => (p - L) / slot - .5, W);
}
function hover(svg, n, X, at, inverse, W) {
  const box = svg.parentElement, live = $('.live', svg); let tip = $('.tip', box), cur = n - 1;
  if (!tip) { tip = document.createElement('div'); tip.className = 'tip'; tip.hidden = true; box.append(tip); }
  const show = i => {
    cur = Math.max(0, Math.min(n - 1, i)); const a = at(cur), x = X(cur);
    live.innerHTML = `<line class="cross" x1="${x}" x2="${x}" y1="${a.top}" y2="${a.bottom}"/>` + a.dots.map(d => `<circle cx="${d[0]}" cy="${d[1]}" r="5" style="fill:${d[2]};stroke:var(--bg);stroke-width:2"/>`).join('');
    tip.innerHTML = a.html; tip.hidden = false;
    const w = tip.offsetWidth, left = x + 14 + w > W ? x - 14 - w : x + 14; tip.style.left = Math.max(0, Math.min(W - w, left)) + 'px'; tip.style.top = a.top + 'px';
  };
  const hide = () => { tip.hidden = true; live.innerHTML = ''; };
  svg.onpointermove = svg.onpointerdown = e => { const r = svg.getBoundingClientRect(); show(Math.round(inverse((e.clientX - r.left) * W / r.width))); };
  svg.onpointerleave = hide; svg.onblur = hide;
  svg.onkeydown = e => { const d = { ArrowLeft: -1, ArrowRight: 1, Home: -n, End: n }[e.key]; if (d) { e.preventDefault(); show(tip.hidden ? (d < 0 ? n - 1 : 0) : cur + d); } else if (e.key === 'Escape') hide(); };
}
let drawers = [], wide;
const chartRO = new ResizeObserver(es => es.forEach(e => { const d = drawers.find(x => x.svg === e.target); if (d && e.target.isConnected && d.w !== e.target.clientWidth) { d.w = e.target.clientWidth; d.run(); } }));
function chart(id, run) { const svg = document.getElementById(id); if (!svg) return; drawers = drawers.filter(x => x.svg !== svg && x.svg.isConnected); drawers.push({ svg, w: svg.clientWidth, run: () => run(svg) }); run(svg); chartRO.observe(svg); }
const plot = (id, label) => `<div class="chart"><svg class="plot" id="${id}" role="img" tabindex="0" aria-label="${h(label)}"></svg></div>`;
const table = (heads, rows, name = 'Show as a table') => `<details class="tbl"><summary>${name}</summary><div class="scroll"><table class="t"><thead><tr>${heads.map((x, i) => `<th${i ? ' class="n"' : ''} scope="col">${h(x)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((x, i) => i ? `<td class="n">${h(x)}</td>` : `<th scope="row">${h(x)}</th>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;

// ---------- what needs the owner ----------
const said = i => {
  if (i.flag === 'held') return V.held({ sup: i.sup, old: i.oldpay, now: i.payto, amt: peso(i.amt * 100) });
  if (i.flag === 'dup') return V.dup({ sup: i.sup, no: i.no, d: day(i.d), amt: peso(i.amt * 100) });
  if (i.flag === 'up') return V.up({ what: i.what, old: peso(i.old * 100), now: peso(i.lines[0][2] * 100), q: i.perMonth, unit: i.unit, more: peso(rise(i)) });
  if (i.flag === 'unclear') return V.unclear({ a: peso(i.amt * 100), b: peso(i.alt * 100) });
};
const toPay = i => (i.agreed || i.amt) * 100; // the old price, once the supplier agrees to keep it
const rise = i => (i.lines[0][2] - i.old) * i.perMonth * 100;
const missing = () => { const m = k.t.missing; return m && !k.costsIn(NOW, m.cat) ? { ...m, amt: k.cats.find(c => c.cat === m.cat).usual } : null; };
const late = () => k.debts.filter(d => d.due < TODAY);
const box = (...st) => k.inbox.filter(i => st.includes(i.st));
const TONE = { held: ['r', 'shield', 'Check before you pay'], dup: ['a', 'copy', 'Sent twice'], up: ['a', 'up', 'Price went up'], unclear: ['a', 'eye', 'Hard to read'], ready: ['g', 'check', 'Ready to approve'], ok: ['g', 'check', 'In your books'], fake: ['r', 'stop', 'Stopped: fake'], dropped: ['m', 'stop', 'Copy removed'], skip: ['m', 'mail', 'Not a bill'], missing: ['a', 'clock', 'Has not come'] };
const tag = st => { const [c, i, t] = TONE[st]; return `<span class="tag ${c}">${ic(i)}${t}</span>`; };

function needs() {
  const out = [], m = missing(), l = late(), r = box('ready');
  const add = (st, [t, p], amt, small, go) => out.push({ st, t, p, amt, small, go });
  box('held').forEach(i => add('held', said(i), peso(i.amt * 100), 'on hold', 'bills-' + i.id));
  if (m) add('missing', V.missing({ word: m.word, by: m.by, amt: about(m.amt) }), about(m.amt), 'expected', 'bills-missing');
  box('dup').forEach(i => add('dup', said(i), peso(i.amt * 100), 'already in books', 'bills-' + i.id));
  box('up').forEach(i => add('up', said(i), peso(rise(i)), 'more a month', 'bills-' + i.id));
  box('unclear').forEach(i => add('unclear', said(i), '', '', 'bills-' + i.id));
  if (l.length) add('late', V.late({ n: new Set(l.map(x => x.who)).size, amt: peso(sum(l, x => x.left)), who: l[0].who, days: T0 - dn(l[0].due) }), peso(sum(l, x => x.left)), 'owed to you', 'sales');
  if (r.length) add('ready', V.ready({ n: r.length, amt: peso(sum(r, toPay)) }), peso(sum(r, toPay)), 'to approve', 'bills-' + r[0].id);
  return out;
}

// ---------- screens ----------
const views = {
  today() {
    const n = needs(), low = lowest(f.days, T0, dn('2027-01-31')), d = f.months[0], empty = !k.sales.length && !k.bills.length;
    const from = dn('2026-12-01'), past = Array.from({ length: T0 - from + 1 }, (_, i) => k.cashAt(ds(from + i))), next = f.days.slice(1, dn('2027-01-31') - T0 + 1).map(x => x.cash), vals = [...past, ...next];
    const rest = d.costs - k.costsIn(NOW), est = Object.entries(d.est).sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0].toLowerCase());
    const bars = k.cats.map(c => ({ c: c.cat, had: k.costsIn(NOW, c.cat), soon: d.est[c.cat] || 0, usual: c.usual })).filter(x => x.had + x.soon > 0).sort((a, b) => b.had + b.soon - a.had - a.soon), top = Math.max(1, ...bars.map(x => x.had + x.soon));
    const stopped = sum(k.stopped, amtOf), wait = sum(box('held', 'dup'), i => i.amt) * 100, ups = sum(box('up'), rise), kept = sum(k.kept, amtOf);
    return {
      html: `<section class="hero"><div class="wrap two">
        <div><h1 id="title" tabindex="-1">Cash today ${why('cash', peso(k.cash), 'big')}</h1>
          <p class="say">${h(V.morning({ empty, when: ds(low.n), low: low.cash, cushion: k.cushion }))}</p>
          ${low.n > T0 && !empty ? `<button type="button" class="hlnk" data-do="why" data-k="low">Why ${day(ds(low.n))}?</button>` : ''}</div>
        <figure><figcaption class="small" style="margin-bottom:4px">Your cash each day. Solid is what happened, dots are what is expected.</figcaption>${plot('cashchart', `Cash from 1 December to 31 January. Today ${peso(k.cash)}. Lowest ahead about ${about(low.cash)} on ${day(ds(low.n))}.`)}</figure>
      </div></section>
      <section class="band"><div class="wrap two">
        <div><h2>Needs your attention today</h2>${n.length ? `<ul class="todo">${n.map(x => { const [c, i] = x.st === 'late' ? ['b', 'people'] : TONE[x.st]; return `<li><button type="button" data-do="go" data-to="${x.go}"><span class="dot ${c}">${ic(i)}</span><span><strong>${h(x.t)}</strong><p>${h(x.p)}</p></span><span class="amt">${x.amt}<small>${x.small}</small></span></button></li>`; }).join('')}</ul>` : `<p style="margin-top:12px;font-size:18px">${h(V.clear)}</p>`}</div>
        <div><h2>December so far</h2><dl class="sums" style="margin-top:8px"><div><dt>Sales</dt><dd>${why('sales', peso(k.salesIn(NOW)))}</dd></div><div><dt>Costs</dt><dd>${why('costs', peso(k.costsIn(NOW)))}</dd></div><div><dt>Profit so far</dt><dd>${why('profit', peso(k.salesIn(NOW) - k.costsIn(NOW)))}</dd></div></dl>
          <div class="endof"><p>Likely profit by 31 December</p>${why('end', about(d.profit), 'num')}<p class="mut">${rest > 0 ? `About ${about(rest)} of costs are still coming, mostly ${h(est.join(', ').replace(/, ([^,]*)$/, ' and $1'))}.` : 'No more costs are expected this month.'}</p></div>
          <dl class="sums" style="margin-top:20px"><div><dt>Bills to pay</dt><dd>${why('unpaid', peso(sum(k.unpaid, x => x.left)))}</dd></div><div><dt>Customers owe you</dt><dd>${why('owed', peso(sum(k.debts, x => x.left)))}</dd></div></dl></div>
      </div></section>
      <section class="saved band"><div class="wrap"><h2>What it caught this month</h2><dl>
        <div><dt>Stopped before you paid</dt><dd>${why('stopped', peso(stopped))}</dd></div><div><dt>Waiting for your answer</dt><dd>${why('waiting', peso(wait))}</dd></div><div><dt>${kept ? 'Old price kept' : 'Price rises to question'}</dt><dd>${peso(kept || ups)}${kept || ups ? ' <span style="font-size:16px;font-weight:600;letter-spacing:0">a month</span>' : ''}</dd></div><div><dt>This app</dt><dd>${peso(FEE * 100)} <span style="font-size:16px;font-weight:600;letter-spacing:0">a month</span></dd></div></dl></div></section>
      ${bars.length ? `<section class="band"><div class="wrap"><h2>Where December’s money goes</h2><div class="key" style="margin-top:10px"><span><i class="box" style="--c:var(--costs)"></i>In your books</span><span><i class="box soft" style="--c:var(--costs)"></i>Still expected</span></div>
        <ul class="bars">${bars.map(x => { const t = x.had + x.soon, over = x.had - x.usual; return `<li><span class="lab">${h(x.c)}${over > 2e4 && over > x.usual * .05 && x.usual ? `<small>${peso(over)} above usual</small>` : ''}</span><button type="button" class="run" data-do="why" data-k="cost:${h(x.c)}" aria-label="${h(x.c)}: ${peso(x.had)} in your books, about ${about(x.soon)} still expected">${x.had ? `<u style="width:${(x.had / top * 68).toFixed(2)}%"></u>` : ''}${x.soon ? `<u class="later" style="width:${(x.soon / top * 68).toFixed(2)}%"></u>` : ''}<span>${x.soon ? about(t) : peso(t)}</span></button></li>`; }).join('')}</ul></div></section>` : ''}`,
      after() {
        const ti = T0 - from, li = low.n - from, date = i => ds(from + i), same = li === ti;
        chart('cashchart', s => drawLines(s, { n: vals.length, rows: 5, h: phone.matches ? 200 : 290, series: [{ vals, cut: ti, color: '#fff' }], ref: k.cushion ? { v: k.cushion, t: 'Your cushion ' + peso(k.cushion) } : null,
          ticks: [{ i: 0, t: '1 Dec', a: 'start' }, { i: ti, t: '20 Dec' }, ...(s.clientWidth > 430 ? [{ i: 42, t: '12 Jan' }] : []), { i: vals.length - 1, t: '31 Jan', a: 'end' }],
          marks: empty ? [] : [...(same ? [] : [{ i: li, v: low.cash, t: `Tightest: ${+date(li).slice(8)} ${month(date(li)).slice(0, 3)}`, fill: 'var(--amber)', ring: 'var(--field)', below: 1 }]), { i: ti, v: k.cash, t: 'Today', fill: 'var(--field)', ring: '#fff' }],
          tip: i => `<b>${day(date(i))}</b>${i <= ti ? peso(vals[i]) : 'about ' + about(vals[i])}` }));
      }
    };
  },

  bills() {
    const need = box('held', 'dup', 'up', 'unclear'), ready = box('ready'), done = box('ok', 'fake', 'dropped', 'skip'), m = missing(), owe = sum(k.unpaid, x => x.left);
    let open = U.open; if (open === 'missing' ? !m : !k.inbox.some(i => i.id === open && i.st !== 'away')) open = null;
    if (!open && !phone.matches) open = need[0]?.id || (m && 'missing') || ready[0]?.id || null;
    U.shown = open;
    const row = (id, st, name, amt, sub) => `<li><button type="button" class="bill" data-do="go" data-to="bills-${id}"${open === id ? ' aria-current="true"' : ''}><strong>${h(name)}</strong><span class="amt tnum">${amt}</span><span class="small">${tag(st)}<span>${h(sub)}</span></span></button></li>`;
    const mail = i => row(i.id, i.st, i.sup || i.subject, i.amt ? (i.st === 'unclear' ? '?' : peso(i.st === 'ok' ? k.bills.find(b => b.id === i.bill).amt : toPay(i))) : '', (i.hand ? 'Photo, ' : 'Email, ') + day(i.got));
    const group = (t, n, list) => list ? `<div class="group"><h2>${t}<span>${n}</span></h2><ul class="rows">${list}</ul></div>` : '';
    return {
      html: `<div class="wrap" style="padding-block:clamp(22px,3vw,36px)">
        <div class="mail"><div><h1 id="title" tabindex="-1">Bills</h1><p style="margin-top:6px">Collected from <code>${h(slug(B().name))}@bills.example</code></p><p class="small mut">Simulated inbox. No real email is connected.</p></div>
          <div class="btns">${k.t.inbox.length ? `<button type="button" class="btn ink" data-do="fetch">${ic('mail')}Check email</button>` : ''}<button type="button" class="btn" data-do="typebill">${ic('plus')}Type a bill</button></div></div>
        <div class="split"><div>
          ${group('Needs a decision', need.length + (m ? 1 : 0), need.slice(0, 1).map(mail).join('') + (m ? row('missing', 'missing', k.cats.find(c => c.cat === m.cat).cat + ' bill', 'about ' + about(m.amt), 'usually here by day ' + m.by) : '') + need.slice(1).map(mail).join(''))}
          ${group('Ready to approve', ready.length, ready.map(mail).join(''))}
          ${k.unpaid.length ? `<div class="group"><h2>To pay, soonest first<span>${peso(owe)}</span></h2><ul class="rows">${k.unpaid.map(b => `<li class="payrow"><div><strong>${h(b.sup)}</strong><p class="small mut">${peso(b.left)}${b.left < b.amt ? ' left of ' + peso(b.amt) : ''}, ${b.due < TODAY ? '<span class="tag r">late since ' + day(b.due) + '</span>' : 'due ' + day(b.due)}</p></div><button type="button" class="btn mini" data-do="pay" data-id="${b.id}" aria-label="Mark ${h(b.sup)} as paid">Mark paid</button></li>`).join('')}</ul></div>` : ''}
          ${group('Done and skipped', done.length, done.map(mail).join(''))}
          ${!need.length && !ready.length && !m && !k.unpaid.length && !done.length ? '<p style="margin-top:24px">No bills yet. Use “Type a bill” to add the first one.</p>' : ''}
        </div><section id="detail" class="${U.open && open ? 'open' : ''}" aria-label="Bill">${open ? `<div class="in"><button type="button" class="back" data-do="go" data-to="bills">${ic('left')}All bills</button>${open === 'missing' ? missingView(m) : detail(k.inbox.find(i => i.id === open))}</div>` : ''}</section></div></div>`,
      after() { document.body.style.overflow = phone.matches && U.open && open ? 'hidden' : ''; }
    };
  },

  sales() {
    const d = daily(k), from = T0 - 13, vals = Array.from({ length: 14 }, (_, i) => sum(k.sales.filter(s => s.d === ds(from + i)), amtOf)), hit = d.costs ? vals.filter(v => v >= d.costs).length : 0;
    const mine = B().log.filter(a => MINE[a.a]).slice().reverse(), ex = examples();
    return {
      html: `<section class="hero"><div class="wrap"><h1 id="title" tabindex="-1" style="font-size:clamp(28px,5.5vw,42px);font-weight:800;line-height:1.1">Type it like a text message</h1>
        <form class="quick" id="quick" novalidate><input id="line" maxlength="120" autocomplete="off" autocapitalize="off" enterkeyhint="done" aria-label="Type a sale or a cost" placeholder="${h(ex[0])}" value="${h(U.line)}">
        <div class="chips">${ex.map(x => `<button type="button" data-do="example">${h(x)}</button>`).join('')}</div><div id="read"></div></form></div></section>
      <section class="band"><div class="wrap two">
        <div><h2>${d.costs ? `${hit} of the last 14 days covered the day’s costs` : 'Sales in the last 14 days'}</h2>${d.costs ? `<p class="mut" style="margin:6px 0 14px">The dashed line is ${why('even', whole(d.costs))}. That is what you need to sell each day to cover costs.</p>` : ''}
          ${plot('daychart', 'Sales for each of the last 14 days')}${table(['Day', 'Sales'], vals.map((v, i) => [day(ds(from + i)), peso(v)]).reverse())}</div>
        <div><h2 style="display:flex;justify-content:space-between;gap:12px">Who owes you<span class="tnum">${why('owed', peso(sum(k.debts, x => x.left)))}</span></h2>
          ${k.debts.length ? `<ul class="rows owes">${k.debts.map(s => `<li><div><strong>${h(s.who)}</strong><p class="mut">${h(s.what || s.cat)}</p>${s.due < TODAY ? `<span class="tag r">${ic('clock')}${T0 - dn(s.due)} days late</span>` : `<span class="small mut">Due ${day(s.due)}</span>`}</div><span class="amt tnum">${peso(s.left)}</span><div class="btns"><button type="button" class="btn mini" data-do="remind" data-id="${s.id}">${ic('talk')}Reminder</button><button type="button" class="btn mini" data-do="got" data-id="${s.id}">They paid</button></div></li>`).join('')}</ul>` : '<p style="margin-top:12px">Nobody owes you right now.</p>'}
          ${mine.length ? `<h2 style="margin-top:34px">Added by you</h2><ul class="rows">${mine.map(a => { const [name, sub, x] = MINE[a.a](a), on = a.f ? a.f.d : a.d; return `<li class="payrow"><div><strong>${h(name)}</strong><p class="small mut">${h(sub)}${on === TODAY ? '' : ', ' + day(on)}</p></div><span class="amt tnum" style="font-weight:800">${peso(x)} <button type="button" class="lnk" style="margin-left:10px" data-do="undo" data-id="${a.id}" aria-label="Remove ${h(name)}, ${peso(x)}">Remove</button></span></li>`; }).join('')}</ul>` : ''}</div>
      </div></section>`,
      after() {
        chart('daychart', s => drawBars(s, { h: 250, vals, names: vals.map((_, i) => [+ds(from + i).slice(8), 'Su Mo Tu We Th Fr Sa'.split(' ')[new Date((from + i) * 864e5).getUTCDay()]]), ref: { v: d.costs || 0 }, tip: i => `<b>${day(ds(from + i))}</b>${peso(vals[i])}${d.costs ? `<br>${vals[i] >= d.costs ? 'covered the day' : whole(d.costs - vals[i]) + ' short'}` : ''}` }));
        if (U.line) reading();
      }
    };
  },

  ahead() {
    const b = buyNow(), d = daily(k);
    return {
      html: `<section class="hero"><div class="wrap two top0"><form class="buy" id="buy">
          <h1 id="title" tabindex="-1" style="font-size:clamp(30px,6vw,46px);font-weight:800;line-height:1.08">Can I buy it?</h1>
          <div class="grid2"><label class="f">What<input id="bitem" maxlength="40" value="${h(b.item)}"></label><label class="f">Price in pesos<input id="bprice" class="money" inputmode="decimal" maxlength="14" value="${h(b.price)}"></label></div>
          <div><p class="small" style="margin-bottom:6px;font-weight:600">How you pay</p>${seg('How you pay', 'times', [[1, 'All at once'], [3, '3 months'], [6, '6 months'], [12, '12 months']], b.times)}</div>
          <div><p class="small" style="margin-bottom:6px;font-weight:600">If sales are</p>${seg('If sales are', 'mult', [[.8, '20% lower'], [1, 'As usual'], [1.2, '20% higher']], U.mult)}</div></form>
        <div><div id="answer" aria-live="polite"></div><figure id="buyfig"><figcaption class="small" id="buycap" style="margin-bottom:4px"></figcaption><div class="key" id="buykey" style="color:inherit;margin-top:6px"><span><i style="--c:#fff"></i>Not buying</span><span><i style="--c:var(--amber)"></i>Buying now</span></div>${plot('buychart', 'Cash for the months ahead, with and without buying')}</figure></div></div></section>
      <section class="band"><div class="wrap"><h2 id="sixtitle"></h2><p class="mut" style="margin:6px 0 16px">Profit is before you take money home. This is based on your average day in the last ${k.paceDays} days, ${why('pace', peso(Math.round(k.pace / 100) * 100))}, and your usual costs. It is a guess, not a promise. Money customers still owe you is not counted until it comes.</p>
        <div class="two"><div><div class="key"><span><i style="--c:var(--sales)"></i>Sales</span><span><i style="--c:var(--costs)"></i>Costs</span><span><i style="--c:var(--profit)"></i>Profit</span><span><i class="dash" style="--c:var(--mut)"></i>Expected</span></div>${plot('sixchart', 'Sales, costs and profit by month')}<div id="sixtable"></div></div>
        <div><h3>Try changes</h3><p class="mut small" style="margin:4px 0 14px">Your books stay the same. The answer above moves too.</p><div class="lev">
          <label class="f"><span>Sales change each month<output id="ogrow"></output></span><input type="range" id="lgrow" min="-5" max="5" step="0.5" value="${U.grow * 100}"></label>
          <label class="f"><span>New monthly cost<output id="oextra"></output></span><input type="range" id="lextra" min="0" max="40000" step="1000" value="${U.extra / 100}"><small>For example, one more staff member</small></label>
          <label class="f"><span>You take home each month<output id="odraw"></output></span><input type="range" id="ldraw" min="0" max="${Math.max(80000, k.usualDraw / 50)}" step="1000" value="${(U.draw ?? k.usualDraw) / 100}"></label>
        </div><button type="button" class="lnk" data-do="unlever" style="margin-top:8px">Reset these</button>
          <div class="lev" style="border-top:1px solid var(--rule);margin-top:14px;padding-top:18px"><label class="f"><span>Cushion you always keep<output id="ocush"></output></span><input type="range" id="lcush" min="0" max="${Math.max(150000, k.cushion / 50)}" step="5000" value="${k.cushion / 100}"><small>Saved, and used on every screen</small></label></div></div></div></div></section>
      ${d.costs ? `<section class="band" style="background:var(--soft)"><div class="wrap"><h2>${d.pace >= d.home ? 'Your usual day covers costs and your take-home' : d.pace >= d.costs ? 'Your usual day covers costs, but not your take-home' : 'Your usual day does not cover costs'}</h2>
        <div class="gauge" id="gauge" role="img" aria-label="You sell about ${whole(d.pace)} a day. ${whole(d.costs)} covers costs. ${whole(d.home)} also covers your take-home."></div>
        <p>Sell ${why('even', whole(d.costs))} a day to cover costs. Sell ${why('evenhome', whole(d.home))} a day to also take home ${peso(k.usualDraw)} a month.</p></div></section>` : ''}`,
      after() { aheadOut(); if (d.costs) { gauge(d); wide = new ResizeObserver(() => gauge(d)); wide.observe($('#gauge')); } }
    };
  },

  reports() {
    const m = U.month, s = k.salesIn(m), c = k.costsIn(m), b = bridge(k, m), pc = x => s ? (x / s * 100).toFixed(1) + '%' : '', three = vatLine(k, f), names = V.bridge(b), name = MON[+m.slice(5) - 1] + ' ' + m.slice(0, 4) + (m === NOW ? ', to the 20th' : '');
    const months = Array.from({ length: 13 }, (_, i) => addM(NOW, -i)), line = (t, x) => `<tr><th scope="row">${h(t)}</th><td class="n">${peso(x)}</td><td class="n mut">${pc(x)}</td></tr>`;
    const signed = x => (x > 0 ? '+' : '') + peso(x), part = (t, x, sub) => `<tr><th scope="row">${t}${sub ? `<br><span class="small mut">${sub}</span>` : ''}</th><td class="n">${signed(x)}</td></tr>`;
    return {
      html: `<div class="wrap" style="padding-block:clamp(22px,3vw,36px)"><p class="printonly"><b>${h(B().name)}</b>. Sample numbers from a demo.</p>
        <div class="mail"><h1 id="title" tabindex="-1">Reports</h1><label class="f noprint" style="width:240px">Month<select id="rmonth">${opts(months.map(x => [x, MON[+x.slice(5) - 1] + ' ' + x.slice(0, 4)]), m)}</select></label></div>
        <div class="two even" style="margin-top:26px"><div><h2>Profit and loss, ${h(name)}</h2><table class="t" style="margin-top:8px"><thead><tr><th scope="col"></th><th class="n" scope="col">Pesos</th><th class="n" scope="col">Share of sales</th></tr></thead><tbody>
          <tr class="head"><th scope="row" colspan="3">Sales</th></tr>${[...new Set(k.sales.map(x => x.cat))].map(x => [x, k.salesIn(m, x)]).filter(x => x[1]).map(x => line(...x)).join('')}<tr class="sum"><th scope="row">Total sales</th><td class="n">${peso(s)}</td><td class="n">${pc(s)}</td></tr>
          <tr class="head"><th scope="row" colspan="3">Costs</th></tr>${k.cats.map(x => [x.cat, k.costsIn(m, x.cat)]).filter(x => x[1]).sort((x, y) => y[1] - x[1]).map(x => line(...x)).join('')}<tr class="sum"><th scope="row">Total costs</th><td class="n">${peso(c)}</td><td class="n">${pc(c)}</td></tr>
          <tr class="sum"><th scope="row">Profit</th><td class="n">${peso(s - c)}</td><td class="n">${pc(s - c)}</td></tr></tbody></table><p class="small mut" style="margin-top:10px">Amounts include VAT if any. Your take-home is not a cost, so it is not here.</p></div>
        <div><h2>Why cash moved differently</h2><table class="t" style="margin-top:8px"><tbody>
          <tr class="sum"><th scope="row">Cash at the start</th><td class="n">${peso(b.from)}</td></tr>${part('Profit', b.profit)}${part(names[1], b.owe, b.owe > 0 ? 'You have the goods, and the cash is still with you' : b.owe < 0 ? 'You paid older bills' : 'No change')}${part(names[2], b.owed, b.owed > 0 ? 'Some paid what they owed' : b.owed < 0 ? 'You sold it, but the money has not come' : 'No change')}${part('You took home', b.home)}<tr class="sum"><th scope="row">Cash at the end</th><td class="n">${peso(b.to)}</td></tr></tbody></table>
          <h2 style="margin-top:38px">The ₱3 million line</h2><p style="margin-top:8px">You sold ${why('year', peso(three.year))} in the last 12 months. ${three.passed ? 'You are past ₱3 million.' : three.when ? `At this pace you pass ₱3 million around ${month(three.when)} ${three.when.slice(0, 4)}.` : 'At this pace you stay under ₱3 million for the next six months.'}</p>
          <div style="height:14px;background:var(--soft2);border-radius:3px;margin:14px 0 8px" aria-hidden="true"><div style="height:100%;border-radius:3px;background:var(--sales);width:${Math.min(100, three.year / VAT_LINE).toFixed(1)}%"></div></div><p class="small mut">Past that line, VAT registration usually applies. The BIR can change the amount every three years, so ask your accountant for the current one. This is not tax advice.</p>
          <div class="noprint"><h2 style="margin-top:38px">For your bookkeeper</h2><p class="mut" style="margin:6px 0 14px">Files open in Excel or Google Sheets.</p><div class="btns"><button type="button" class="btn" data-do="file" data-v="entries">${ic('save')}All entries</button><button type="button" class="btn" data-do="file" data-v="profit">${ic('save')}Profit by month</button><button type="button" class="btn" data-do="file" data-v="open">${ic('save')}Unpaid and unapproved</button><button type="button" class="btn" data-do="print">${ic('print')}Print</button></div></div>
        </div></div></div>`
    };
  }
};

// ---------- a bill, its document and what was read from it ----------
const papers = i => {
  const mk = (f, t) => `<mark data-f="${f}">${t}</mark>`, total = peso(i.amt * 100);
  let sum1 = mk('amt', total);
  if (i.alt) { const a = peso(i.amt * 100), b = peso(i.alt * 100), n = [...a].findIndex((c, j) => c !== b[j]); sum1 = mk('amt', `${a.slice(0, n)}<span class="smudge">${a[n]}<i>${b[n]}</i></span>${a.slice(n + 1)}`); }
  return `<figure class="paper${i.hand ? ' hand' : ''}" aria-label="Sample document"><header><b>${mk('sup', h(i.sup))}</b><span>${i.hand ? 'No. ' : 'Bill no. '}${mk('no', h(i.no))}<br>${mk('d', day(i.d) + ' ' + i.d.slice(0, 4))}</span></header>
    ${i.hand ? '' : `<p>To: ${h(B().name)}<br>Due: ${mk('due', day(i.due) + ' ' + i.due.slice(0, 4))}</p>`}
    <table>${i.hand ? '' : '<thead><tr><th>Item</th><th class="n">Qty</th><th class="n">Price</th><th class="n">Amount</th></tr></thead>'}<tbody>${i.lines.map(l => i.hand ? `<tr><td>${h(l[0])}${l[1] > 1 ? ' x' + l[1] : ''}</td><td class="n">${(l[1] * l[2]).toLocaleString('en-US')}</td></tr>` : `<tr><td>${h(l[0])}</td><td class="n">${l[1]}</td><td class="n">${i.flag === 'up' ? mk('price', l[2].toLocaleString('en-US')) : l[2].toLocaleString('en-US')}</td><td class="n">${(l[1] * l[2]).toLocaleString('en-US')}</td></tr>`).join('')}</tbody></table>
    <div class="tot"><span>Total</span>${sum1}</div>${i.hand ? '' : `<p style="margin-top:8px">Pay to: ${mk('payto', h(i.payto))}</p>`}${i.note ? `<p style="margin-top:8px">${h(i.note)}</p>` : ''}<p class="sam">Made-up document for this demo</p></figure>`;
};
const billForm = (i, go) => { const amt = i.st === 'unclear' ? (U.pick ? String(U.pick) : '') : String(toPay(i) / 100); return `<form id="bform" data-id="${i.id}" novalidate><div class="grid2">
    <label class="f wide">Supplier<input name="sup" maxlength="60" value="${h(i.sup)}"></label><label class="f">Bill number<input name="no" maxlength="30" value="${h(i.no)}"></label><label class="f">Amount in pesos<input name="amt" class="money" inputmode="decimal" maxlength="14" value="${h(amt)}"></label>
    <label class="f">Bill date<input type="date" name="d" max="${TODAY}" value="${i.d}"></label><label class="f">Due date<input type="date" name="due" value="${i.due}"></label><label class="f wide">Kind of cost<select name="cat">${opts(kinds(), i.cat)}</select></label></div>
    ${i.paid ? '<p class="small mut" style="margin-top:12px">Paid in cash on the day, so it will not show under “To pay”.</p>' : ''}<p class="err" role="alert" style="margin-top:12px"></p><button class="btn go" style="margin-top:14px;width:100%">${go}</button></form>`; };
const origin = i => `<p class="small mut">${i.hand ? 'Photo from your phone' : `From ${h(i.from)}<br>“${h(i.subject)}”`}, ${day(i.got)}</p>`;
const both = (i, right) => `<div class="pair"><div>${papers(i)}</div><div>${right}</div></div>`;
const readNote = '<p class="small mut" style="margin-bottom:12px">What was read from the document. Tap a box to see where it came from. In this demo the reading is prepared in advance.</p>';
function differs(a, b) { // marks the letters that changed in a look-alike address
  return [...a].map((c, i) => c === b[i] ? h(c) : `<mark>${h(c)}</mark>`).join('');
}
function detail(i) {
  const s = i.st, note = (c, icon, t, p, more = '') => `<div class="note ${c}"><h2>${ic(icon)}${h(t)}</h2><p>${h(p)}</p>${more}</div>`;
  if (s === 'skip') return note('m', 'mail', 'Not a bill', i.why + ' It was left out of your books.') + origin(i);
  if (s === 'held') {
    const times = k.pays.filter(p => k.bills.find(b => b.id === p.bill)?.sup === i.sup).length, [t, p] = said(i);
    const dip = lowest(f.days, T0, dn('2027-01-31')), low = V.heldLow({ low: dip.cash - i.amt * 100, when: ds(dip.n), cushion: k.cushion });
    return note('r', 'shield', t, p, `<dl class="cmp"><div><dt>Before</dt><dd>${h(cap(i.oldpay))}<br><span class="small" style="font-weight:500">used ${times} times</span></dd></div><div><dt>This bill</dt><dd><mark>${h(i.payto)}</mark></dd></div><div><dt>Usual sender</dt><dd>${h(i.usual)}</dd></div><div><dt>This sender</dt><dd>${differs(i.from, i.usual)}</dd></div></dl><p><b>${h(low)}</b></p>
      <ol class="steps"><li>Call the number you already have, not one on this bill.</li><li>Ask: “Did you change your account?”</li></ol><div class="btns"><button type="button" class="btn bad" data-do="fake" data-id="${i.id}">They said it is fake</button><button type="button" class="btn" style="background:var(--bg)" data-do="real" data-id="${i.id}">They said it is real</button></div>`) + both(i, `${origin(i)}<p style="margin-top:14px">It stays out of your books and out of “To pay” until you answer.</p>`);
  }
  if (s === 'dup') { const [t, p] = said(i), first = k.bills.find(b => b.no === i.no && b.sup === i.sup);
    return note('a', 'copy', t, p, `<dl class="cmp"><div><dt>In your books</dt><dd>${h(i.no)}, ${peso(first ? first.amt : i.amt * 100)}, ${day(i.d)}</dd></div><div><dt>This email</dt><dd>${h(i.no)}, ${peso(i.amt * 100)}, ${day(i.d)}<br><span class="small" style="font-weight:500">sent again on ${day(i.got)}</span></dd></div></dl><div class="btns"><button type="button" class="btn ink" data-do="dup" data-id="${i.id}">Remove this copy</button><button type="button" class="btn" style="background:var(--bg)" data-do="notdup" data-id="${i.id}">It is a different bill</button></div>`) + both(i, origin(i)); }
  if (s === 'up') { const [t, p] = said(i);
    return note('a', 'up', t, p, `<dl class="cmp"><div><dt>Last time</dt><dd>${peso(i.old * 100)} each</dd></div><div><dt>This bill</dt><dd>${peso(i.lines[0][2] * 100)} each, ${((i.lines[0][2] / i.old - 1) * 100).toFixed(0)}% more</dd></div></dl><div class="btns"><button type="button" class="btn ink" data-do="askprice" data-id="${i.id}">${ic('talk')}Write to the supplier</button><button type="button" class="btn" style="background:var(--bg)" data-do="kept" data-id="${i.id}">They kept the old price</button></div>`) + both(i, readNote + billForm(i, 'Approve at the new price')); }
  if (s === 'unclear') { const [t, p] = said(i);
    return note('a', 'eye', t, p, `<div class="pick">${[i.amt, i.alt].map(a => `<button type="button" class="opt" data-do="pick" data-v="${a}" aria-pressed="${U.pick === a}"><b>${peso(a * 100)}</b>${a === i.amt ? 'matches the lines' : 'does not match'}</button>`).join('')}</div>`) + both(i, readNote + billForm(i, 'Approve')); }
  if (s === 'ready') {
    const a = B().log.find(x => x.i === i.id && ['real', 'notdup', 'kept'].includes(x.a)), back = a ? `<div class="btns"><button type="button" class="btn" style="background:var(--bg)" data-do="undo" data-id="${a.id}">Change my answer</button></div>` : '';
    return `<div><h2>${h(i.sup)}</h2>${origin(i)}</div>` + (!a ? '' : a.a === 'real' ? note('a', 'shield', 'You confirmed this account', 'You said the supplier confirmed the change. Check the amount before you approve.', back) : a.a === 'notdup' ? note('a', 'copy', 'You said it is a different bill', 'Its number is already used in your books. Type the right number before you approve.', back) : note('g', 'check', 'Old price kept', `You said the supplier agreed to ${peso(i.old * 100)} each. The amount to approve is now ${peso(toPay(i))}. That is ${peso(rise(i))} less every month. The paper below still says ${peso(i.amt * 100)}, so ask them for a corrected bill.`, back)) + both(i, readNote + billForm(i, 'Approve'));
  }
  if (s === 'ok') {
    const b = k.bills.find(x => x.id === i.bill), left = k.unpaid.find(x => x.id === i.bill), mine = B().log.filter(x => x.a === 'pay' && x.b === i.bill);
    return note('g', 'check', 'In your books', `${peso(b.amt)} was added to ${b.cat}, dated ${day(b.d)}. ` + (left ? `${peso(left.left)} is still to pay, due ${day(b.due)}.` : 'It is paid.'), `<div class="btns">${left ? `<button type="button" class="btn ink" data-do="pay" data-id="${b.id}">Mark paid</button>` : ''}${mine.length ? mine.map(x => `<button type="button" class="btn" style="background:var(--bg)" data-do="undo" data-id="${x.id}">Undo the ${peso(x.amt)} payment</button>`).join('') : `<button type="button" class="btn" style="background:var(--bg)" data-do="undo" data-id="${i.bill}">Take it out again</button>`}</div>`) + both(i, origin(i)); }
  const a = B().log.find(x => x.i === i.id && ['fake', 'dup'].includes(x.a));
  return note(s === 'fake' ? 'r' : 'm', 'stop', s === 'fake' ? 'Stopped before you paid' : 'Copy removed', `${peso(i.amt * 100)} to ${i.sup} was never added to your books.` + (s === 'fake' ? ' Tell the real supplier that someone is using their name.' : ''), `<div class="btns"><button type="button" class="btn" style="background:var(--bg)" data-do="undo" data-id="${a.id}">Change my answer</button></div>`) + both(i, origin(i));
}
function missingView(m) {
  const [t, p] = V.missing({ word: m.word, by: m.by, amt: about(m.amt) }), past = Array.from({ length: 5 }, (_, i) => k.bills.find(b => b.cat === m.cat && b.d.slice(0, 7) === addM(NOW, -i - 1))).filter(Boolean);
  return `<div class="note a"><h2>${ic('clock')}${h(t)}</h2><p>${h(p)}</p><p>Late payment can mean a penalty or a cut line.</p><div class="btns"><button type="button" class="btn ink" data-do="askbill">${ic('talk')}Ask for the bill</button><button type="button" class="btn" style="background:var(--bg)" data-do="typebill" data-cat="${h(m.cat)}">It came on paper</button></div></div>
    <div><h3>When it usually comes</h3><table class="t" style="margin-top:6px"><tbody>${past.map(b => `<tr><th scope="row">${day(b.d)}</th><td class="n">${peso(b.amt)}</td></tr>`).join('')}</tbody></table></div>`;
}

// ---------- typing a sale or a cost ----------
const MINE = { // what the owner typed in: name, small line, pesos in or out
  sale: a => [a.cat, 'Sale, ' + HOW[a.how] + (a.who ? ', ' + a.who : ''), a.amt], bill: a => [a.f.sup, 'Cost, ' + a.f.cat, -a.f.amt], draw: a => ['You took home', 'Not a cost', -a.amt],
  pay: a => [k.bills.find(b => b.id === a.b).sup, 'Bill paid, ' + HOW[a.how], -a.amt], got: a => [k.sales.find(x => x.id === a.s).who, 'Paid you, ' + HOW[a.how], a.amt]
};
const examples = () => ['sold 3500 gcash', k.type === 'gym' ? 'sold 2,400 cash walk-in' : k.type === 'cafe' ? 'sold 2,400 cash food' : 'sold 2,400 cash', 'spent 450 ice', 'Ana owes 600'];
function reading() {
  const r = readLine(U.line, k.t, k.debts), el = $('#read'); if (!el) return;
  if (!r) { el.innerHTML = U.line.trim() ? '<p class="hint">Now add the amount, like “sold 3500 gcash”.</p>' : ''; U.entry = null; return; }
  const name = r.who || r.what;
  U.entry = { kind: r.kind, amt: r.amt ? num(r.amt).replace(/\.00$/, '') : '', how: r.how, who: r.who, scat: r.cat, ccat: r.cost.find(c => kinds().includes(c)) || 'Other costs', sup: name ? cap(name) : 'Cash purchase', due: r.due || ds(T0 + 10), d: r.d, debt: r.debt || (k.debts.length === 1 ? k.debts[0].id : ''), ask: r.ask, picks: r.picks };
  entryBox();
}
function entryBox() {
  const e = U.entry, kind = e.kind, f = (id, t, x) => `<label class="f">${t}${x.replace('<input', `<input id="${id}" data-e="${id.slice(1)}"`).replace('<select', `<select id="${id}" data-e="${id.slice(1)}"`)}</label>`, v = x => `value="${h(x)}"`;
  const is = [['sale', 'Sale'], ['cost', 'Cost'], ['got', 'A customer paid an old balance'], ['draw', 'You took money home']].filter(x => x[0] !== 'got' || k.debts.length || kind === 'got'), how = Object.entries(HOW).filter(x => x[0] !== 'credit' || kind !== 'got');
  $('#read').innerHTML = `<div class="read"><p><b>${e.ask ? 'Check this first.' : 'This is what I understood.'}</b> ${e.ask ? h(e.ask) : 'Change anything that is wrong, then save.'}</p>
    ${e.picks.length ? `<div class="pick">${e.picks.map(x => `<button type="button" class="opt" data-do="total" data-v="${x.v}" aria-pressed="${centavos(e.amt) === x.v}"><b>${peso(x.v)}</b>${h(x.t)}</button>`).join('')}</div>` : ''}<div class="grid2">
    ${f('ekind', 'What is it', `<select>${kind ? '' : '<option value="">Choose one</option>'}${opts(is, kind)}</select>`)}${f('eamt', 'Amount in pesos', `<input class="money" inputmode="decimal" maxlength="14" ${v(e.amt)}>`)}
    ${kind === 'sale' ? f('escat', 'What you sold', `<select>${opts(k.t.sales.map(c => c.cat), e.scat)}</select>`) : ''}${kind === 'cost' ? f('esup', 'Paid to, or for what', `<input maxlength="60" ${v(e.sup)}>`) + f('eccat', 'Kind of cost', `<select>${opts(kinds(), e.ccat)}</select>`) : ''}${kind === 'got' ? f('edebt', 'Who paid', `<select><option value="">Choose one</option>${opts(k.debts.map(x => [x.id, x.who + ', owes ' + peso(x.left)]), e.debt)}</select>`) : ''}
    ${kind && kind !== 'draw' ? f('ehow', 'How it was paid', `<select>${e.how ? '' : '<option value="">Choose one</option>'}${opts(how, e.how)}</select>`) : ''}${kind === 'sale' && e.how === 'credit' ? f('ewho', 'Who owes you', `<input maxlength="40" ${v(e.who)}>`) : ''}${['sale', 'cost'].includes(kind) && e.how === 'credit' ? f('edue', 'Due date', `<input type="date" min="${TODAY}" ${v(e.due)}>`) : ''}
    ${kind ? f('ed', 'Date', `<input type="date" min="${FIRST}" max="${TODAY}" ${v(e.d)}>`) : ''}
  </div><p class="err" id="lineerr" role="alert"></p><button class="btn go">Save</button><p class="small mut">Fixed word rules do this in the demo. The real app would use AI.</p></div>`;
}
function saveEntry() {
  const e = U.entry, stop = (t, id) => { const x = $('#lineerr'); x.textContent = t; if (id) $(id).focus(); x.scrollIntoView({ block: 'nearest' }); };
  if (!e) { reading(); $('#line').focus(); return; }
  if (!e.kind) return stop('Choose what this is first.', '#ekind');
  if (e.picks.length && !e.amt) return stop('Choose the right amount first.');
  if (e.kind === 'got' && !e.debt) return stop('Choose who paid.', '#edebt');
  if (e.kind !== 'draw' && !e.how && centavos(e.amt) > 0) return stop('Choose how it was paid.', '#ehow'); // a missing amount is asked for first
  const amt = centavos(e.amt), credit = e.how === 'credit', was = k.debts.find(x => x.id === e.debt), a = {
    sale: { a: 'sale', amt, cat: e.scat, how: e.how, on: e.d, ...(credit ? { who: e.who.trim(), what: e.scat, due: e.due } : {}) }, draw: { a: 'draw', amt, on: e.d }, got: { a: 'got', s: e.debt, amt, how: credit ? 'cash' : e.how, on: e.d },
    cost: { a: 'bill', f: { sup: e.sup.trim(), no: '', d: e.d, due: credit ? e.due : e.d, cat: e.ccat, amt }, ...(credit ? {} : { paid: e.how }) } }[e.kind];
  const r = act(B(), a); if (r.why) return stop(r.why);
  U.line = ''; U.entry = null; const cash = () => peso(derive(B()).cash);
  done({ sale: credit ? `Saved. ${a.who} owes you ${peso(amt)}.` : `Sale saved. Cash is now ${cash()}.`, draw: 'Saved. It lowers cash, not profit.', got: `Saved. ${was?.who} paid you ${peso(amt)}.`, cost: credit ? 'Cost saved. It is under “To pay” in Bills.' : `Cost saved. Cash is now ${cash()}.` }[e.kind], r.id); $('#line')?.focus({ preventScroll: true });
}

// ---------- looking ahead ----------
const trying = times => forecast(k, { mult: U.mult, grow: U.grow, extra: U.extra, draw: U.draw ?? k.usualDraw, until: addM(HORIZON, times - 1) });
function canBuy(days, price, times) { // the answer, its reason, and whether collecting what customers owe would change it
  const a = afford(days, price, times, k.cushion), already = a.without.cash < k.cushion, yes = a.now.low.cash >= k.cushion, low = already ? a.without : a.now.low, first = a.first && ds(a.first.s), owed = sum(k.debts, x => x.left);
  const p = !yes && owed && afford(days.map(d => ({ n: d.n, cash: d.cash + owed })), price, times, k.cushion).first;
  return { a, already, yes, first, low: low.cash, when: ds(low.n), cushion: k.cushion, paid: p && (!a.first || p.s < a.first.s) ? V.ifPaid({ owed, now: p.s === T0, first: ds(p.s) }) : '' };
}
function aheadOut() {
  const b = buyNow(), price = centavos(b.price), g = trying(b.times);
  $('#ogrow').textContent = (U.grow > 0 ? '+' : U.grow < 0 ? '\u2212' : '') + Math.abs(U.grow * 100) + '%'; $('#oextra').textContent = peso(U.extra); $('#odraw').textContent = peso(U.draw ?? k.usualDraw); $('#ocush').textContent = peso(k.cushion);
  const months = g.months.filter(x => x.m <= HORIZON), six = months.slice(1), prof = sum(six, x => x.profit), none = (t, p) => { $('#answer').innerHTML = `<p class="answer">${t}</p><p class="say" style="margin:10px 0 14px">${p}</p>`; $('#buyfig').hidden = true; };
  $('#sixtitle').textContent = `Likely profit, January to June: ${prof < 0 ? 'a loss of ' : ''}about ${about(Math.abs(prof))}`;
  if (!k.sales.length && !k.cash) none('Add some sales first', 'The app needs a few days of sales and costs before it can answer this.');
  else if (!price) none('Type a price', 'Use numbers only, like 85000.');
  else {
    $('#buyfig').hidden = false;
    const c = canBuy(g.days, price, b.times), w = c.a.now.days, n = w.length, far = n > 200;
    $('#answer').innerHTML = `<p class="answer">${c.already ? 'Not now' : c.yes ? 'Yes, on these numbers' : c.first ? 'Wait until about ' + day(c.first) : 'Not before July'}</p><p class="say" style="margin:10px 0 14px">${h(V.a4(c)[1])}</p>${c.paid ? `<p class="say" style="margin:0 0 6px">${h(c.paid)}</p><button type="button" class="hlnk" data-do="go" data-to="sales">See who owes you</button>` : ''}`;
    $('#buycap').textContent = `Expected cash, day by day, to ${day(ds(c.a.now.end))}` + (b.times > 1 ? `. All ${b.times} payments are counted.` : '');
    chart('buychart', s => { const wide = s.clientWidth > 430; $('#buykey').hidden = wide; drawLines(s, { n, h: phone.matches ? 220 : 260, right: wide ? 92 : 14, series: [{ vals: g.days.slice(0, n).map(x => x.cash), color: '#fff', end: wide ? 'Not buying' : '' }, { vals: w.map(x => x.cash), color: 'var(--amber)', end: wide ? 'Buying now' : '' }], ref: k.cushion ? { v: k.cushion, t: 'Your cushion ' + peso(k.cushion), color: '#fff' } : null,
      ticks: w.map((x, i) => ({ i, d: ds(x.n) })).filter(x => x.d.slice(8) === '01').filter((_, i) => !far || i % 2 === 0).map(x => ({ i: x.i, t: month(x.d).slice(0, 3) })), tip: i => `<b>${day(ds(w[i].n))}</b>Not buying: ${about(g.days[i].cash)}<br>Buying now: ${about(w[i].cash)}` }); });
  }
  const hist = [-5, -4, -3, -2, -1].map(i => addM(NOW, i)).map(m => ({ m, sales: k.salesIn(m), costs: k.costsIn(m), profit: k.salesIn(m) - k.costsIn(m) })), all = [...hist, ...months], mn = m => month(m + '-01').slice(0, 3);
  chart('sixchart', s => { const wide = s.clientWidth > 430; drawLines(s, { n: all.length, h: 290, right: wide ? 62 : 14, series: [['sales', 'Sales'], ['costs', 'Costs'], ['profit', 'Profit']].map(([key, t]) => ({ vals: all.map(x => x[key]), cut: 4, color: `var(--${key})`, end: wide ? t : '' })), ticks: all.map((x, i) => ({ i, t: mn(x.m) })).filter((_, i) => wide || i % 2 === 1),
    tip: i => `<b>${month(all[i].m + '-01')} ${all[i].m.slice(0, 4)}${i > 4 ? ', expected' : ''}</b>Sales ${i > 4 ? about(all[i].sales) : peso(all[i].sales)}<br>Costs ${i > 4 ? about(all[i].costs) : peso(all[i].costs)}<br>Profit ${i > 4 ? about(all[i].profit) : peso(all[i].profit)}` }); });
  const was = $('#sixtable details')?.open;
  $('#sixtable').innerHTML = table(['Month', 'Sales', 'Costs', 'Profit', 'Cash at end'], months.map(x => [mn(x.m) + ' ' + x.m.slice(0, 4), about(x.sales), about(x.costs), about(x.profit), about(x.end)])); if (was) $('#sixtable details').open = true;
}
function gauge(d) {
  const el = $('#gauge'), W = el.clientWidth, top = Math.max(d.pace, d.home) * 1.08, at = x => x / top * W;
  el.innerHTML = `<u style="width:${at(d.pace)}px"></u><em style="left:${at(d.costs)}px"></em><em style="left:${at(d.home)}px"></em><span><b>${whole(d.pace)}</b> is your usual day</span><span><b>${whole(d.costs)}</b><br>covers costs</span><span><b>${whole(d.home)}</b><br>and your take-home</span>`;
  const [a, b, c] = $$('span', el), put = (s, x, y) => { x = Math.max(0, Math.min(W - s.offsetWidth, x)); s.style.left = x + 'px'; s.style.top = y + 'px'; return x; };
  put(a, at(d.pace) - a.offsetWidth, -28); b.style.textAlign = 'right'; const bx = put(b, at(d.costs) + 3 - b.offsetWidth, 32), cx = put(c, at(d.home), 32), low = bx + b.offsetWidth + 10 > cx;
  if (low) { c.style.textAlign = 'right'; put(c, at(d.home) + 3 - c.offsetWidth, 76); } el.style.marginBottom = (low ? 104 : 60) + 'px'; // two rows when the names would touch
}

// ---------- the entries behind a number ----------
const WHY = {
  cash() { const b = bridge(k, NOW), s = k.inM(k.sales, NOW).filter(x => x.how !== 'credit'), p = k.inM(k.pays, NOW); return { t: 'Cash today', how: 'Cash at the start of December, plus money in, minus money out.', rows: [['Cash at the start of 1 December', '', b.from], ['Sales paid on the day', s.length + ' entries', sum(s, amtOf)], ['Customers who paid later', '', sum(k.inM(k.gots, NOW), amtOf)], ['Costs and bills paid', p.length + ' payments', -sum(p, amtOf)], ['You took home', '', -k.drawsIn(NOW)]], total: k.cash }; },
  sales() { return { t: 'Sales in December', how: 'Every sale from 1 to 20 December, newest first.', rows: newest(k.inM(k.sales, NOW)).map(s => [s.who || s.cat, day(s.d) + ', ' + HOW[s.how], s.amt]), total: k.salesIn(NOW) }; },
  costs() { return { t: 'Costs in December', how: 'Every approved bill and cost dated 1 to 20 December.', rows: newest(k.inM(k.bills, NOW)).map(b => [b.sup, day(b.d) + ', ' + b.cat, b.amt]), total: k.costsIn(NOW) }; },
  profit() { return { t: 'Profit so far', how: 'Sales minus costs, 1 to 20 December.', rows: [['Sales', '', k.salesIn(NOW)], ['Costs', '', -k.costsIn(NOW)]], total: k.salesIn(NOW) - k.costsIn(NOW) }; },
  end() { const d = f.months[0]; return { t: 'Likely profit by 31 December', how: `Profit so far, plus 11 more days at this month’s pace, minus costs that usually still come.`, rows: [['Profit so far', '', k.salesIn(NOW) - k.costsIn(NOW)], ['Sales, 21 to 31 December', 'about ' + peso(Math.round(k.decPace / 100) * 100) + ' a day', d.ahead], ...Object.entries(d.est).sort((a, b) => b[1] - a[1]).map(([c, x]) => [c, 'still expected', -x])], total: d.profit, est: true }; },
  unpaid() { return { t: 'Bills to pay', how: 'Approved bills that are not fully paid.', rows: k.unpaid.map(b => [b.sup, 'due ' + day(b.due), b.left]), total: sum(k.unpaid, x => x.left) }; },
  owed() { return { t: 'Customers owe you', how: 'Sales that were not paid on the day.', rows: k.debts.map(s => [s.who, 'due ' + day(s.due), s.left]), total: sum(k.debts, x => x.left) }; },
  stopped() { return { t: 'Stopped before you paid', how: 'Only bills that you confirmed as fake or sent twice. You might have spotted them yourself, so this is not the same as money saved.', rows: k.stopped.map(s => [s.what, '', s.amt]), total: sum(k.stopped, amtOf), none: 'Nothing yet. Answer the warnings under Bills first.' }; },
  waiting() { const w = box('held', 'dup'); return { t: 'Waiting for your answer', how: 'These are not in your books. They may be fine, so they are not counted as savings.', rows: w.map(i => [i.sup, TONE[i.st][2], i.amt * 100]), total: sum(w, i => i.amt) * 100, none: 'Nothing is waiting.' }; },
  year() { const ms = Array.from({ length: 13 }, (_, i) => addM('2025-12', i)), rows = ms.map(m => [MON[+m.slice(5) - 1] + ' ' + m.slice(0, 4), m === '2025-12' ? 'from the 21st' : m === NOW ? 'to the 20th' : '', sum(k.inM(k.sales, m).filter(s => s.d > '2025-12-20'), amtOf)]); return { t: 'Sales in the last 12 months', how: '21 December 2025 to 20 December 2026.', rows: rows.reverse(), total: k.year }; },
  pace() { const t = sum(k.sales.filter(s => dn(s.d) > T0 - k.paceDays), amtOf); return { t: 'Your usual day', how: 'All sales in the last ' + k.paceDays + ' days, divided by ' + k.paceDays + '.', rows: [['Sales in those days', '', t]], total: Math.round(k.pace / 100) * 100, calc: 'A usual day' }; },
  even() { const d = daily(k); return { t: 'What a day must sell to cover costs', how: `Costs that stay the same each month, shared over ${d.n} days. Stock takes ${(d.share * 100).toFixed(1)}% of each sale, so each peso sold leaves ${(100 - d.share * 100).toFixed(1)} centavos to cover them.`, rows: [...k.cats.filter(c => c.fixed && c.usual).sort((a, b) => b.usual - a.usual).map(c => [c.cat, 'usual month', c.usual]), ...(d.up ? [['Price rises you approved', 'every month', d.up]] : [])], total: Math.round(d.costs / 100) * 100, calc: 'Needed each day' }; },
  evenhome() { const d = daily(k), x = WHY.even(); return { ...x, t: 'What a day must sell to also pay you', rows: [...x.rows, ['You take home', 'usual month', k.usualDraw]], total: Math.round(d.home / 100) * 100 }; },
  low() { // what comes in and goes out between today and the tightest day
    const low = lowest(f.days, T0, dn('2027-01-31')), by = {}, span = m => m.length > 2 ? m.length + ' payments' : m.map(x => day(ds(x.n))).join(' and ');
    f.moves.filter(m => m.n <= low.n).forEach(m => (by[m.t] = by[m.t] || []).push(m));
    const { Sales: s = [], ...out } = by, rows = Object.entries(out).map(([t, l]) => [t, span(l), sum(l, m => m.x)]).sort((a, b) => a[2] - b[2]);
    return { t: 'Why ' + day(ds(low.n)) + ' is the tightest', how: 'What is expected to come in and go out between today and that day. It is a guess from your usual months. Money customers still owe you is not counted until it comes.', rows: [['Cash today', '', k.cash], ['Sales', '21 December to ' + day(ds(low.n)), sum(s, m => m.x)], ...rows], total: low.cash, est: true, calc: 'Cash left on ' + day(ds(low.n)),
      more: '<h3>Your cash each Sunday after that</h3>' + weeks(low.n) };
  }
};
const weeks = from => { const l = f.days.filter(d => d.n > from && d.n <= dn('2027-02-28') && new Date(d.n * 864e5).getUTCDay() === 0); return `<table class="t"><tbody>${l.map(d => `<tr><th scope="row">${day(ds(d.n))}</th><td class="n">about ${about(d.cash)}</td></tr>`).join('')}</tbody></table>`; };
const newest = l => l.slice().sort((a, b) => a.d < b.d ? 1 : a.d > b.d ? -1 : 0);
function whyOf(key) {
  if (!key.startsWith('cost:')) return WHY[key]();
  const c = key.slice(5), list = newest(k.inM(k.bills, NOW).filter(b => b.cat === c)), e = f.months[0].est[c] || 0, u = k.cats.find(x => x.cat === c).usual;
  return { t: c + ' in December', how: `A usual month is ${peso(u)}.`, rows: [...list.map(b => [b.sup, day(b.d) + (b.no ? ', ' + b.no : ''), b.amt]), ...(e ? [['Still expected', 'from your usual months', e]] : [])], total: sum(list, amtOf) + e, est: e > 0 };
}

// ---------- windows ----------
const dlg = () => $('#dlg');
function win(title, html) { const d = dlg(); d.innerHTML = `<div class="in"><header><h2 id="dt">${h(title)}</h2><button type="button" class="x" data-do="close" aria-label="Close">${ic('x')}</button></header>${html}</div>`; if (!d.open) d.showModal(); d.scrollTop = 0; }
const shut = () => { if (dlg().open) dlg().close(); };
function showWhy(key) {
  const w = whyOf(key);
  if (w.est) { w.rows.forEach(r => { r[2] = Math.round(r[2] / 100) * 100; }); w.total = sum(w.rows, r => r[2]); } // guesses are shown in whole pesos, and the column still adds up
  win(w.t, `<p class="mut">${h(w.how)}</p>${w.rows.length ? `<div class="scroll"><table class="t"><tbody>${w.rows.map(r => `<tr><th scope="row">${h(r[0])}${r[1] ? `<br><span class="small mut">${h(r[1])}</span>` : ''}</th><td class="n">${peso(r[2])}</td></tr>`).join('')}<tr class="sum"><th scope="row">${w.calc || 'Total'}</th><td class="n">${peso(w.total)}</td></tr></tbody></table></div>` : `<p>${h(w.none || 'Nothing here yet.')}</p>`}${w.more || ''}`);
}
function message(title, make) {
  win(title, `<p class="mut">Change the words if you like, then copy it into Messenger, Viber or a text.</p><label class="f">Message<textarea id="msg">${h(make())}</textarea></label><button type="button" class="btn go" data-do="copy">${ic('copy')}Copy message</button><p class="small mut">The app does not send it for you.</p>`);
}
function payWin(kind, id) {
  const x = kind === 'pay' ? k.unpaid.find(b => b.id === id) : k.debts.find(b => b.id === id); if (!x) return;
  U.pay = { kind, id, how: 'gcash' };
  win(kind === 'pay' ? 'Mark as paid' : 'They paid you', `<p><b>${h(x.sup || x.who)}</b>, ${peso(x.left)} left${x.due ? ', due ' + day(x.due) : ''}</p><form id="pform" novalidate style="display:grid;gap:16px"><label class="f">Amount in pesos<input name="amt" class="money" inputmode="decimal" maxlength="14" value="${num(x.left).replace(/\.00$/, '')}"></label><div><p class="small" style="font-weight:600;margin-bottom:6px">How</p>${seg('How it was paid', 'payhow', [['cash', 'Cash'], ['gcash', 'GCash'], ['bank', 'Bank']], 'gcash')}</div><p class="err" role="alert"></p><button class="btn go">Save</button></form><p class="small mut">This only writes it down. The app never moves your money.</p>`);
}
function typeBill(cat) {
  const c = k.t.costs.find(x => x.cat === cat);
  win('Type a bill', `<form id="tform" novalidate><div class="grid2"><label class="f wide">Who is it from<input name="sup" maxlength="60" value="${h(c ? c.sup : '')}"></label><label class="f">Bill number<input name="no" maxlength="30"></label><label class="f">Amount in pesos<input name="amt" class="money" inputmode="decimal" maxlength="14"></label><label class="f">Bill date<input type="date" name="d" max="${TODAY}" value="${TODAY}"></label><label class="f">Due date<input type="date" name="due" value="${ds(T0 + 14)}"></label><label class="f wide">Kind of cost<select name="cat">${opts(kinds(), cat || 'Other costs')}</select></label><label class="f wide">Is it paid<select name="paid">${opts([['', 'Not yet'], ['cash', 'Yes, cash'], ['gcash', 'Yes, GCash'], ['bank', 'Yes, bank']], '')}</select></label></div><p class="err" role="alert" style="margin-top:12px"></p><button class="btn go" style="width:100%;margin-top:14px">Save bill</button></form>`);
}
function askWin() {
  const b = k.t.buy, qs = V.q({ price: peso(b.price * 100), item: b.item });
  win('Ask about your money', `${U.said >= 0 ? `<div class="reply" aria-live="polite"><p class="q">${h(qs[U.said])}</p>${answer(U.said)}</div>` : ''}<div class="qs">${qs.map((q, i) => i === U.said ? '' : `<button type="button" data-do="q" data-v="${i}">${h(q)}</button>`).join('')}</div><p class="small mut">Each answer is worked out from the entries, with fixed sentences. No AI is used in this demo.</p>`);
}
function answer(n) {
  const d = f.months[0], s = k.salesIn(NOW), c = k.costsIn(NOW), held = box('held')[0];
  if (n === 0) return `<p>${h(V.a0({ s, c, p: s - c, rest: d.costs - c, end: d.profit }))}</p>`;
  if (n === 1) { const b = bridge(k, NOW), vals = [b.profit, b.owe, b.owed, b.home, b.change]; return `<p>${h(V.a1)}</p><table><tbody>${V.bridge(b).map((t, i) => `<tr><td>${h(t)}</td><td class="n">${vals[i] > 0 && i ? '+' : ''}${peso(vals[i])}</td></tr>`).join('')}</tbody></table>`; }
  if (n === 2) return `<p>${h(V.a2({ list: k.unpaid.slice(0, 4), held: held && held.sup }))}</p>`;
  if (n === 3) { const o = k.debts[0]; return `<p>${h(V.a3(o ? { n: new Set(k.debts.map(x => x.who)).size, sum: sum(k.debts, x => x.left), who: o.who, amt: o.left, days: T0 - dn(o.due), due: o.due } : { n: 0 }))}</p>`; }
  if (n === 4) { const x = canBuy(f.days, k.t.buy.price * 100, 1); return `<p>${h(V.a4(x).join(' '))} ${h(x.paid)}</p>`; }
  const over = k.cats.map(x => ({ cat: x.cat, more: k.costsIn(NOW, x.cat) - x.usual, u: x.usual })).filter(x => x.u && x.more > 2e4 && x.more > x.u * .05).sort((a, b) => b.more - a.more)[0], u = k.inbox.find(i => i.flag === 'up' && !i.agreed && ['up', 'ok'].includes(i.st));
  return `<p>${h(V.a5({ cat: over && over.cat, more: over && over.more, up: u && { what: u.what, old: peso(u.old * 100), now: peso(u.lines[0][2] * 100) } }))}</p>`;
}
function bizWin() {
  win('Businesses', `<p class="mut">One app. Each business has its own inbox, books and numbers.</p><ul class="biz">${Object.entries(S.biz).map(([id, b]) => `<li><button type="button" class="one" data-do="open" data-id="${id}"${id === S.cur ? ' aria-current="true"' : ''}><strong>${h(b.name)}</strong><span class="small mut">${h(TYPES[b.type].label.replace(' (start empty)', ''))}, ${h(slug(b.name))}@bills.example</span></button>${['gym', 'cafe'].includes(id) ? '' : `<button type="button" class="x" style="border-radius:12px;height:auto" data-do="drop" data-id="${id}" aria-label="Remove ${h(b.name)}">${ic('x')}</button>`}</li>`).join('')}</ul>
    <form id="nform" novalidate style="display:grid;gap:14px;border-top:1px solid var(--rule);padding-top:18px"><h3>Add a business</h3><div class="grid2"><label class="f">Its name<input name="name" maxlength="36" autocomplete="off"></label><label class="f">What kind<select name="type">${opts(Object.entries(TYPES).map(([id, t]) => [id, t.label]), 'gym')}</select></label></div><p class="err" role="alert"></p><button class="btn go">Add</button><p class="small mut">It starts with made-up numbers for that kind of business, under the name you type.</p></form>
    <button type="button" class="lnk" data-do="reset" style="justify-self:start">Start the demo over</button>`);
}
function aboutWin() {
  win('What is real in this demo', `<h3>Real</h3><p>The sums, the projections, the answers and the files. Change something and every screen follows. Changes are saved only on this device.</p>
    <h3>Pretend</h3><p>The businesses, emails and documents are made up. No email is connected. No AI reads anything here: the reading was prepared in advance. The day is fixed at 20 December 2026.</p>
    <h3>How the real app would work</h3><p>You forward bills to your own address or snap a photo. AI reads them. You check and approve. Nothing enters your books without you.</p>
    <h3>What it does not do</h3><p>It does not file taxes, make official invoices, run payroll or move money. It gives your bookkeeper or accountant clean records. It does not replace them.</p>
    <h3>Price</h3><p>${peso(FEE * 100)} a month for each business.</p>`);
}

// ---------- every button ----------
let timer, told = 0;
const hush = () => { clearTimeout(timer); $('#toast').innerHTML = ''; };
function toast(t, id) { const el = $('#toast'); clearTimeout(timer); told = Date.now(); el.innerHTML = `<p>${h(t)}</p>${id ? `<button type="button" data-do="undo" data-id="${id}" data-b="${S.cur}">Undo</button>` : ''}`; timer = setTimeout(() => { if (el.contains(document.activeElement)) return; el.innerHTML = ''; }, id ? 9000 : 5000); }
function done(t, id) { save(); shut(); render(); toast(t, id); }
function doAct(a, t) { const r = act(B(), a); if (r.why) { toast(r.why); return r; } done(t, r.id); return r; }
const go = to => { if (location.hash === '#' + to) route(); else location.hash = to; };
function next() { if (phone.matches) go('bills'); else { U.open = null; if (location.hash !== '#bills') history.replaceState(null, '', '#bills'); render(); } }
const pressed = (el, v) => $$('button', el.parentElement).forEach(b => b.setAttribute('aria-pressed', b === el));

const DO = {
  go: el => go(el.dataset.to), tab: el => go(el.dataset.to), why: el => showWhy(el.dataset.k), close: shut, about: aboutWin, switch: bizWin,
  ask() { U.said = -1; askWin(); }, q(el) { U.said = +el.dataset.v; askWin(); },
  fetch() { const r = act(B(), { a: 'fetch' }); if (r.why) return toast(r.why); const n = derive(B()).inbox.filter(i => i.fresh).length; save(); render(); toast(`${n} new bill collected. It is under “Ready to approve”.`); },
  fake(el) { if (doAct({ a: 'fake', i: el.dataset.id }, 'Stopped. It was never added to your books.').id) next(); }, real(el) { doAct({ a: 'real', i: el.dataset.id }, 'Released. Check it, then approve.'); },
  dup(el) { if (doAct({ a: 'dup', i: el.dataset.id }, 'Copy removed. It will not show under “To pay”.').id) next(); }, notdup(el) { doAct({ a: 'notdup', i: el.dataset.id }, 'Kept. Change the bill number, then approve.'); },
  kept(el) { const i = k.inbox.find(x => x.id === el.dataset.id); doAct({ a: 'kept', i: i.id }, `Good. The amount to approve is now ${peso(i.old * i.qty * 100)}.`); }, total(el) { U.entry.amt = num(+el.dataset.v).replace(/\.00$/, ''); $('#eamt').value = U.entry.amt; $('#lineerr').textContent = ''; pressed(el); },
  pick(el) { U.pick = +el.dataset.v; pressed(el); const i = $('#bform [name=amt]'); i.value = U.pick; $('#bform .err').textContent = ''; },
  undo(el) { // an Undo only ever touches the business it came from
    if (el.dataset.b && el.dataset.b !== S.cur) return hush(); const r = undo(B(), el.dataset.id); if (r.why) return toast(r.why); save(); render(); toast(r.gone.i ? 'Undone. The bill is back where it was.' : r.gone.a === 'pay' ? 'Payment removed. The bill is back under “To pay”.' : 'Removed.'); },
  pay: el => payWin('pay', el.dataset.id), got: el => payWin('got', el.dataset.id), payhow(el) { U.pay.how = el.dataset.v; pressed(el); },
  typebill: el => typeBill(el.dataset.cat),
  askprice(el) { const i = k.inbox.find(x => x.id === el.dataset.id); message('Write to the supplier', () => V.askPrice({ what: i.what, old: peso(i.old * 100), now: peso(i.lines[0][2] * 100), no: i.no, biz: B().name })); },
  askbill() { message('Ask for the bill', () => V.askBill({ word: k.t.missing.word, biz: B().name })); },
  remind(el) { const s = k.debts.find(x => x.id === el.dataset.id); message('Reminder for ' + s.who, () => V.remind({ amt: peso(s.left), what: s.what || s.cat, biz: B().name, due: s.due, past: s.due < TODAY })); },
  async copy() { const t = $('#msg'); let ok = false; try { await navigator.clipboard.writeText(t.value); ok = true; } catch { t.focus(); t.select(); try { ok = document.execCommand('copy'); } catch { } } shut(); toast(ok ? 'Copied. Paste it into your chat.' : 'Could not copy. Select the words and copy them by hand.'); },
  example(el) { U.line = el.textContent; $('#line').value = U.line; reading(); },
  times(el) { buyNow().times = +el.dataset.v; pressed(el); aheadOut(); }, mult(el) { U.mult = +el.dataset.v; pressed(el); aheadOut(); },
  unlever() { U.grow = 0; U.extra = 0; U.draw = null; U.mult = 1; render(); },
  file(el) { const kind = el.dataset.v, text = { entries: entriesCsv, profit: profitCsv, open: openCsv }[kind](k), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' })); a.download = `${slug(B().name)}-${{ entries: 'all-entries', profit: 'profit-by-month', open: 'unpaid-and-unapproved' }[kind]}.csv`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('File saved: ' + a.download); },
  print: () => window.print(),
  open(el) { S.cur = el.dataset.id; clean(); save(); shut(); hush(); go('today'); },
  drop(el) { if (!el.dataset.sure) { el.dataset.sure = 1; el.style.cssText += ';width:auto;padding:0 14px;font-weight:700'; el.textContent = 'Remove?'; return; } const id = el.dataset.id; delete S.biz[id]; if (S.cur === id) { S.cur = 'gym'; clean(); hush(); } save(); render(); bizWin(); },
  reset(el) { if (!el.dataset.sure) { el.dataset.sure = 1; el.textContent = 'Tap again to erase your changes and start over'; return; } S = fresh(); clean(); save(); shut(); go('today'); render(); toast('The demo is back to the start.'); }
};
document.addEventListener('click', e => {
  const el = e.target.closest('[data-do]'); if (el) { DO[el.dataset.do](el); return; }
  if (e.target === dlg()) shut();
});
document.addEventListener('submit', e => {
  e.preventDefault(); const fm = e.target, v = n => fm.elements[n].value.trim(), bad = t => { const x = $('.err', fm); x.textContent = t; x.scrollIntoView({ block: 'nearest' }); };
  if (fm.id === 'quick') return saveEntry();
  if (fm.id === 'bform') { const i = k.inbox.find(x => x.id === fm.dataset.id); if (i.st === 'unclear' && !v('amt')) return bad('Choose the right amount first.');
    const r = act(B(), { a: 'ok', i: i.id, f: { sup: v('sup'), no: v('no'), d: v('d'), due: v('due'), cat: v('cat'), amt: centavos(v('amt')) } }); if (r.why) return bad(r.why); U.pick = null; done(`Approved. ${peso(centavos(v('amt')))} added to December costs.`.replace('December', month(v('d'))), r.id); next(); }
  if (fm.id === 'pform') { const p = U.pay, r = act(B(), p.kind === 'pay' ? { a: 'pay', b: p.id, amt: centavos(v('amt')), how: p.how } : { a: 'got', s: p.id, amt: centavos(v('amt')), how: p.how }); if (r.why) return bad(r.why); done(p.kind === 'pay' ? 'Marked as paid. Cash went down, profit did not change.' : 'Saved. Cash went up.', r.id); }
  if (fm.id === 'tform') { const r = act(B(), { a: 'bill', f: { sup: v('sup'), no: v('no'), d: v('d'), due: v('due'), cat: v('cat'), amt: centavos(v('amt')) }, ...(v('paid') ? { paid: v('paid') } : {}) }); if (r.why) return bad(r.why); done('Bill saved.', r.id); if (location.hash === '#bills-missing') next(); }
  if (fm.id === 'nform') { const name = v('name'); if (!name) return bad('Type the name of the business.'); if (Object.values(S.biz).some(b => b.name.toLowerCase() === name.toLowerCase())) return bad('You already have a business with that name.'); let n = 1; while (S.biz['n' + n]) n++; S.biz['n' + n] = { type: v('type'), name, log: [] }; S.cur = 'n' + n; clean(); save(); shut(); go('today'); render(); toast(v('type') === 'empty' ? name + ' is ready. Type your first sale.' : name + ' added, with made-up numbers.'); }
});
document.addEventListener('input', e => {
  const t = e.target; hush(); // the last message must not cover what is being typed
  if (t.id === 'line') { U.line = t.value; reading(); }
  else if (t.dataset.e) { U.entry[t.dataset.e] = t.value; $('#lineerr').textContent = ''; if (['kind', 'how'].includes(t.dataset.e)) { entryBox(); $('#' + t.id).focus(); } }
  else if (t.id === 'bitem') buyNow().item = t.value; else if (t.id === 'bprice') { buyNow().price = t.value; aheadOut(); }
  else if (t.id === 'lgrow') { U.grow = +t.value / 100; aheadOut(); } else if (t.id === 'lextra') { U.extra = +t.value * 100; aheadOut(); } else if (t.id === 'ldraw') { U.draw = +t.value * 100; aheadOut(); }
  else if (t.id === 'lcush') { B().cushion = +t.value * 100; k.cushion = B().cushion; save(); aheadOut(); }
  else if (t.id === 'rmonth') { U.month = t.value; render(); $('#rmonth').focus(); }
  else if (t.closest('form')) { const x = $('.err', t.closest('form')); if (x) x.textContent = ''; }
});
// Tap a box and the same spot lights up on the document.
document.addEventListener('focusin', e => { $$('.paper mark.on').forEach(m => m.classList.remove('on')); if (e.target.closest?.('#bform')) $(`.paper mark[data-f="${e.target.name}"]`)?.classList.add('on'); });

function render() {
  k = derive(B()); f = forecast(k);
  $('#bizname').textContent = B().name;
  const n = box('held', 'dup', 'up', 'unclear', 'ready').length + (missing() ? 1 : 0);
  $$('.stops button').forEach(b => { if (b.dataset.to === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  const badge = $('#badge'); badge.hidden = !n; badge.innerHTML = n + '<span class="vh"> to check</span>';
  document.body.style.overflow = '';
  wide?.disconnect(); chartRO.disconnect(); drawers = []; // the old charts are about to go
  const v = views[tab](); $('#main').innerHTML = v.html; v.after?.();
  $('#nosave').hidden = canSave;
}
function route() {
  const [t, id] = location.hash.slice(1).split(/-(.*)/); const was = tab, wasOpen = U.open;
  tab = views[t] ? t : 'today'; U.open = tab === 'bills' && id ? id : null; if (U.open !== wasOpen) U.pick = null;
  render();
  if (was !== tab && Date.now() - told > 600) $('#toast').innerHTML = '';
  if (was !== tab || (phone.matches && !U.open && !wasOpen)) { scrollTo(0, 0); $('#title')?.focus({ preventScroll: true }); }
  if (U.open && phone.matches) { $('#detail').scrollTop = 0; $('.back')?.focus({ preventScroll: true }); }
  else if (wasOpen && !U.open && phone.matches) $(`[data-to="bills-${wasOpen}"]`)?.focus();
}
addEventListener('hashchange', () => { shut(); route(); });
phone.addEventListener('change', render);
document.title = APP + ' demo'; $$('[data-app]').forEach(x => x.textContent = APP);
route();
