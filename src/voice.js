'use strict';
// Everything the app says, in plain English, and how it writes dates and pesos.

const MON = 'January February March April May June July August September October November December'.split(' ');
const day = d => +d.slice(8) + ' ' + MON[+d.slice(5, 7) - 1] + (d > '2027-07' ? ' ' + d.slice(0, 4) : ''); // far dates also say the year
const month = d => MON[+d.slice(5, 7) - 1];
const peso = c => { const a = Math.abs(c), w = Math.floor(a / 100).toLocaleString('en-US'); return (c < 0 ? '\u2212' : '') + '\u20b1' + w + (a % 100 ? '.' + String(a % 100).padStart(2, '0') : ''); };
const about = c => peso(Math.round(c / 1e4) * 1e4); // nearest 100 pesos, for anything in the future

const V = {
  morning: x => x.empty ? 'Nothing is in the books yet. Go to Sales and type your first sale, like “sold 500 cash”.'
    : `Your tightest day up to 31 January is ${day(x.when)}, with about ${about(x.low)} left. ` + (x.low >= x.cushion ? `That is still above your ${peso(x.cushion)} cushion.` : x.low >= 0 ? `That is below your ${peso(x.cushion)} cushion.` : 'You would run out of cash.'),
  held: x => ['Payment details changed', `${x.sup} was always paid through ${x.old}. This bill says ${x.now}. Call the number you already have before you pay ${x.amt}.`],
  heldLow: x => `If this is fake and you pay it, that money is gone. Your cash on ${day(x.when)} would fall to about ${about(x.low)}` + (x.low < x.cushion ? `, under your ${peso(x.cushion)} cushion.` : '.'),
  missing: x => ['A regular bill is missing', `Your ${x.word} bill is usually here by day ${x.by} of the month. It is now the 20th. Expect about ${x.amt}.`],
  dup: x => ['Sent twice', `Bill ${x.no} from ${x.sup} is already in your books, dated ${x.d}. This is the same bill for ${x.amt}. Do not pay it again.`],
  up: x => ['Price went up', `${x.what} was ${x.old} and is now ${x.now}. At your usual ${x.q} ${x.unit} a month, that is ${x.more} more every month.`],
  unclear: x => ['One number is hard to read', `It could be ${x.a} or ${x.b}. The lines on the receipt add up to ${x.a}. Check the paper and choose.`],
  late: x => [x.n === 1 ? '1 customer is late' : `${x.n} customers are late`, `They owe you ${x.amt}. The oldest is ${x.who}, ${x.days} days late.`],
  ready: x => [x.n === 1 ? '1 bill is ready to approve' : `${x.n} bills are ready to approve`, `${x.amt} in all. Check the numbers, then approve.`],
  clear: 'Nothing needs you right now.',
  remind: x => `Hi! A friendly reminder about your balance of ${x.amt} for ${x.what} at ${x.biz}, ${x.past ? 'which was due' : 'due'} on ${day(x.due)}. You can pay by cash or GCash. Thank you!`,
  askPrice: x => `Hi! We saw that ${x.what} went from ${x.old} to ${x.now} on ${x.no}. May we ask why? Can we keep the old price if we order the same amount every month? Thank you! ${x.biz}`,
  askBill: x => `Good day! We have not received our ${x.word} bill for December. Could you send us a copy? Thank you! ${x.biz}`,
  q: x => ['Did I make money this month?', 'Why is my cash different from my profit?', 'Which bill do I pay first?', 'Who still owes me?', `Can I buy a ${x.price} ${x.item}?`, 'Which cost went up?'],
  a0: x => (x.p > 0 ? 'Yes, so far. ' : x.p < 0 ? 'Not yet. ' : 'You broke even so far. ') + `From 1 to 20 December you sold ${peso(x.s)} and your costs were ${peso(x.c)}. ` + (x.p > 0 ? `You are ahead by ${peso(x.p)}. ` : x.p < 0 ? `You are behind by ${peso(-x.p)}. ` : '') + (x.rest > 0 ? `About ${about(x.rest)} of costs are still coming. ` : '') + `December will likely end with a ${x.end >= 0 ? 'profit' : 'loss'} of about ${about(Math.abs(x.end))}.`,
  a1: 'Profit counts a sale or a bill on its day. Cash moves only when money changes hands. This is December so far:',
  // the lines between profit and cash; each name says what changed, after everything is added up
  bridge: b => ['Profit', 'You owe suppliers ' + (b.owe > 0 ? 'more' : b.owe < 0 ? 'less' : 'the same'), 'Customers owe you ' + (b.owed < 0 ? 'more' : b.owed > 0 ? 'less' : 'the same'), 'You took home', 'Change in cash'],
  a2: x => (x.list.length ? 'Pay in this order: ' + x.list.map(b => `${b.sup}, ${peso(b.left)}, due ${day(b.due)}`).join('; ') + '.' : 'You have no approved bills waiting.') + (x.held ? ` Do not pay ${x.held} yet. Its payment details changed.` : ''),
  a3: x => x.n ? `${x.n === 1 ? '1 customer owes' : x.n + ' customers owe'} you ${peso(x.sum)}. The oldest is ${x.who}: ${peso(x.amt)}` + (x.days > 0 ? `, ${x.days} days late.` : `, due ${day(x.due)}.`) : 'Nobody owes you right now.',
  a4: x => x.already ? ['Careful.', `Even without buying it, cash falls to about ${about(x.low)} on ${day(x.when)}. That is under your ${peso(x.cushion)} cushion.`] : x.yes ? ['Yes, on these numbers.', `Your lowest cash would be about ${about(x.low)} on ${day(x.when)}, still above your ${peso(x.cushion)} cushion.`]
    : ['Better to wait.', `If you buy now, cash falls to about ${about(x.low)} on ${day(x.when)}. That is under your ${peso(x.cushion)} cushion. ` + (x.first ? `The first day that works is about ${day(x.first)}.` : 'It does not fit before July.')],
  ifPaid: x => `If customers paid you the ${peso(x.owed)} they owe, you could buy it ${x.now ? 'now' : 'from about ' + day(x.first)}.`,
  a5: x => (x.cat ? `${x.cat} is the cost most above normal this month: ${peso(x.more)} more than usual. ` : 'No cost is clearly above normal this month. ') + (x.up ? `${x.up.what} also went from ${x.up.old} to ${x.up.now}.` : '')
};

if (typeof module !== 'undefined') module.exports = { V, day, month, peso, about };
