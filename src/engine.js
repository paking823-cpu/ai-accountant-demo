'use strict';
// The money rules. No screen code in here. All amounts are whole centavos.
// 1. A sale counts on its day. Cash moves only when it is paid.
// 2. An approved bill is a cost on its bill date. Paying it later moves cash, and is not a second cost.
// 3. Held, repeated and unapproved bills never touch the totals.
// 4. Money the owner takes home lowers cash. It is not a cost.
// 5. Money customers owe is not counted in the days ahead until it comes.

if (typeof require !== 'undefined' && typeof TYPES === 'undefined') Object.assign(globalThis, require('./data.js'));

const TODAY = '2026-12-20', NOW = '2026-12', HORIZON = '2027-06', FIRST = '2025-12-01';
const MAX = 1e9; // 10 million pesos, in centavos: anything above is treated as a typing slip

const p2 = n => String(n).padStart(2, '0');
const dn = s => Math.round(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5);
const ds = n => { const t = new Date(n * 864e5); return t.getUTCFullYear() + '-' + p2(t.getUTCMonth() + 1) + '-' + p2(t.getUTCDate()); };
const addM = (m, k) => { const t = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7) - 1 + k, 1)); return t.getUTCFullYear() + '-' + p2(t.getUTCMonth() + 1); };
const dim = m => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)).getUTCDate();
const onDay = (m, d) => m + '-' + p2(Math.min(d, dim(m)));
const validDate = s => /^\d{4}-\d\d-\d\d$/.test(s) && ds(dn(s)) === s;
const T0 = dn(TODAY);
const sum = (a, f = x => x) => a.reduce((t, x) => t + f(x), 0);

function rng(seed) {
  return () => {
    seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// ---------- sample history, the same every time ----------
const baseCache = {};
function base(type) {
  if (baseCache[type]) return baseCache[type];
  const t = TYPES[type], r = rng(t.seed), sales = [], bills = [], pays = [], gots = [], draws = [];
  const months = Array.from({ length: 13 }, (_, i) => addM('2025-12', i));

  for (let n = dn('2025-12-01'); n <= T0; n++) {
    const d = ds(n), mi = months.indexOf(d.slice(0, 7)), day = +d.slice(8), dow = new Date(n * 864e5).getUTCDay();
    for (const c of t.sales) {
      if (!c.base) continue;
      const pay = (day === 15 || day === 16 || day === 30 || day === 1) ? c.payday : 1;
      const x = c.base * t.grow[mi] * c.wk[dow] * pay * (.8 + r() * .4);
      const amt = Math.round(x / c.step) * c.step * 100;
      const how = c.how || (r() < c.gcash ? 'gcash' : 'cash');
      if (amt > 0) sales.push({ id: 's' + sales.length, d, cat: c.cat, amt, how });
    }
  }
  t.credit.forEach((c, i) => {
    const id = 'k' + i, cat = t.sales[0].cat;
    sales.push({ id, d: c.d, cat, amt: c.amt * 100, how: 'credit', who: c.who, what: c.what, due: ds(dn(c.d) + c.due) });
    if (c.got) gots.push({ id: 'g' + i, d: c.got, sale: id, amt: c.amt * 100, how: 'bank' });
  });
  t.costs.forEach(c => months.forEach((m, mi) => c.days.forEach((day, k) => {
    if (m === NOW && c.dec && !c.dec.includes(k)) return;
    const d = onDay(m, day), pesos = Array.isArray(c.amt) ? c.amt[mi] : c.amt;
    if (!pesos || dn(d) > T0) return;
    const id = 'b' + bills.length, due = ds(dn(d) + c.due), paid = ds(dn(d) + c.pay);
    bills.push({ id, d, due, sup: c.sup, cat: c.cat, amt: pesos * 100, no: m === NOW && c.no || '', src: 'history' });
    if (dn(paid) <= T0) pays.push({ id: 'p' + pays.length, d: paid, bill: id, amt: pesos * 100, how: c.how });
  })));
  if (t.draw) months.forEach(m => [15, 31].forEach(day => {
    const d = onDay(m, day);
    if (dn(d) <= T0) draws.push({ id: 'w' + draws.length, d, amt: t.draw * 100 });
  }));
  return baseCache[type] = { sales, bills, pays, gots, draws };
}

// ---------- the owner's actions, replayed on top of the sample history ----------
function derive(biz) {
  const t = TYPES[biz.type], b = base(biz.type);
  const k = { type: biz.type, t, name: biz.name, cushion: biz.cushion ?? t.cushion * 100, open: t.open * 100,
    sales: b.sales.slice(), bills: b.bills.slice(), pays: b.pays.slice(), gots: b.gots.slice(), draws: b.draws.slice(),
    inbox: t.inbox.map(i => ({ ...i, st: i.late ? 'away' : i.flag })), fetched: false, priceUp: [], stopped: [], kept: [] };
  const find = id => k.inbox.find(i => i.id === id);

  for (const a of biz.log) {
    const i = a.i && find(a.i);
    if (a.a === 'fetch') { k.fetched = true; k.inbox.forEach(x => { if (x.st === 'away') { x.st = x.flag; x.fresh = true; } }); }
    else if (a.a === 'ok') {
      i.st = 'ok'; i.bill = a.id;
      k.bills.push({ id: a.id, ...a.f, src: i.hand ? 'photo' : 'email', box: i.id, added: true });
      if (i.paid) k.pays.push({ id: a.id + 'p', d: a.f.d, bill: a.id, amt: a.f.amt, how: i.paid, added: true });
      if (i.old && a.f.amt > i.old * i.qty * 100) k.priceUp.push({ cat: a.f.cat, amt: Math.round((a.f.amt / i.qty - i.old * 100) * i.perMonth), i });
    }
    else if (a.a === 'fake') { i.st = 'fake'; k.stopped.push({ d: a.d, what: 'Fake invoice, ' + i.sup + ' ' + i.no, amt: i.amt * 100 }); }
    else if (a.a === 'real') { i.st = 'ready'; i.checked = true; }
    else if (a.a === 'kept') { i.st = 'ready'; i.agreed = i.old * i.qty; k.kept.push({ what: i.what, sup: i.sup, amt: Math.round((i.amt / i.qty - i.old) * i.perMonth * 100) }); } // the supplier went back to the old price
    else if (a.a === 'dup') { i.st = 'dropped'; k.stopped.push({ d: a.d, what: 'Sent twice, ' + i.sup + ' ' + i.no, amt: i.amt * 100 }); }
    else if (a.a === 'notdup') { i.st = 'ready'; i.checked = true; }
    else if (a.a === 'bill') {
      k.bills.push({ id: a.id, ...a.f, src: 'typed', added: true });
      if (a.paid) k.pays.push({ id: a.id + 'p', d: a.f.d, bill: a.id, amt: a.f.amt, how: a.paid, added: true });
    }
    else if (a.a === 'pay') k.pays.push({ id: a.id, d: a.d, bill: a.b, amt: a.amt, how: a.how, added: true });
    else if (a.a === 'sale') k.sales.push({ id: a.id, d: a.d, cat: a.cat, amt: a.amt, how: a.how, who: a.who, what: a.what, due: a.due, added: true });
    else if (a.a === 'got') k.gots.push({ id: a.id, d: a.d, sale: a.s, amt: a.amt, how: a.how, added: true });
    else if (a.a === 'draw') k.draws.push({ id: a.id, d: a.d, amt: a.amt, added: true });
  }

  const paid = {}, got = {};
  k.pays.forEach(p => paid[p.bill] = (paid[p.bill] || 0) + p.amt);
  k.gots.forEach(g => got[g.sale] = (got[g.sale] || 0) + g.amt);
  k.unpaid = k.bills.map(x => ({ ...x, left: x.amt - (paid[x.id] || 0) })).filter(x => x.left > 0).sort((x, y) => x.due < y.due ? -1 : x.due > y.due ? 1 : 0);
  k.debts = k.sales.filter(s => s.how === 'credit').map(s => ({ ...s, left: s.amt - (got[s.id] || 0) })).filter(s => s.left > 0).sort((x, y) => x.due < y.due ? -1 : x.due > y.due ? 1 : 0);

  const upto = (list, d) => list.filter(x => x.d <= d), amt = x => x.amt;
  k.cashAt = d => k.open + sum(upto(k.sales, d).filter(s => s.how !== 'credit'), amt) + sum(upto(k.gots, d), amt) - sum(upto(k.pays, d), amt) - sum(upto(k.draws, d), amt);
  k.owedAt = d => sum(upto(k.sales, d).filter(s => s.how === 'credit'), amt) - sum(upto(k.gots, d), amt);
  k.oweAt = d => sum(upto(k.bills, d), amt) - sum(upto(k.pays, d), amt);
  k.cash = k.cashAt(TODAY);
  k.inM = (list, m) => list.filter(x => x.d.slice(0, 7) === m);
  k.salesIn = (m, cat) => sum(k.inM(k.sales, m).filter(s => !cat || s.cat === cat), amt);
  k.costsIn = (m, cat) => sum(k.inM(k.bills, m).filter(s => !cat || s.cat === cat), amt);
  k.drawsIn = m => sum(k.inM(k.draws, m), amt);

  // what is usual: the last three full months
  const last3 = [1, 2, 3].map(x => addM(NOW, -x));
  const sales3 = sum(last3, m => k.salesIn(m));
  const known = t.costs.reduce((m, c) => (m[c.cat] = m[c.cat] || { cat: c.cat, fixed: !!c.fixed, once: !!c.once, days: [] }, m[c.cat].days.push(...c.days.map(d => d + (c.pay || 0))), m), {});
  k.bills.forEach(x => { if (!known[x.cat]) known[x.cat] = { cat: x.cat, fixed: true, once: false, days: [20] }; });
  k.cats = Object.values(known).map(c => {
    const three = sum(last3, m => k.costsIn(m, c.cat));
    return { ...c, usual: Math.round(three / 3), share: !c.fixed && sales3 ? three / sales3 : 0 };
  });
  k.usualDraw = Math.round(sum(last3, m => k.drawsIn(m)) / 3);

  // the usual pace of sales
  const first = k.sales.length ? Math.min(...k.sales.map(s => dn(s.d))) : T0;
  const span = n => Math.max(1, Math.min(n, T0 - first + 1));
  k.paceDays = span(90);
  k.pace = sum(k.sales.filter(s => dn(s.d) > T0 - k.paceDays), amt) / k.paceDays;
  k.decPace = k.salesIn(NOW) / span(+TODAY.slice(8));
  k.year = sum(k.sales.filter(s => s.d > '2025-12-20'), amt);
  return k;
}

// ---------- what comes next ----------
// Splits a total over n days so the days always add back to the total.
const spread = (total, n) => Array.from({ length: n }, (_, i) => Math.round(total * (i + 1) / n) - Math.round(total * i / n));

function forecast(k, o = {}) {
  const mult = o.mult ?? 1, grow = o.grow || 0, extra = o.extra || 0, draw = o.draw ?? k.usualDraw;
  const until = o.until || HORIZON, end = dn(until + '-' + dim(until)), size = end - T0 + 1, flow = new Array(size).fill(0);
  const moves = []; // every expected payment in or out, so any day ahead can be explained
  const put = (d, x, t, sale) => { const n = Math.max(1, dn(d) - T0); if (n < size && x) { flow[n] += x; moves.push({ n: T0 + n, t, x, sale: !!sale }); } };
  const parts = (total, n) => spread(total, n);
  const months = [];
  let later = 0; // unpaid bills due after the last month shown

  k.unpaid.forEach(b => { if (dn(b.due) > end) later += b.left; else put(b.due, -b.left, b.sup); });

  for (let mi = 0, m = NOW; m <= until; m = addM(m, 1), mi++) {
    const now = m === NOW, from = now ? +TODAY.slice(8) : 0, n = dim(m) - from;
    const ahead = Math.round(now ? k.decPace * n * mult : k.pace * n * mult * (1 + grow) ** mi);
    parts(ahead, n).forEach((x, i) => put(onDay(m, from + i + 1), x, 'Sales', true));
    const sales = (now ? k.salesIn(m) : 0) + ahead, est = {};
    let costs = now ? k.costsIn(m) : 0;
    for (const c of k.cats) {
      const had = now ? k.costsIn(m, c.cat) : 0;
      const target = c.fixed ? c.usual : Math.round(c.share * sales);
      let x = c.once && had ? 0 : Math.max(0, target - had);
      if (!now) x += sum(k.priceUp.filter(p => p.cat === c.cat), p => p.amt);
      if (!x) continue;
      est[c.cat] = x; costs += x;
      const days = [...new Set(c.days.map(d => Math.min(d, dim(m))))].filter(d => d > from);
      parts(x, Math.max(1, days.length)).forEach((y, i) => put(onDay(m, days[i] || 31), -y, c.cat));
    }
    if (!now && extra) { costs += extra; est['New monthly cost'] = extra; put(onDay(m, 15), -extra, 'New monthly cost'); }
    const home = now ? Math.max(0, draw - k.drawsIn(m)) : draw;
    if (now) put(onDay(m, 31), -home, 'You take home'); else parts(home, 2).forEach((x, i) => put(onDay(m, i ? 31 : 15), -x, 'You take home'));
    months.push({ m, sales, ahead, costs, est, profit: sales - costs, home });
  }

  const days = []; let c = k.cash;
  flow.forEach((x, i) => { c += x; days.push({ n: T0 + i, cash: c }); });
  months.forEach(x => {
    const own = days.filter(d => ds(d.n).slice(0, 7) === x.m);
    x.end = own[own.length - 1].cash;
    x.low = own.reduce((a, d) => d.cash < a.cash ? d : a);
  });
  return { days, months, later, draw, moves };
}

const lowest = (days, from = T0, to = Infinity) => days.filter(d => d.n >= from && d.n <= to).reduce((a, d) => !a || d.cash < a.cash ? d : a, null);

// Buying on a given day: the lowest cash from that day until the last payment, and at least until the end of June.
const JUNE = dn(HORIZON + '-' + dim(HORIZON));
const payDates = (start, times) => Array.from({ length: times }, (_, i) => dn(onDay(addM(ds(start).slice(0, 7), i), +ds(start).slice(8))));
function tryBuy(days, start, price, times) {
  const each = spread(price, times), dates = payDates(start, times), end = Math.max(dates[times - 1], JUNE), after = [];
  let paid = 0, j = 0, low = null;
  for (const d of days) {
    if (d.n < start || d.n > end) continue;
    while (j < times && dates[j] <= d.n) paid += each[j++];
    const x = { n: d.n, cash: d.cash - paid }; after.push(x); if (!low || x.cash < low.cash) low = x;
  }
  return { days: after, low, end, open: dates[times - 1] > days[days.length - 1].n };
}
// Tries every day up to the end of June. `days` must run until the last payment of the latest start.
function afford(days, price, times, cushion) {
  const now = tryBuy(days, T0, price, times); let first = null;
  for (let s = T0; s <= JUNE && !first; s++) { const x = s === T0 ? now : tryBuy(days, s, price, times); if (x.low && x.low.cash >= cushion) first = { s, low: x.low }; }
  return { now, first, without: lowest(days, T0, now.end) };
}

const breakEven = (fixed, share, days) => share >= 1 ? null : Math.round(fixed / (1 - share) / days);
function daily(k) {
  const up = sum(k.priceUp, p => p.amt), fixed = sum(k.cats.filter(c => c.fixed), c => c.usual) + up, share = sum(k.cats, c => c.share), n = dim(NOW);
  return { fixed, up, share, costs: breakEven(fixed, share, n), home: breakEven(fixed + k.usualDraw, share, n), pace: Math.round(k.pace), n };
}

// Why cash and profit differ in one month. The lines always add up to the change in cash.
function bridge(k, m) {
  const before = ds(dn(m + '-01') - 1), last = m === NOW ? TODAY : m + '-' + dim(m);
  const profit = k.salesIn(m) - k.costsIn(m);
  return { profit, owe: k.oweAt(last) - k.oweAt(before), owed: -(k.owedAt(last) - k.owedAt(before)), home: -k.drawsIn(m),
    change: k.cashAt(last) - k.cashAt(before), from: k.cashAt(before), to: k.cashAt(last) };
}

// The first day the last twelve months of sales pass the VAT line.
function vatLine(k, f) {
  const line = VAT_LINE * 100, by = {}; if (k.year > line) return { year: k.year, when: TODAY, passed: true };
  k.sales.forEach(s => by[s.d] = (by[s.d] || 0) + s.amt); f.moves.forEach(m => { if (m.sale) by[ds(m.n)] = (by[ds(m.n)] || 0) + m.x; });
  let roll = k.year;
  for (const { n } of f.days.slice(1)) { const d = ds(n); roll += (by[d] || 0) - (by[(+d.slice(0, 4) - 1) + d.slice(4)] || 0); if (roll > line) return { year: k.year, when: d, roll }; }
  return { year: k.year, when: null };
}

// ---------- checking what the owner types ----------
function centavos(x) {
  const s = String(x ?? '').replace(/[₱,\s]/g, '').replace(/^php/i, '');
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const c = Math.round(parseFloat(s) * 100);
  return c > 0 && c <= MAX ? c : null;
}

// "sold 3500 gcash", "spent 450 ice", "Ana owes 600". Fixed word rules, no AI. Common Tagalog and Bisaya words work too.
// When a line can mean two things, the choice is left empty and `ask` says why. It never guesses which way the money went.
const any = (...x) => new RegExp('(?:^|[^\\p{L}])(?:' + x.join('|') + ')(?![\\p{L}])', 'iu');
const WORD = {
  refund: /\b(refund(ed)?|return(ed)?|isinauli|ibinalik|giuli)\b/i,
  move: /\bcash[- ]?(in|out)\b|\b(deposit(ed)?|nag-?deposit|lipat|balhin|transfer(red)? (to|from)|to (the |my |our )?(bank|g-?cash|maya))\b/i,
  own: /\b(borrow(ed)?|hiram|nanghiram|humiram|hulam|nanghulam|mihulam|capital|puhunan|change fund)\b/i,
  lend: /\b(lent|lend|loan(ed)?|pautang|nagpautang|gipautang)\b/i,
  owe: /\b(owes?|owed|credit|on account|utang|nangutang|lista|palista)\b/i,
  late: any('unpaid', 'not (?:yet )?paid(?: yet)?', "(?:has|have|had|did)(?:n['’]?t| not) (?:yet )?(?:pay|paid)(?: yet)?", 'no payment yet', "(?:will|gonna|\\p{L}+['’]ll) pay", 'pay(?:ing|ment|s)? (?:it |me |us |them )?(?:later|soon|tomorrow|to follow|next \\p{L}+|on \\p{L}+day|(?:on |this )(?:mon|tues?|wed|thurs?|fri|sat|sun)(?:day)?)', // not paid yet
    'wa(?:la)? pay?(?: (?:siya|sya|sila|ko|ako))?(?: \\p{L}*bay[ar]\\p{L}*)?', '(?:sa |pag |karong )?\\p{L}+ pa (?:ang |siya |sya )?\\p{L}*bay[ar]\\p{L}*', 'sunod (?:na |nga )?(?:ang )?\\p{L}*bay[ar]\\p{L}*', '(?:(?:via|thru|through) )?(?:g[ -]?cash|cash|bank|transfer|maya) (?:later|mamaya|unya|puhon|bukas|ugma|tomorrow)', '(?:hindi|di|dili) pa(?: (?:siya|sya|sila|ko|ako))? \\p{L}*bay[ar]\\p{L}*', '(?:bayad|bayaran|bayran|magbayad) (?:later|mamaya|unya|puhon|bukas|ugma|sunod \\p{L}+|next \\p{L}+)', '(?:magbabayad|babayaran|mobayad|mubayad|bayaran pa|bayran pa)(?: (?:later|mamaya|unya|puhon|bukas|ugma|sunod \\p{L}+|next \\p{L}+))?'),
  mine: /\b(i|we) owe\b|^\s*owe\b|\butang (ko|nako|namin|namo)\b/i,
  got: /\b(received?|collected?|collection|nakolekta|nasingil|natanggap|nadawat)\b/i,
  paid: /\b(paid|pays?|payment|settled|bayad|nagbayad|nibayad|mibayad|gibayran|binayaran)\b/i,
  took: /\b(take ?home|took|withdrew|withdraw|kuha|kinuha|gikuha|nikuha|kumuha)\b/i,
  buy: /\b(bought|buy|palit|nagpalit|mipalit|nipalit|bili|bumili|binili)\b/i,
  cost: /\b(spent|spend|bought|buy|expenses?|costs?|bills?|salary|wages?|rent|gasto|gastos|gumastos|palit|nagpalit|mipalit|nipalit|bili|bumili|binili|sweldo|sahod)\b/i,
  sale: /\b(sold|sales?|sell|sells|income|earned|benta|nabenta|halin|nahalin|baligya|nabaligya|kita)\b/i
};
const MONEY = '(?:₱|php\\s?|\\bp)?(\\d{1,3}(?:,\\d{3})+(?:\\.\\d{1,2})?|\\d+(?:\\.\\d{1,3})?)(\\s?k\\b)?';
const MONTHS = '(jan(?:uary)?|feb(?:ruary)?|march|april|june|july|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], DOW = { su: 0, mo: 1, tu: 2, we: 3, th: 4, fr: 5, sa: 6, li: 0, do: 0, lu: 1, ma: 2, mi: 3, me: 3, hu: 4, hw: 4, bi: 5, by: 5 };
const WEEKDAY = [/(?:\b(this past|last|past|on|this|next|due|by|until|till|every)\s+)?\b(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/i,
  /\b(last|past|on|this|next|due|by|until|till|every|noong|nung|niadtong|sa|pag|karong|sunod(?: na| nga)?)\s+(sun|mon|tues?|wed|thurs?|thu|fri|sat|lunes|martes|miyerkules|miyerkoles|merkules|huwebes|hwebes|biyernes|byernes|sabado|linggo|domingo)\b/i];
const NAME = "([\\p{L}][\\p{L}.' -]{0,30}?)", STOP = "(?=\\s+(?:[\\d₱]|(?:php|gcash|g-cash|cash|bank|maya|card|for|on|at|in|to|and|the|his|her|their|yesterday|today|last|via|sa|ng|og|ug|na|nga|para|utang|nangutang|nakautang|owes?|owed|balance|credit|kahapon|gahapon)\\b)|\\s*[,.]?\\s*$)";
const CODE = /\p{L}+-?\d+[\p{L}\d-]*/giu, plain = w => /^(p|php)\d/i.test(w) ? w : ' '; // bill numbers like CS-5518 are not money

// Finds the day in the line: when it happened, or a day still to come. Also gives the line back without those words.
function readDay(s, late) {
  let d = TODAY, next = '', m; const asks = [], cut = () => { s = s.replace(m[0], ' '); };
  const which = () => { d = ''; asks.push('Which day was it? Pick the date.'); }, on = x => { if (!validDate(x)) which(); else if (x <= TODAY) d = x; else next = x; };
  const year = '(?:,?\\s+(202[5-7])\\b)?', md = () => s.match(new RegExp('\\b(?:on |due |by |until )?' + MONTHS + '\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?![,.]?\\d)' + year, 'i')), dm = () => s.match(new RegExp('\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+' + MONTHS + '\\b' + year, 'i'));
  const date = (n, w, y) => (y || '2026') + '-' + p2(['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].indexOf(w.slice(0, 3).toLowerCase()) + 1) + '-' + p2(n);
  if (!/\b(noong|nung) makalawa\b/i.test(s) && (m = s.match(/\b(day after tomorrow|makalawa|tomorrow|bukas|ugma|next week|next month)\b/i))) { next = ds(T0 + (/week/i.test(m[0]) ? 7 : /month/i.test(m[0]) ? 31 : /after|makalawa/i.test(m[0]) ? 2 : 1)); cut(); }
  if (m = s.match(/\b(\d{1,3}|an?|one|two|three|four|five|six|seven|eight|nine|ten)\s+(day|week)s?\s+ago\b/i)) { on(ds(T0 - (+m[1] || { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 }[m[1].toLowerCase()] || 1) * (/week/i.test(m[2]) ? 7 : 1))); cut(); }
  else if (m = s.match(/\bday before yesterday\b/i)) { d = ds(T0 - 2); cut(); }
  else if (m = s.match(/\b(yesterday|last night|kahapon|gahapon|kagahapon|kagab[ -]?ii?)\b/i)) { d = ds(T0 - 1); cut(); }
  else if (m = s.match(/\b((?:last|past|few|some) (?:week|month|year|time|days?)(?: ago)?|(?:the )?other (?:day|night)|(?:weeks|months) ago|(?:noong|nung) (?:isang \w+|makalawa)|(?:niaging|miaging|nakaraang) \w+)\b/i)) { which(); cut(); }
  else if (m = s.match(WEEKDAY[0]) || s.match(WEEKDAY[1])) {
    const want = DOW[m[2].slice(0, 2).toLowerCase()], w = (m[1] || '').toLowerCase(), was = /last|past|noong|nung|niadtong/.test(w), gone = ((T0 + 4) % 7 - want + 7) % 7 || (was ? 7 : 0);
    if (w === 'every') which(); else if (!was && (late || /next|this|due|by|until|till|pag|karong|sunod/.test(w))) next = ds(T0 + 7 - gone); else { d = ds(T0 - gone); asks.push('Is ' + WEEK[want] + ', ' + +d.slice(8) + ' December the right day?'); }
    cut();
  }
  else if (m = md()) { on(date(m[2], m[1], m[3])); cut(); }
  else if (m = dm()) { on(date(m[1], m[2], m[3])); cut(); }
  else if ((m = s.match(/(?:^|[^\d\/])((1[0-2]|0?[1-9])\/(3[01]|[12]\d|0?[1-9])(?:\/(?:20)?(2[5-7]))?)(?![\d\/])/)) && !/^[13]\/[234]$/.test(m[1])) { on('20' + (m[4] || 26) + '-' + p2(m[2]) + '-' + p2(m[3])); cut(); }
  else if (/\d\s+(sun|mon|tues?|wed|thurs?|thu|fri|sat)\.?\s*$|\b(ago|payday|kinsenas|katapusan|(last|past|previous|earlier) \w+|this (week|month|year))\b/i.test(s)) which(); // a day is named, but not one we can work out
  return { s, d, next, asks };
}
function readLine(text, t, debts = []) {
  const note = String(text || '').normalize('NFKC').replace(/[\u2010-\u2015\u2212]/g, '-').replace(/\u2044/g, '/').replace(/\s+/g, ' ').trim(), asks = []; let all = ' ' + note.replace(/credit card/gi, 'card').replace(/\bg[ -]?credit\b/gi, 'gcash').replace(/\b(grab|food)\s(food|panda)\b/gi, '$1$2').replace(/(\d)\s*(?:thousand|ka libo|libo|mil)\b/gi, '$1k').replace(/\b(?:buy|b)\s?\d\s?(?:take|get|t)\s?\d\b/gi, ' ') + ' ';
  if (note.length > 200) return null;
  const centavo = (x, k) => Math.round(parseFloat(!k && /^\d+\.\d{3}$/.test(x) ? x.replace('.', '') : x.replace(/,/g, '')) * (k ? 1000 : 1) * 100);

  // not paid yet, and which day. Those words go first, so “pay later” is never read as a payment.
  const unpaid = all.match(WORD.late), late = !!unpaid, when = readDay(late ? all.replace(unpaid[0], ' ') : all, late); let { s, d } = when;
  if (late && !when.next) when.next = readDay(unpaid[0] + ' ', true).next;

  // how much
  let amt = null, picks = []; const off = s.match(/(\d{1,2}(?:\.\d+)?)\s*%/), less = /\b(less|minus|off|discount(?:ed)?)\b/i.test(s), times = s.match(new RegExp('(?:^|\\s)(\\d{1,4})\\s*(?:x|×|\\*|@)\\s*' + MONEY, 'i'));
  const clean = x => x.replace(/\b\d{1,2}(:\d{2})?\s?(am|pm)\b/gi, ' ').replace(/\b\d+\s?(ml|oz|mg|cm|mm)\b/gi, ' ').replace(/\b\d\/\d\b/g, ' ').replace(/\bx\s?(\d{1,3})\b/gi, ' $1 ').replace(/\btag[- ]?(?=\d)/gi, ' each ').replace(/\d{9,}/g, ' ').replace(/\d+(\.\d+)?\s*%/g, ' ').replace(CODE, plain);
  let rest = clean(s); if (times) { amt = +times[1] * centavo(times[2], times[3]); rest = clean(s.replace(times[0], ' ')); }
  const nums = [...rest.matchAll(new RegExp(MONEY, 'gi'))].map(m => ({ v: centavo(m[1], m[2]), small: !m[2] && /^\d{1,2}$/.test(m[1]) && !/[₱p]/i.test(m[0]) })).filter(x => x.v > 0 && x.v !== amt);
  if (!times && !nums.length) return null;
  if (times ? nums.length : nums.length > 1) {
    const [a, b] = nums, two = !times && nums.length === 2, few = two && (a.small && a.v < b.v ? a : b.small && b.v < a.v ? b : null);
    amt = null;
    if (two && less) { const hi = Math.max(a.v, b.v); picks = [{ v: hi * 2 - a.v - b.v, t: 'after the discount' }, { v: hi, t: 'is what was paid' }]; asks.push('Is that before or after the discount?'); }
    else if (!few) asks.push('There is more than one amount here. Save them one at a time.');
    else { const n = few.v / 100, big = few === a ? b.v : a.v; if (/\b(each|apiece|per|every|kada|matag|bawat)\b/i.test(rest)) amt = n * big; else { picks = [{ v: big, t: 'is the total' }, { v: n * big, t: n + ' at ' + (big / 100).toLocaleString('en-US') + ' each' }]; asks.push('Is that the total, or the price of each one?'); } }
  } else if (!times) amt = nums[0].v;
  if (off && amt) { if (less) { picks = [{ v: Math.round(amt * (1 - off[1] / 100)), t: 'after ' + off[1] + '% off' }, { v: amt, t: 'is what was paid' }]; asks.push('Is that before or after the discount?'); } else asks.push('There is a percent here. Type the final amount.'); amt = null; }
  else if (amt && !times && /\b(less|minus|discount(ed)?)\b/i.test(s)) { picks = [{ v: amt, t: 'is what was paid' }]; asks.push('Is that after the discount? If not, type the final amount.'); amt = null; }
  if (amt > MAX) { amt = null; asks.push('That amount looks too big. Check it.'); }
  picks = picks.filter(x => x.v > 0 && x.v <= MAX);

  // who, and which way the money went
  const has = w => WORD[w].test(s), low = x => x.toLowerCase(), notName = x => /^(i|we|he|she|they|you|just|already|also|not|today|yesterday|have|had|it|customer|siya|sya|sila|g-?cash|cash|bank|maya|card|me|us|the|a|an|my|our)$/i.test(x) || WORD.cost.test(x) || WORD.sale.test(x) || WORD.paid.test(x);
  const find = re => { const x = ((s.match(new RegExp(re + STOP, 'iu')) || [])[1] || '').trim(); return notName(x) ? '' : x; };
  const first = (verbs, x) => { const n = ((x.match(new RegExp('^\\s*' + NAME + '\\s+(?:' + verbs + ')', 'iu')) || [])[1] || '').trim().replace(/['’]ll$/, ''); return notName(n) ? '' : n; };
  const lead = first('(?:already |just |has |have )?(?:owes?|owed|paid|pays|settled|took|bought|buys)\\b', s), from = find('\\b(?:from|by|ni|si|nina|sina)\\s+' + NAME), to = find('\\b(?:to|kay|kang)\\s+' + NAME), soft = first("(?:will|gonna|has|have|did|hasn|didn|not|unpaid|pay|wala|credit|utang|nangutang)\\b", all);
  const debt = debts.find(x => low(s).includes(low(x.who)) || [lead, from, to].some(y => y && low(y) === low(x.who))), who = lead || from || to || (debt ? debt.who : '') || soft;
  const opens = /^\s*(?:(?:i|we|just|already|also|have)\s+)*(?:paid|pay|payment|bayad|nagbayad|nibayad|mibayad)\b/i.test(s), sells = !!t.sells && t.sells.test(s), theirs = debt && (low(lead) === low(debt.who) || low(from) === low(debt.who) || low(s).indexOf(low(debt.who)) < s.search(WORD.paid));
  let kind = '', credit = false; const ask = x => { asks.push(x); return ''; }, name = lead || from;
  if (has('refund')) kind = ask('A refund can go either way. Did you give money back, or get money back?');
  else if (has('move') && !has('sale')) kind = ask('Moving your own money between cash, GCash and the bank is not a sale or a cost. Then there is nothing to save.');
  else if (has('own') && !has('sale')) kind = ask('Borrowed money, or your own money put in, is not a sale. Then there is nothing to save.');
  else if (has('lend') && has('paid')) kind = ask('Paying back a loan is not a cost. Only the interest is a cost.');
  else if (has('lend')) { credit = true; kind = ask('Did you sell on credit, or lend cash? Choose “Sale” only if you sold something.'); }
  else if ((has('owe') || late) && (has('paid') || has('got'))) kind = late ? ask('Is this paid, or not paid yet?') : has('mine') || opens && !from ? ask('Did a customer pay you, or did you pay a bill? For a bill already in your books, open Bills and tap “Mark paid”.') : 'got';
  else if (has('owe') || late) {
    credit = true;
    if (has('mine')) kind = 'cost'; else if (has('sale')) kind = has('cost') ? ask('This has a word for a sale and a word for a cost. Which one is it?') : 'sale'; else if (has('cost')) kind = lead ? ask('Did ' + lead + ' buy from you, or buy for the business?') : 'cost';
    else if (to) kind = ask('Does ' + to + ' owe you, or do you owe ' + to + '?'); else kind = who || sells || has('owe') && !COST_WORDS.some(c => c[1].test(s)) ? 'sale' : ask('Is this a sale or a cost?');
  }
  else if (has('sale')) kind = has('cost') ? ask('This has a word for a sale and a word for a cost. Which one is it?') : 'sale';
  else if (debt && (has('paid') || has('got'))) kind = theirs || has('got') ? 'got' : ask('Did ' + debt.who + ' pay you, or did you pay ' + debt.who + '?');
  else if (has('took')) kind = name ? ask('Did ' + name + ' take goods, or take cash?') : /\bwithdr[ae]w\b/i.test(s) || /\bfor\s+(?!(?:me|myself|home|my|us|family|personal|allowance)\b)/i.test(s) ? ask('Did you take it home, or was it for the business?') : 'draw';
  else if (has('cost')) kind = /\bsi\s/i.test(s) || lead ? ask('Did ' + who + ' buy from you, or buy for the business?') : /\bfrom\s+(?!(?:the |my |our )?(?:g-?cash|cash|bank|bpi|bdo|maya|card|drawer)\b)/i.test(s) && !has('buy') ? ask('Did they pay you, or did you pay them?') : 'cost';
  else if (has('paid')) kind = name ? ask('Is this a new sale, or did ' + name + ' pay an old balance?') : sells || /\bbalance\b/i.test(s) ? ask('Did a customer pay you, or did you pay for it?') : /\b(to|for|sa|kay|kang)\b/i.test(s) || /^\s*(?:(?:i|we|just|already)\s+)*paid\b/i.test(s) && /\p{L}/u.test(s.replace(WORD.paid, ' ').replace(/\b(i|we|just|already|g-?cash|cash|bank|card|via|by|php|p)\b/gi, ' ')) ? 'cost' : ask('Did money come in or go out?');
  else if (has('got')) kind = ask('Is this a new sale, or did someone pay an old balance?');
  else if (debt) kind = ask('Is this a new sale, or did ' + debt.who + ' pay an old balance?');
  else if (sells) kind = 'sale';
  else kind = ask('Did money come in or go out?');

  if (kind === 'sale' && !credit && /\b(hulugan|hulog|installments?|partial(ly)?|half paid|down ?payment|dp|kulang|short)\b/i.test(s)) ask('Was all of it paid? If not, save the paid part and the unpaid part as two lines.');

  // a day still to come is the due date when it is not paid yet. Otherwise it cannot be right.
  let due = ''; if (when.next) { if (credit) due = when.next; else { d = ''; asks.push('That day has not come yet. Pick a day up to 20 December.'); } } else asks.push(...when.asks);
  const bank = /\b(bank|transfer|card|debit|cheque|maya|paymaya|bpi|bdo|pnb|rcbc|metrobank|unionbank|landbank|eastwest|chinabank|instapay|pesonet|gotyme|seabank|maribank|cimb|tonik)\b/i, vague = /\b(cashless|qr(\s?ph)?|grab ?pay|shopee ?pay|e-?wallet|scan(ned)?|(paid|pay|payment|via|thru|through|by) online|online (payment|transfer|banking))\b/i;
  const g = /\bg[ -]?cash\b/i, sold = t.sales.find(c => c.words.test(s)) || t.sales[0], mixed = [g.test(s), bank.test(s), /\bcash\b/i.test(s.replace(/\bg[ -]?cash\b|\bcash[- ]?(in|out)\b/gi, ' '))].filter(Boolean).length > 1;
  const how = credit ? 'credit' : mixed ? '' : g.test(s) ? 'gcash' : bank.test(s) ? 'bank' : vague.test(s) || /\b(via|thru|through|using)\s+(?!cash\b)\p{L}/iu.test(s) ? '' : kind === 'sale' && sold.how && !/\bcash\b/i.test(s) ? sold.how : 'cash';
  if (!how && kind !== 'draw' && !(mixed && amt === null)) asks.push(mixed ? 'Two ways of paying are named here. Save each part on its own line.' : 'Was that GCash, the bank or cash?');
  const what = s.replace(who, ' ').replace(CODE, plain).replace(/[₱]|\bphp\b/gi, ' ').replace(/\d[\d,.]*\s?k?\b/gi, ' ').replace(new RegExp(Object.entries(WORD).filter(w => !['cost', 'late'].includes(w[0])).map(w => w[1].source).join('|'), 'gi'), ' ')
    .replace(/\b(spent|spend|bought|buy|expenses?|costs?|gasto|gastos|gumastos|palit|nagpalit|mipalit|nipalit|bili|bumili|binili|cash|g-?cash|bank|card|maya|transfer|bpi|bdo|via|thru|through|qr|ph|cashless|less|minus|off|discount|yesterday|today|last night|kahapon|gahapon|i|we|ko|ako|og|ug|ng|sa|for|on|the|a|an|of|to|from|each|at|x)\b/gi, ' ').replace(/[^\p{L}\p{N}<>=&'"()\/ -]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
  return { kind, amt, picks, how, d, due, ask: asks.join(' '), who: kind === 'cost' ? to || from : who, debt: debt ? debt.id : '', cat: sold.cat, cost: COST_WORDS.filter(c => c[1].test(s)).map(c => c[0]), what, note };
}

// Every change goes through here. Returns a plain message when something is wrong, and changes nothing.
function problem(biz, a) {
  const k = derive(biz), i = a.i && k.inbox.find(x => x.id === a.i);
  const money = x => Number.isInteger(x) && x > 0 && x <= MAX;
  const when = from => a.on === undefined || validDate(a.on) && a.on <= TODAY && a.on >= from ? '' : 'Pick a date from ' + (from === FIRST ? '1 December 2025' : 'the day of the sale') + ' up to 20 December 2026.';
  const ways = ['cash', 'gcash', 'bank'], way = x => ways.includes(x) ? '' : 'Choose how it was paid.';
  const bill = f => {
    if (!f || !String(f.sup || '').trim()) return 'Type who the bill is from.';
    if (!money(f.amt)) return 'Type an amount, like 3500.';
    if (!validDate(f.d || '')) return 'Pick the bill date.';
    if (f.d > TODAY) return 'The bill date is after today.';
    if (f.d < FIRST) return 'The books in this demo start on 1 December 2025.';
    if (!validDate(f.due || '')) return 'Pick the due date.';
    if (f.due < f.d) return 'The due date is before the bill date.';
    if (!String(f.cat || '').trim()) return 'Pick what kind of cost this is.';
    const same = x => String(x || '').trim().toLowerCase(), no = same(f.no);
    const twin = k.bills.find(b => same(b.sup) === same(f.sup) && (no ? same(b.no) === no : b.amt === f.amt && b.d === f.d));
    return twin ? 'You already have this bill from ' + twin.sup + '. Nothing was added.' : '';
  };
  switch (a.a) {
    case 'fetch': return k.fetched ? 'No new emails.' : '';
    case 'ok': return !i || !['up', 'unclear', 'ready'].includes(i.st) ? 'This bill cannot be approved now.' : i.agreed && a.f && a.f.amt > i.agreed * 100 ? 'You said they kept the old price, so this should be ₱' + i.agreed.toLocaleString('en-US') + ' or less. If that changed, tap “Change my answer” first.' : bill(a.f);
    case 'fake': case 'real': return i && i.st === 'held' ? '' : 'This bill is not on hold.';
    case 'kept': return i && i.st === 'up' ? '' : 'This bill has no new price to settle.';
    case 'dup': case 'notdup': return i && i.st === 'dup' ? '' : 'This bill is not marked as sent twice.';
    case 'bill': return bill(a.f) || (a.paid === undefined ? '' : way(a.paid));
    case 'pay': { const b = k.unpaid.find(x => x.id === a.b); return !b ? 'This bill is already paid.' : !money(a.amt) ? 'Type an amount, like 3500.' : a.amt > b.left ? 'That is more than the amount left on this bill.' : way(a.how); }
    case 'got': { const s = k.debts.find(x => x.id === a.s); return !s ? 'This customer has already paid.' : !money(a.amt) ? 'Type an amount, like 3500.' : a.amt > s.left ? 'That is more than this customer owes.' : way(a.how) || when(s.d); }
    case 'sale': return !money(a.amt) ? 'Type an amount, like 3500.' : !a.cat ? 'Pick what you sold.' : a.how === 'credit' && !String(a.who || '').trim() ? 'Type the name of the customer who owes you.'
      : a.how === 'credit' && !(validDate(a.due || '') && a.due >= TODAY) ? 'Pick a due date from today on.' : a.how !== 'credit' && way(a.how) || when(FIRST);
    case 'draw': return money(a.amt) ? when(FIRST) : 'Type an amount, like 3500.';
  }
  return 'That is not something the app can do.';
}
function act(biz, a) {
  const why = problem(biz, a);
  if (why) return { why };
  const id = 'a' + (1 + Math.max(0, ...biz.log.map(x => +x.id.slice(1) || 0)));
  biz.log.push({ ...a, id, d: a.on || TODAY });
  return { id };
}
// Takes one entry out. An entry that something later stands on cannot go first: paid money never comes back by itself.
function undo(biz, id) {
  const at = biz.log.findIndex(x => x.id === id), x = biz.log[at]; if (!x) return { why: 'This was already removed.' };
  if (biz.log.some(y => y.b === id)) return { why: 'You marked a payment on this bill. Remove that payment first.' };
  if (biz.log.some(y => y.s === id)) return { why: 'This customer already paid some of it. Remove that payment first.' };
  if (x.a !== 'ok' && x.i && biz.log.some((y, j) => j > at && y.i === x.i && y.a === 'ok')) return { why: 'This bill is in your books. Take it out first.' };
  biz.log.splice(at, 1); return { gone: x };
}

// ---------- files for the bookkeeper ----------
const cell = x => { let s = String(x ?? ''); if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const csv = rows => '\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n') + '\r\n';
const num = c => (c / 100).toFixed(2);
function entriesCsv(k) {
  const bill = {}; k.bills.forEach(b => bill[b.id] = b);
  const sale = {}; k.sales.forEach(s => sale[s.id] = s);
  const rows = [
    ...k.sales.map(s => [s.d, 'Sale', s.cat, s.who || '', '', s.due || '', num(s.amt), '', s.how === 'credit' ? '' : num(s.amt), '', s.how])
    , ...k.bills.map(b => [b.d, 'Cost', b.cat, b.sup, b.no, b.due, '', num(b.amt), '', '', ''])
    , ...k.pays.map(p => [p.d, 'Bill paid', bill[p.bill].cat, bill[p.bill].sup, bill[p.bill].no, '', '', '', '', num(p.amt), p.how])
    , ...k.gots.map(g => [g.d, 'Customer paid', sale[g.sale].cat, sale[g.sale].who, '', '', '', '', num(g.amt), '', g.how])
    , ...k.draws.map(w => [w.d, 'Owner take-home', '', '', '', '', '', '', '', num(w.amt), ''])
  ].sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
  return csv([['Date', 'Type', 'Kind', 'Supplier or customer', 'Document no.', 'Due date', 'Sale', 'Cost', 'Cash in', 'Cash out', 'Paid by'], ...rows]);
}
function profitCsv(k) {
  const months = Array.from({ length: 13 }, (_, i) => addM('2025-12', i)), cats = k.cats.map(c => c.cat), kinds = [...new Set(k.sales.map(s => s.cat))];
  const line = (name, f) => [name, ...months.map(m => num(f(m)))];
  return csv([['', ...months.map(m => m === NOW ? m + ' (to 20 Dec)' : m)], ...kinds.map(c => line(c, m => k.salesIn(m, c))), line('Total sales', m => k.salesIn(m)),
    ...cats.map(c => line(c, m => k.costsIn(m, c))), line('Total costs', m => k.costsIn(m)), line('Profit', m => k.salesIn(m) - k.costsIn(m))]);
}
function openCsv(k) {
  return csv([['Type', 'Name', 'Document no.', 'For', 'Date', 'Due date', 'Amount left'],
    ...k.unpaid.map(b => ['You owe', b.sup, b.no, b.cat, b.d, b.due, num(b.left)]), ...k.debts.map(s => ['They owe you', s.who, '', s.what || s.cat, s.d, s.due, num(s.left)]),
    ...k.inbox.filter(i => ['held', 'dup', 'up', 'unclear', 'ready'].includes(i.st)).map(i => ['Not yet approved', i.sup, i.no, i.cat, i.d, i.due, num((i.agreed || i.amt) * 100)])]);
}

if (typeof module !== 'undefined') module.exports = { TODAY, NOW, HORIZON, FIRST, JUNE, T0, dn, ds, addM, dim, onDay, validDate, sum, base, derive, forecast, lowest, tryBuy, afford, breakEven, daily, bridge, vatLine, payDates, centavos, readLine, csv, cell, entriesCsv, profitCsv, openCsv, spread, problem, act, undo };
