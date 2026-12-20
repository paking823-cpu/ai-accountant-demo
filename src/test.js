'use strict';
// Run with: node src/test.js
const E = require('./engine.js'), { TYPES, VAT_LINE } = require('./data.js'), { V } = require('./voice.js');
let bad = 0, n = 0;
const eq = (what, got, want) => { n++; const g = JSON.stringify(got), w = JSON.stringify(want); if (g !== w) { bad++; console.log('FAIL', what, '\n  got ', g, '\n  want', w); } };
const ok = (what, x) => eq(what, !!x, true);
const P = x => x * 100, M = '2026-12';
const biz = type => ({ type, name: 'Test', log: [] });
const profit = k => k.salesIn(M) - k.costsIn(M);
const step = (b, a) => { const x = E.derive(b), r = E.act(b, a), y = E.derive(b); return { r, cash: y.cash - x.cash, profit: profit(y) - profit(x), owe: y.oweAt(E.TODAY) - x.oweAt(E.TODAY), owed: y.owedAt(E.TODAY) - x.owedAt(E.TODAY), y }; };
const sale = (amt, how = 'cash', more) => ({ a: 'sale', amt: P(amt), cat: 'Sales', how, ...more });
const bill = (amt, more) => ({ a: 'bill', f: { sup: 'Test supplier', no: '', d: E.TODAY, due: '2026-12-30', cat: 'Other costs', amt: P(amt), ...more } });

// --- Astra's table
{ const b = biz('gym'), s = step(b, { ...sale(3500, 'gcash'), cat: 'Memberships' }); eq('GCash sale', [s.cash, s.profit], [P(3500), P(3500)]); }
{ const b = biz('empty'); let s = step(b, sale(2000, 'credit', { who: 'Ana', due: '2026-12-30' })); eq('credit sale', [s.cash, s.profit, s.owed], [0, P(2000), P(2000)]);
  s = step(b, { a: 'got', s: s.r.id, amt: P(500), how: 'cash' }); eq('collect part', [s.cash, s.profit, s.y.debts[0].left], [P(500), 0, P(1500)]); }
{ const b = biz('empty'); let s = step(b, bill(4000)); eq('approve a cost', [s.cash, s.profit, s.owe], [0, -P(4000), P(4000)]);
  const id = s.r.id; s = step(b, { a: 'pay', b: id, amt: P(1000), how: 'cash' }); eq('pay part', [s.cash, s.profit, s.y.unpaid[0].left], [-P(1000), 0, P(3000)]);
  s = step(b, { a: 'pay', b: id, amt: P(3001), how: 'cash' }); ok('paying too much is refused', s.r.why && s.cash === 0);
  s = step(b, { a: 'pay', b: id, amt: P(3000), how: 'cash' }); eq('paid in full', s.y.unpaid.length, 0); ok('paying twice is refused', E.act(b, { a: 'pay', b: id, amt: P(1), how: 'cash' }).why); }
{ const s = step(biz('gym'), { a: 'draw', amt: P(800) }); eq('take-home', [s.cash, s.profit], [-P(800), 0]); }
{ const b = biz('empty'); b.log.push({ ...sale(40000), id: 'a1', d: '2026-12-01' }); eq('40,000 to 20 December gives 62,000', E.forecast(E.derive(b)).months[0].sales, P(62000)); }
eq('break even 2,000 a day', E.breakEven(P(31000), .5, 31), P(2000)); eq('stock costs 100% of sales', E.breakEven(P(31000), 1, 31), null);
{ const days = [{ n: E.T0, cash: P(20000) }, { n: E.T0 + 1, cash: P(15000) }, { n: E.T0 + 2, cash: P(30000) }];
  ok('10,000 passes', E.tryBuy(days, E.T0, P(10000), 1).low.cash >= P(5000)); ok('10,001 fails', !(E.tryBuy(days, E.T0, P(10001), 1).low.cash >= P(5000))); }

// --- every sample business
for (const type of Object.keys(TYPES)) {
  const t = TYPES[type], b = biz(type), k = E.derive(b), f = E.forecast(k);
  for (let i = 0; i < 13; i++) { const m = E.addM('2025-12', i), r = E.bridge(k, m); eq(type + ' ' + m + ' profit to cash', r.profit + r.owe + r.owed + r.home, r.change); }
  eq(type + ' today matches the last day', f.days[0].cash, k.cash);
  for (const o of [{}, { mult: .8 }, { mult: 1.2, grow: .03, extra: P(5000), draw: P(12345) }]) {
    const g = E.forecast(k, o), T = (key, from) => E.sum(g.months.slice(from), x => x[key]);
    const est = E.sum(g.months, x => E.sum(Object.values(x.est)));
    eq(type + ' forecast adds up ' + JSON.stringify(o), g.days.at(-1).cash, k.cash + T('ahead', 0) - E.sum(k.unpaid, x => x.left) + g.later - est - T('home', 0));
    g.months.forEach(x => eq(type + ' ' + x.m + ' profit', x.profit, x.sales - x.costs));
    eq(type + ' December costs', g.months[0].costs, k.costsIn(M) + E.sum(Object.values(g.months[0].est)));
    ok(type + ' whole centavos', g.days.every(d => Number.isInteger(d.cash)));
    { let c = k.cash, wrong = 0; g.days.forEach(d => { c += E.sum(g.moves.filter(m => m.n === d.n), m => m.x); if (c !== d.cash) wrong++; }); eq(type + ' every day ahead can be explained ' + JSON.stringify(o), wrong, 0); ok(type + ' every move has a name', g.moves.every(m => m.t && m.x)); }
  }
  eq(type + ' 193 days', f.days.length, E.dn('2027-06-30') - E.T0 + 1);
  eq(type + ' kinds of sale add up', E.sum(t.sales, c => k.salesIn(M, c.cat)), k.salesIn(M));
  eq(type + ' kinds of cost add up', E.sum(k.cats, c => k.costsIn(M, c.cat)), k.costsIn(M));
  eq(type + ' unpaid list', E.sum(k.unpaid, x => x.left), k.oweAt(E.TODAY)); eq(type + ' debts list', E.sum(k.debts, x => x.left), k.owedAt(E.TODAY));
  if (type !== 'empty') { let lo = Infinity; for (let d = E.dn('2025-12-01'); d <= E.T0; d++) lo = Math.min(lo, k.cashAt(E.ds(d))); ok(type + ' cash never below zero in the history', lo >= 0); }

  // files for the bookkeeper
  const rows = E.entriesCsv(k).trim().split('\r\n').slice(1).map(r => r.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map(x => x.replace(/,$/, '')));
  const col = i => Math.round(E.sum(rows, r => +r[i] || 0) * 100);
  eq(type + ' CSV sales', col(6), E.sum(k.sales, x => x.amt)); eq(type + ' CSV costs', col(7), E.sum(k.bills, x => x.amt)); eq(type + ' CSV cash', k.open + col(8) - col(9), k.cash);

  // the documents
  for (const i of t.inbox.filter(x => x.lines)) {
    eq(type + ' ' + i.id + ' lines add up', E.sum(i.lines, l => l[1] * l[2]), i.amt); ok(type + ' ' + i.id + ' dates', E.validDate(i.d) && E.validDate(i.due) && i.due >= i.d && i.d <= E.TODAY);
    ok(type + ' ' + i.id + ' known kind of cost', t.costs.some(c => c.cat === i.cat));
  }
  if (!t.inbox.length) continue;
  const F = (id, x) => { const i = t.inbox.find(y => y.id === id); return { sup: i.sup, no: i.no, d: i.d, due: i.due, cat: i.cat, amt: P(i.amt), ...x }; };
  const dup = t.inbox.find(i => i.flag === 'dup'); ok(type + ' first copy of the repeated bill is in the books', k.bills.some(x => x.sup === dup.sup && x.no === dup.no && x.amt === P(dup.amt) && x.d === dup.d));
  let s;
  for (const a of ['ok', 'dup', 'notdup']) { s = step(b, { a, i: 'i1', f: F('i1') }); ok(type + ' held bill: ' + a + ' refused', s.r.why); }
  ok(type + ' repeated bill cannot be approved', step(b, { a: 'ok', i: 'i2', f: F('i2') }).r.why); ok(type + ' bill not yet arrived', step(b, { a: 'ok', i: 'i7', f: F('i7') }).r.why);
  s = step(b, { a: 'fake', i: 'i1' }); eq(type + ' fake bill moves nothing', [s.cash, s.profit, s.owe], [0, 0, 0]); eq(type + ' fake stopped', s.y.stopped.map(x => x.amt), [P(t.inbox[0].amt)]);
  s = step(b, { a: 'dup', i: 'i2' }); eq(type + ' repeated bill moves nothing', [s.cash, s.profit, s.owe], [0, 0, 0]); eq(type + ' stopped total', E.sum(s.y.stopped, x => x.amt), P(t.inbox[0].amt + dup.amt));
  const i5 = t.inbox.find(i => i.id === 'i5'); const dec = E.forecast(E.derive(b)).months[0].costs;
  s = step(b, { a: 'ok', i: 'i5', f: F('i5') }); eq(type + ' internet approved', [s.cash, s.profit, s.owe], [0, -P(i5.amt), P(i5.amt)]); eq(type + ' the estimate is replaced, not added to', E.forecast(s.y).months[0].costs, dec);
  ok(type + ' approving twice refused', step(b, { a: 'ok', i: 'i5', f: F('i5') }).r.why);
  s = step(b, { a: 'ok', i: 'i4', f: F('i4') }); const i4 = t.inbox.find(i => i.id === 'i4'); eq(type + ' paid receipt', [s.cash, s.profit, s.owe], [-P(i4.amt), -P(i4.amt), 0]);
  const i3 = t.inbox.find(i => i.id === 'i3'), jan = E.forecast(E.derive(b)).months[1];
  s = step(b, { a: 'ok', i: 'i3', f: F('i3') }); const up = P((i3.amt / i3.qty - i3.old) * i3.perMonth); eq(type + ' price rise', s.y.priceUp.map(x => x.amt), [up]); eq(type + ' price rise lowers January profit', jan.profit - E.forecast(s.y).months[1].profit, up);
  s = step(b, { a: 'fetch' }); ok(type + ' new email', s.y.inbox.find(i => i.id === 'i7').st === 'ready' && s.cash === 0); ok(type + ' no more email', step(b, { a: 'fetch' }).r.why);
  s = step(b, { a: 'ok', i: 'i7', f: F('i7') }); ok(type + ' new bill approved', !s.r.why);
  const before = E.derive(b), id = E.act(b, { ...sale(100), cat: t.sales[0].cat }).id; E.undo(b, id); eq(type + ' undo', E.derive(b).cash, before.cash);
  const other = E.derive(biz(type)); eq(type + ' another business is untouched', other.cash, k.cash);
}
{ const b = biz('gym'); let s = step(b, { a: 'real', i: 'i1' }); eq('real after a call', s.y.inbox[0].st, 'ready'); const id = step(b, { a: 'ok', i: 'i1', f: { sup: 'Protein supplier', no: 'PS-2291', d: '2026-12-18', due: '2026-12-21', cat: 'Protein stock', amt: P(28500) } });
  ok('then approved', id.y.unpaid.some(x => x.no === 'PS-2291')); E.act(b, { a: 'pay', b: id.r.id, amt: P(28500), how: 'bank' }); const cash = E.derive(b).cash, pay = b.log.at(-1).id;
  ok('a paid bill cannot be taken out first', E.undo(b, id.r.id).why); eq('and cash stays paid', E.derive(b).cash, cash); ok('the answer under an approved bill stays too', E.undo(b, b.log[0].id).why);
  ok('payment first', E.undo(b, pay).gone); ok('then the bill', E.undo(b, id.r.id).gone); ok('then the answer', E.undo(b, b.log[0].id).gone); eq('all back', E.derive(b).cash, E.derive(biz('gym')).cash); ok('removing twice is refused', E.undo(b, pay).why); }
{ const b = biz('empty'), s = step(b, sale(900, 'credit', { who: 'Ana', due: '2026-12-30' })); E.act(b, { a: 'got', s: s.r.id, amt: P(400), how: 'cash' }); ok('a sale with a payment on it stays', E.undo(b, s.r.id).why); eq('its payment stays', E.derive(b).cash, P(400)); }
// --- the supplier goes back to the old price
for (const type of ['gym', 'cafe', 'store']) { const b = biz(type), i = TYPES[type].inbox.find(x => x.id === 'i3'); let s = step(b, { a: 'kept', i: 'i3' }); eq(type + ' kept price moves nothing yet', [s.cash, s.profit, s.owe], [0, 0, 0]); eq(type + ' kept each month', s.y.kept.map(x => x.amt), [P((i.amt / i.qty - i.old) * i.perMonth)]);
  eq(type + ' bill at the old price', s.y.inbox.find(x => x.id === 'i3').agreed, i.old * i.qty); s = step(b, { a: 'ok', i: 'i3', f: { sup: i.sup, no: i.no, d: i.d, due: i.due, cat: i.cat, amt: P(i.old * i.qty) } }); eq(type + ' no price rise in the forecast', s.y.priceUp, []); ok(type + ' kept only once', E.act(b, { a: 'kept', i: 'i3' }).why); }
// --- a price rise you approve raises what a day must sell
{ const b = biz('gym'), x = E.daily(E.derive(b)), i = TYPES.gym.inbox.find(y => y.id === 'i3'); E.act(b, { a: 'ok', i: 'i3', f: { sup: i.sup, no: i.no, d: i.d, due: i.due, cat: i.cat, amt: P(i.amt) } }); const y = E.daily(E.derive(b)); eq('break-even before', x.costs, 574671); eq('break-even after the rise', y.costs, 587399); ok('also with take-home', y.home > x.home); }
// --- can I buy it: every day is tried and every payment is counted
for (const type of ['gym', 'cafe', 'store']) for (const times of [1, 3, 6, 12]) for (const mult of [.8, 1, 1.2]) {
  const k = E.derive(biz(type)), price = P(TYPES[type].buy.price), g = E.forecast(k, { mult, until: E.addM(E.HORIZON, times - 1) }), a = E.afford(g.days, price, times, k.cushion), name = `${type} ${times} payments, sales x${mult}: `;
  ok(name + 'every payment is inside the forecast', !a.now.open && !E.tryBuy(g.days, E.JUNE, price, times).open);
  if (a.first) { ok(name + 'that day works', E.tryBuy(g.days, a.first.s, price, times).low.cash >= k.cushion); if (a.first.s > E.T0) ok(name + 'the day before does not', E.tryBuy(g.days, a.first.s - 1, price, times).low.cash < k.cushion); }
  else ok(name + 'no day before July works', E.tryBuy(g.days, E.JUNE, price, times).low.cash < k.cushion);
  const base = E.forecast(k, { mult }); eq(name + 'looking further does not change June', g.days[base.days.length - 1].cash, base.days.at(-1).cash);
  const slow = (() => { const s = E.payDates(E.T0, times), each = E.spread(price, times); let lo = Infinity; g.days.filter(d => d.n <= Math.max(E.JUNE, s.at(-1))).forEach(d => lo = Math.min(lo, d.cash - E.sum(each.filter((_, i) => s[i] <= d.n)))); return lo; })(); eq(name + 'lowest cash, worked out the long way', a.now.low.cash, slow);
}
eq('paying on the 31st', E.payDates(E.dn('2026-12-31'), 3).map(E.ds), ['2026-12-31', '2027-01-31', '2027-02-28']);
// --- the VAT line, day by day
{ const k = E.derive(biz('gym')), f = E.forecast(k), v = E.vatLine(k, f), day = d => E.sum(k.sales.filter(s => s.d > (+d.slice(0, 4) - 1) + d.slice(4) && s.d <= d), s => s.amt) + E.sum(f.moves.filter(m => m.t === 'Sales' && E.ds(m.n) <= d), m => m.x);
  ok('passes on that day', v.when && day(v.when) > P(VAT_LINE)); ok('not the day before', day(E.ds(E.dn(v.when) - 1)) <= P(VAT_LINE)); eq('total on that day', v.roll, day(v.when)); ok('a small shop stays under', !E.vatLine(E.derive(biz('empty')), E.forecast(E.derive(biz('empty')))).when); }
// --- dates the owner picks
{ const b = biz('empty'); let s = step(b, sale(500, 'cash', { on: '2026-12-19' })); eq('a sale from yesterday', [s.y.cashAt('2026-12-18'), s.y.cashAt('2026-12-19'), s.y.sales[0].d], [0, P(500), '2026-12-19']); for (const on of ['2026-12-21', '2025-11-30', '2026-02-30', '', 'x']) ok('date refused: ' + on, E.act(b, sale(5, 'cash', { on })).why);
  s = step(b, sale(700, 'credit', { who: 'Ana', due: '2026-12-30', on: '2026-12-10' })); ok('paid before the sale is refused', E.act(b, { a: 'got', s: s.r.id, amt: P(5), how: 'cash', on: '2026-12-09' }).why); ok('a bill from before the books is refused', E.act(b, bill(5, { d: '2025-11-30' })).why); }
// --- no sentence ever shows a missing word
{ const x = { empty: 0, when: '2027-01-04', low: 1e6, cushion: 2e6, sup: 'S', old: 'o', now: 'n', amt: 'a', word: 'w', by: 5, no: '1', d: '2', what: 'w', q: 1, unit: 'u', more: 3e5, a: 'a', b: 'b', n: 2, who: 'W', days: 3, biz: 'B', past: 1, due: '2026-12-30', price: 'p', item: 'i', p: 1, s: 2, c: 3, rest: 4e5, end: -5e5, list: [{ sup: 'S', left: 5, due: '2026-12-30' }], held: 'H', sum: 5, already: 0, yes: 0, first: '2027-03-06', owed: 5e5, cat: 'C', up: { what: 'w', old: 1, now: 2 }, owe: -1 };
  for (const [name, f] of Object.entries(V)) { const t = JSON.stringify(typeof f === 'function' ? f(name === 'a3' ? { ...x, amt: 5e5 } : x) : f); ok('sentence ' + name, t.length > 8 && !/undefined|NaN|null|\[object/.test(t)); } }
{ const b = biz('gym'), k = E.derive(b), e = E.forecast(k); const a = amt => E.forecast(step(biz('gym'), { a: 'bill', f: { sup: 'Electric company', no: 'E1', d: E.TODAY, due: '2026-12-30', cat: 'Electricity', amt: P(amt) } }).y).months[0].est.Electricity;
  eq('missing bill is expected', e.months[0].est.Electricity, P(23900)); eq('arrived lower: no leftover estimate', a(20000), undefined); eq('arrived higher', a(30000), undefined); }

// --- bad typing
for (const x of ['', '0', '-5', 'abc', '1.234', '99999999999', null, undefined, '1e5', '₱']) eq('amount ' + x, E.centavos(x), null);
for (const [x, want] of [['3500', 350000], ['₱3,500.50', 350050], [' 12 ', 1200], ['PHP 900', 90000]]) eq('amount ' + x, E.centavos(x), want);
{ const b = biz('gym'), bills = [[{ amt: 0 }, 'zero'], [{ amt: 1.5 }, 'part centavo'], [{ sup: ' ' }, 'no name'], [{ d: '' }, 'no date'], [{ d: '2026-02-30' }, 'impossible date'], [{ d: '2026-12-21' }, 'after today'], [{ due: '2026-12-01' }, 'due too early'], [{ cat: '' }, 'no kind']];
  for (const [x, what] of bills) { const s = step(b, bill(100, x)); ok('bill refused: ' + what, s.r.why && s.cash === 0 && s.profit === 0); }
  ok('same bill typed again refused', !E.act(b, bill(250, { no: 'X1' })).why && E.act(b, bill(250, { no: 'x1 ' })).why);
  ok('credit sale needs a name', E.act(b, { ...sale(5, 'credit', { due: '2026-12-30' }) }).why); ok('credit sale needs a due date', E.act(b, { ...sale(5, 'credit', { who: 'Ana' }) }).why); ok('unknown action', E.act(b, { a: 'nope' }).why); }

// --- typing like a text message. '?' means the app asks instead of guessing, '-' means it asks for the amount
const T = TYPES.gym, owes = E.derive(biz('gym')).debts, R = (s, kind, amt, how, more = {}) => { const r = E.readLine(s, T, owes) || {}; eq('"' + s + '"', [r.kind || '?', r.amt === null ? '-' : r.amt, r.how, !!r.ask], [kind, amt === '-' ? '-' : P(amt), how, kind === '?' || amt === '-' || !!more.ask]); for (const key of Object.keys(more)) if (key !== 'ask') eq('"' + s + '" ' + key, key === 'cost' ? r.cost[0] : key === 'picks' ? r.picks.map(x => x.v / 100) : r[key], more[key]); };
R('sold 3500 gcash', 'sale', 3500, 'gcash', { cat: 'Memberships', who: '', d: E.TODAY }); R('sold 2,400 cash walk-in', 'sale', 2400, 'cash', { cat: 'Walk-ins' }); R('spent 450 ice', 'cost', 450, 'cash', { what: 'ice' }); R('Ana owes 600', 'sale', 600, 'credit', { who: 'Ana' });
R('benta 3500 gcash', 'sale', 3500, 'gcash', { cat: 'Memberships' }); R('halin 2,400 cash walk-in', 'sale', 2400, 'cash', { cat: 'Walk-ins' }); R('sold 1.2k drinks', 'sale', 1200, 'cash', { cat: 'Drinks and protein' }); R('P3500 membership bank transfer', 'sale', 3500, 'bank');
R('gasto 450 ice cash', 'cost', 450, 'cash'); R('nagpalit ko og tubig 300', 'cost', 300, 'cash', { cost: 'Drinks stock' }); R('bumili ng sabon 95.50 gcash', 'cost', 95.5, 'gcash', { what: 'sabon' }); R('kuha 5000', 'draw', 5000, 'cash'); R('took 5000', 'draw', 5000, 'cash');
R('utang 600 ni Ana', 'sale', 600, 'credit', { who: 'Ana' }); R('member utang ni Mang Jun 1,000', 'sale', 1000, 'credit', { who: 'Mang Jun' }); R('sold to Ana 600 credit', 'sale', 600, 'credit', { who: 'Ana' });
// Astra's ten
R('halin 3 ka walk-in 450', 'sale', '-', 'cash', { picks: [450, 1350] }); R('2k membership 1k cash 1k gcash', 'sale', '-', '', { picks: [] }); R('bayad sa kuryente 2300', 'cost', 2300, 'cash', { cost: 'Electricity' }); R('nagbayad si Ana 600 sa utang', 'got', 600, 'cash', { who: 'Ana', debt: '' }); R('pautang kay Jun 500', '?', 500, 'credit', { who: 'Jun' });
R('bumili ng tubig 330 utang', 'cost', 330, 'credit'); R('refund 500 gcash', '?', 500, 'gcash'); R('benta kahapon 1800', 'sale', 1800, 'cash', { d: '2026-12-19' }); R('cash in 1000 gcash', '?', 1000, 'gcash'); R('gasto 2 x 330 tubig', 'cost', 660, 'cash');
// more that owners type
R('Office group paid 14400 gcash', 'got', 14400, 'gcash', { debt: 'k2' }); R('paid electric bill 23900 bank', 'cost', 23900, 'bank', { cost: 'Electricity' }); R('5 walk-ins at 80 each', 'sale', 400, 'cash'); R('24 x 330 bought water', 'cost', 7920, 'cash', { cost: 'Drinks stock' }); R('Ana paid 500', '?', 500, 'cash'); R('Ana bought shake 120', '?', 120, 'cash'); R('3500', '?', 3500, 'cash');
R('I owe Jun 800 soap', 'cost', 800, 'credit'); R('sold shake x2 240', 'sale', '-', 'cash', { picks: [240, 480] }); R('bought CS-5518 soap 450', 'cost', 450, 'cash', { what: 'soap' }); R('sold 500 credit card', 'sale', 500, 'bank'); R('sold dec 18 3500', 'sale', 3500, 'cash', { d: '2026-12-18' }); R('18 dec sold 700', 'sale', 700, 'cash', { d: '2026-12-18' }); R('sold dec 25 500', 'sale', 500, 'cash', { ask: 1, d: '' });
R('sold 500 cash 300 gcash', 'sale', '-', '', { picks: [] }); R('09171234567 sold 500', 'sale', 500, 'cash'); R('sold 99999999', 'sale', '-', 'cash'); R('bought soap from Jun 330', 'cost', 330, 'cash', { who: 'Jun', what: 'soap' }); R('sold 1.500 cash', 'sale', 1500, 'cash'); R('sold 500 spent 200', '?', '-', 'cash');
// Astra's second list: which way the money went, not paid yet, days, accounts, discounts
R('paid Office group 500 for supplies', '?', 500, 'cash'); R('payment Office group 14400', '?', 14400, 'cash'); R('office group 14400 paid gcash', 'got', 14400, 'gcash', { debt: 'k2' }); R('payment from Office group 14400', 'got', 14400, 'cash', { debt: 'k2' }); R('collected 14400 from office group', 'got', 14400, 'cash', { debt: 'k2' }); R('paid Zumba teacher 4500 salary', '?', 4500, 'cash');
R('bought ice 300 pay later', 'cost', 300, 'credit', { what: 'ice' }); R('sold 500 wala pa bayad', 'sale', 500, 'credit'); R('electric bill 2300 not paid yet', 'cost', 2300, 'credit', { cost: 'Electricity' }); R('soap 300 not yet paid', '?', 300, 'credit'); R('unpaid 600', '?', 600, 'credit'); R("Ana hasn't paid 600", 'sale', 600, 'credit', { who: 'Ana' }); R('Ana bought shake 120 pay later', '?', 120, 'credit', { who: 'Ana' });
R('Ana will pay 600 next week', 'sale', 600, 'credit', { who: 'Ana', due: '2026-12-27', d: E.TODAY }); R('Ana owes 600 due dec 30', 'sale', 600, 'credit', { due: '2026-12-30' }); R('Ana owes 600 until Friday', 'sale', 600, 'credit', { due: '2026-12-25' }); R('Ana owes 600 pay tomorrow', 'sale', 600, 'credit', { due: '2026-12-21' }); R('Ana bought 500 last Friday will pay next week', '?', 500, 'credit', { d: '2026-12-18', due: '2026-12-27' }); R("he'll pay 500 later", '?', 500, 'credit', { who: '' });
R('sold 800 last Friday', 'sale', 800, 'cash', { ask: 1, d: '2026-12-18' }); R('sold 300 sa Lunes', 'sale', 300, 'cash', { ask: 1, d: '2026-12-14' }); R('last sunday sold 500', 'sale', 500, 'cash', { ask: 1, d: '2026-12-13' }); R('sold 500 two days ago', 'sale', 500, 'cash', { d: '2026-12-18' }); R('sold 900 a week ago', 'sale', 900, 'cash', { d: '2026-12-13' }); R('12/18 sold 700', 'sale', 700, 'cash', { d: '2026-12-18' }); R('12/18/2025 sold 700', 'sale', 700, 'cash', { d: '2025-12-18' });
for (const x of ['last week', 'tomorrow', 'the other day', 'this Friday', 'next Friday', '12/25', 'fri', 'every Friday']) R('sold 500 ' + x, 'sale', 500, 'cash', { ask: 1, d: '' });
R('sold 800 via BPI', 'sale', 800, 'bank'); R('sold 500 cashless', 'sale', 500, '', { ask: 1 }); R('sold 400 via QR Ph', 'sale', 400, '', { ask: 1 }); R('spent 3500 online ads', 'cost', 3500, 'cash', { cost: 'Online ads' });
R('sold 500 less 10%', 'sale', '-', 'cash', { picks: [450, 500] }); R('sold 500 less 50', 'sale', '-', 'cash', { picks: [450, 500] }); R('sold 500 plus 12% vat', 'sale', '-', 'cash', { picks: [] }); R('sold 1/2 sack rice 450', 'sale', 450, 'cash'); R('sold 500 at 3pm', 'sale', 500, 'cash'); R('sold 500ml water 30', 'sale', 30, 'cash');
R('sold 900 drinks bayad mamaya', 'sale', 900, 'credit'); R('sold 900 magbabayad bukas', 'sale', 900, 'credit', { due: '2026-12-21' }); R('bayad sa kuryente 2300 kahapon', 'cost', 2300, 'cash', { d: '2026-12-19' });
R('sold membership 1500 less senior discount', 'sale', '-', 'cash', { picks: [1500] }); for (const x of ['via QRPH', 'via GrabPay', 'via ShopeePay', 'using Coins']) R('sold 250 ' + x, 'sale', 250, '', { ask: 1 }); R('sold 100 via GoTyme', 'sale', 100, 'bank'); R('sold 100 via cash', 'sale', 100, 'cash'); R('sold 100 via G Cash', 'sale', 100, 'gcash');
R('sold 200 day before yesterday', 'sale', 200, 'cash', { d: '2026-12-18' }); R('sold 800 eight days ago', 'sale', 800, 'cash', { d: '2026-12-12' }); for (const x of ['last payday', 'twelve days ago', 'this week', 'earlier this month']) R('sold 950 ' + x, 'sale', 950, 'cash', { ask: 1, d: '' });
R('sold 500' + ' '.repeat(115) + 'not paid yet', 'sale', 500, 'credit'); R('sold 500 G\u2011Cash', 'sale', 500, 'gcash'); R('sold \u20b1\uff15\uff10\uff10', 'sale', 500, 'cash'); R('\u00bd sack rice 450 sold', 'sale', 450, 'cash');
R('sold 1 thousand', 'sale', 1000, 'cash'); R('sold 1.5 thousand', 'sale', 1500, 'cash'); R('sold 3 mil', 'sale', 3000, 'cash'); R('took 2000 to the bank', '?', 2000, 'bank'); R('took 2000 to gcash', '?', 2000, 'gcash'); R('borrowed 5000 from mama', '?', 5000, 'cash'); R('added capital 10000', '?', 10000, 'cash'); R('paid loan 5000', '?', 5000, 'cash');
for (const x of ['cash and gcash', 'half cash half gcash', 'gcash/bank', 'cash + card']) R('sold 3500 ' + x, 'sale', 3500, '', { ask: 1 }); R('sold 3500 g-cash', 'sale', 3500, 'gcash'); R('soap 480 utang', '?', 480, 'credit'); R('Ana utang 480 soap', 'sale', 480, 'credit', { who: 'Ana' }); R('si Jun nangutang ug 150', 'sale', 150, 'credit', { who: 'Jun' }); R('buy 1 take 1 shake 150', '?', 150, 'cash');
R('paid Davao Light 3200 gcash', 'cost', 3200, 'gcash', { cost: 'Electricity' }); R('paid DCWD 450', 'cost', 450, 'cash', { cost: 'Water' }); R('paid PLDT 2099', 'cost', 2099, 'cash', { cost: 'Internet' });
for (const [x, c, how] of [['sold cappuccino 150', 'Coffee and drinks', 'cash'], ['sold pastries 850', 'Food', 'cash'], ['sold steak 350', 'Coffee and drinks', 'cash'], ['sold 12 cheese rolls 25 each', 'Food', 'cash'], ['foodpanda sales 2,300', 'Delivery apps', 'bank'], ['grab sales 900 cash', 'Delivery apps', 'cash']]) { const r = E.readLine(x, TYPES.cafe); eq(x, [r.kind, r.cat, r.how], ['sale', c, how]); }
R('returned 500 to member', '?', 500, 'cash'); R('sold 500 wa pa kabayad', 'sale', 500, 'credit'); R('sold 500 sa makalawa pa bayad', 'sale', 500, 'credit', { due: '2026-12-22' }); R('sold 500 sa Biyernes pa bayad', 'sale', 500, 'credit', { due: '2026-12-25' }); R('sold 500 ugma pa bayad', 'sale', 500, 'credit', { due: '2026-12-21' }); R('sold 500 sunod na bayad', 'sale', 500, 'credit');
R('sold 500 via GCash later', 'sale', 500, 'credit'); R('sold 500 gcash tomorrow', 'sale', 500, 'credit', { due: '2026-12-21' }); R('sold 500 via G Credit', 'sale', 500, 'gcash'); R('sold 500 via GCredit', 'sale', 500, 'gcash'); R('sold 500 hulugan', 'sale', 500, 'cash', { ask: 1 }); R('sold 500 partial', 'sale', 500, 'cash', { ask: 1 });
R('sold 500 kagab i', 'sale', 500, 'cash', { d: '2026-12-19' }); R('sold 500 kagab-i', 'sale', 500, 'cash', { d: '2026-12-19' }); for (const x of ['nung isang araw', 'noong isang araw', 'noong makalawa', 'the other night', 'pag lunes', 'sunod Lunes']) R('sold 500 ' + x, 'sale', 500, 'cash', { ask: 1, d: '' });
for (const x of ['sold 300 grab food', 'sold 500 food panda']) { const r = E.readLine(x, TYPES.cafe); eq(x, [r.kind, r.cat, r.how], ['sale', 'Delivery apps', 'bank']); }
R('paid 500', '?', 500, 'cash'); R('paid Ana 500', 'cost', 500, 'cash'); R('paid 3500 membership', '?', 3500, 'cash'); R('received 500', '?', 500, 'cash'); R('paid credit 500', '?', 500, 'cash'); R('owe Jun 800', 'cost', 800, 'credit'); R('hall rent 4500 from Zumba teacher', '?', 4500, 'cash'); R('rent 42000', 'cost', 42000, 'cash', { cost: 'Rent' }); R('took 500 for ice', '?', 500, 'cash'); R('took 5000 for my family', 'draw', 5000, 'cash'); R('withdraw 5000', '?', 5000, 'cash');
// a supplier called "Sales" is never counted as a sale
{ const b = biz('gym'), was = E.vatLine(E.derive(b), E.forecast(E.derive(b))); ok('big bill saved', E.act(b, bill(100000, { sup: 'Sales', d: '2026-12-20', due: '2027-01-01' })).id); const k = E.derive(b); eq('the VAT day does not move', E.vatLine(k, E.forecast(k)), was); }
// a kept price and the new amount cannot both be saved
{ const b = biz('gym'), i = TYPES.gym.inbox.find(x => x.id === 'i3'), f = amt => ({ sup: i.sup, no: i.no, d: i.d, due: i.due, cat: i.cat, amt: P(amt) }); E.act(b, { a: 'kept', i: 'i3' }); ok('the new amount is refused', E.act(b, { a: 'ok', i: 'i3', f: f(i.amt) }).why); eq('nothing was added', E.derive(b).priceUp, []); ok('the old amount is fine', E.act(b, { a: 'ok', i: 'i3', f: f(i.old * i.qty) }).id); }
// the way of paying must be a real one
{ const b = biz('gym'), n = b.log.length; for (const how of ['', null, 'x']) { ok('sale needs a way', E.act(b, sale(100, how)).why); ok('old balance needs a way', E.act(b, { a: 'got', s: 'k2', amt: P(5), how }).why); } ok('paid bill needs a way', E.act(b, { ...bill(100), paid: '' }).why); eq('nothing saved', b.log.length, n); }
for (const x of ['benta gcash', '', '   ', 'benta 0', 'hello', '\u20b1']) eq('no amount in "' + x + '"', E.readLine(x, T, owes), null);
for (const x of ['(((', '[a-z', '\\', '5 * 5 * 5', '$& 500', 'sold '.repeat(60) + '5', '1'.repeat(300), '\u{1F600} 500', "O'Brien owes 500", 'a.b*c+ owes 70']) { let r, e = ''; try { r = E.readLine(x, T, owes); } catch (y) { e = String(y); } eq('odd typing: ' + x.slice(0, 20), e, ''); ok('whole centavos: ' + x.slice(0, 20), !r || r.amt === null || Number.isInteger(r.amt)); }

// --- files: nothing typed can run as a formula
eq('formula cell', E.cell('=SUM(A1)'), "'=SUM(A1)"); eq('plus cell', E.cell('+63 900'), "'+63 900"); eq('quote cell', E.cell('a "b", c'), '"a ""b"", c"'); eq('number cell', E.cell('-12.50'), '-12.50');
eq('spread keeps the total', E.sum(E.spread(1000, 7)), 1000); eq('leap day', E.dim('2028-02'), 29); eq('end of month', E.onDay('2027-02', 31), '2027-02-28');
console.log(bad ? bad + ' of ' + n + ' checks FAILED' : 'All ' + n + ' checks passed');
process.exit(bad ? 1 : 0);
