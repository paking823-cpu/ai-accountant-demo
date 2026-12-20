// Walks "How to show it.md" in its exact order with real taps, on a laptop and on a phone, and checks every number the guide quotes.
import { chrome, FILE } from './chrome.mjs';
let bad = 0, n = 0;
await chrome(async ({ page }) => {
  for (const [w, h] of [[1280, 860], [390, 844]]) {
    const p = await page(w, h); await p.go(FILE); const phone = w < 600;
    const T = s => p.js(`([...document.querySelectorAll(${JSON.stringify(s)})].filter(e => e.getClientRects().length).map(e => e.innerText).join(' ')).replace(/\\s+/g, ' ').trim()`);
    const ok = (what, text, ...want) => { for (const x of want) { n++; if (!text.includes(x)) { bad++; console.log(w, 'MISSING', what, '| wanted:', x, '| got:', text.slice(0, 500)); } } };
    const by = async (s, text) => { const i = await p.js(`[...document.querySelectorAll(${JSON.stringify(s)})].findIndex(b => b.getClientRects().length && b.innerText.replace(/\\s+/g, ' ').includes(${JSON.stringify(text)}))`); if (i < 0) { bad++; console.log(w, 'NO BUTTON', text, 'in', s, 'at', await p.js('location.hash')); return; } await p.tap(s, i); await p.sleep(250); };
    const tab = t => by('[data-do=tab]', t), open = async t => { if (phone && await p.js("!!document.querySelector('.back')?.offsetParent")) { ok('back button', await T('.back'), 'All bills'); await p.tap('.back'); await p.sleep(200); } await tab('Bills'); await by('.bill', t); };

    // start over, the way the guide says
    await by('button', 'Change business or start over'); await by('#dlg button', 'Start the demo over'); console.log(w, 'after the first tap:', await T('#dlg [data-do=reset]')); await p.tap('#dlg [data-do=reset]'); await p.sleep(400); ok('window closed', String(await p.js("!document.querySelector('#dlg').open")), 'true');
    ok('demo line', await T('body'), 'made-up numbers');
    await tab('Today'); ok('Today', await T('.hero'), '₱148,552', '4 January', '₱99,300');
    await by('.todo button', 'Payment details changed'); ok('changed account', await T('#detail'), 'GCash', '₱28,500'); await by('#detail button', 'They said it is fake'); ok('fake', await T('#toast'), 'never added to your books');
    await open('Cleaning supplier'); ok('copy', await T('#detail'), '₱4,860'); await by('#detail button', 'Remove this copy');
    await open('Repair shop'); await by('#detail button', '₱1,350'); await by('#bform button', 'Approve');
    ok('repair approved', await T('#toast'), '₱1,350');
    await open('Electricity'); ok('missing bill', await T('#detail'), 'by day 12', 'penalty');
    await open('Drinks supplier'); ok('price rise', await T('#detail'), '₱285', '₱330', '₱3,240'); await by('#detail button', 'They kept the old price'); await by('#bform button', 'Approve'); ok('old price approved', await T('#toast'), '₱6,840');
    await tab('Sales'); await p.tap('#line'); await p.write('sold 3500 gcash'); await p.sleep(200); await by('#quick button', 'Save'); ok('sale', await T('#toast'), 'Cash is now');
    ok('who owes', await T('#main'), 'Office group', '₱14,400', '27 days'); await by('#main button', 'Reminder'); ok('reminder', await p.js("document.querySelector('#msg').value"), '14,400'); await p.js("document.querySelector('#dlg').close()");
    await tab('Ahead'); ok('treadmill', await T('#answer'), 'Wait until about 5 March'); ok('price', await p.js("document.querySelector('#bitem').value + ' ' + document.querySelector('#bprice').value"), 'treadmill', '85');
    await by('.seg button', '12 months'); ok('12 months', await T('#answer'), 'Yes, on these numbers');
    await by('.seg button', '20% lower'); ok('20% lower, still on 12 months', await T('#answer'), 'Not now');
    await tab('Today'); ok('band', await T('.saved'), '₱33,360', '₱3,240', '₱1,000'); console.log(w, 'band reads:', await T('.saved'), '| background', await p.js("getComputedStyle(document.querySelector('.saved')).backgroundColor"));
    await by('button', 'Sample Gym'); await by('#dlg button, .biz button', 'Sample Café'); ok('cafe', await T('.hero'), '₱112,432');
    // the line in "Before you start": a store
    await by('button', 'Change business or start over'); console.log(w, 'business window:', await T('#dlg'));     await p.js("(() => { const d = document.querySelector('#dlg'), s = d.querySelector('select'); s.value = [...s.options].find(o => o.text === 'Store or shop').value; s.dispatchEvent(new Event('input', { bubbles: true })); s.dispatchEvent(new Event('change', { bubbles: true })); })()"); await p.tap('#dlg input'); await p.write('Test Store'); await by('#dlg button', 'Add'); ok('store added', await T('body'), 'Test Store'); ok('store numbers', await T('.hero'), 'Cash today'); console.log(w, 'store:', (await T('.hero')).slice(0, 170));
    console.log(w, 'errors', p.errors); if (p.errors.length) bad++;
  }
});
console.log(bad ? bad + ' of ' + n + ' guide checks FAILED' : 'All ' + n + ' guide checks passed'); process.exit(0);
