'use strict';
// Sample businesses. Everything here is made up. Amounts are in pesos; the engine turns them into centavos.
// Month lists run from December 2025 (first) to December 2026 (last): 13 numbers.

const APP = 'Peso Guard'; // working name: change it here and it changes everywhere
const FEE = 1000;         // pesos a month, per business
// Yearly sales where VAT registration usually starts. From the BIR's Revenue Regulations No. 3-2024,
// which also says the amount is adjusted every three years. Check the current one before a real launch.
const VAT_LINE = 3000000;

// Words that point to a kind of cost. The first kind this business has is used.
const COST_WORDS = [
  ['Rent', /\brent|renta|\bupa\b|abang/i], ['Staff pay', /staff|salary|wage|payroll|sweldo|sahod/i], ['Electricity', /electric|power bill|kuryente|koryente|meralco|davao light|veco\b/i],
  ['Drinks stock', /(bought|buy|palit|bili).*(water|drink|tubig|juice|soda)/i], ['Water', /water|tubig|dcwd|maynilad/i], ['Internet', /internet|wi-?fi|fiber|pldt|converge/i], ['Protein stock', /protein|whey|creatine/i],
  ['Coffee beans', /beans/i], ['Milk', /milk|gatas/i], ['Cups and packaging', /\bcups?\b|\blids?\b|packag|straw/i], ['Rice to sell', /\brice\b|bigas|bugas/i],
  ['Food supplies', /market|egg|itlog|vegetable|gulay|meat|karne|bread|flour|sugar/i], ['Groceries to sell', /grocer|canned|egg|itlog|noodle|cooking oil/i],
  ['Cleaning and laundry', /clean|soap|sabon|laundry|towel/i], ['Cleaning', /clean|soap|sabon/i], ['Repairs', /repair|\bfix|labor/i], ['Online ads', /\bads?\b|boost/i],
  ['Transport', /\bgas\b|gasoline|fuel|truck|delivery|\bfare\b|pamasahe/i]
];

const TYPES = {
  gym: {
    label: 'Gym', name: 'Sample Gym', seed: 11, open: 120000, cushion: 60000, draw: 20000,
    buy: { item: 'treadmill', price: 85000 }, sells: /member|walk-?in|day ?pass/i,
    grow: [.9, 1.0, .93, .92, .92, .92, .94, .97, .99, 1.02, 1.05, 1.07, 1.1],
    sales: [
      { cat: 'Memberships', base: 4050, step: 100, gcash: .6, payday: 1.5, wk: [.6, 1.3, 1.1, 1, 1, 1.05, .95], words: /member|monthly|buwanan|bulanan/i },
      { cat: 'Walk-ins', base: 1950, step: 80, gcash: .35, payday: 1, wk: [.8, 1.1, 1, 1, 1, 1.1, 1], words: /walk|day ?pass|arawan|adlaw/i },
      { cat: 'Drinks and protein', base: 1400, step: 5, gcash: .4, payday: 1.1, wk: [.8, 1.1, 1, 1, 1, 1.1, 1], words: /drink|water|tubig|protein|shake|supplement|juice|soda|whey|creatine/i }
    ],
    credit: [
      { d: '2026-07-08', who: 'Office group', what: '12 memberships', amt: 14400, due: 15, got: '2026-07-29' },
      { d: '2026-09-08', who: 'Office group', what: '12 memberships', amt: 14400, due: 15, got: '2026-10-02' },
      { d: '2026-11-08', who: 'Office group', what: '12 memberships', amt: 14400, due: 15 },
      { d: '2026-11-28', who: 'Basketball team', what: 'team training', amt: 6000, due: 10 },
      { d: '2026-12-14', who: 'Zumba teacher', what: 'hall rent', amt: 4500, due: 10 }
    ],
    costs: [
      { cat: 'Rent', sup: 'Building owner', fixed: 1, once: 1, days: [1], amt: 42000, due: 4, pay: 3, how: 'bank' },
      { cat: 'Staff pay', sup: 'Staff', fixed: 1, days: [15, 31], amt: 31000, due: 0, pay: 0, how: 'cash' },
      { cat: 'Electricity', sup: 'Electric company', fixed: 1, once: 1, days: [10], amt: [21800, 21400, 22600, 25100, 27300, 27900, 25600, 24100, 23800, 23500, 24200, 24000, 0], due: 14, pay: 12, how: 'bank', dec: [] },
      { cat: 'Water', sup: 'Water company', fixed: 1, once: 1, days: [14], amt: [2580, 2610, 2540, 2720, 2790, 2810, 2660, 2640, 2600, 2650, 2690, 2640, 3420], due: 14, pay: 12, how: 'cash' },
      { cat: 'Internet', sup: 'Internet provider', fixed: 1, once: 1, days: [16], amt: 2099, due: 17, pay: 15, how: 'gcash', dec: [] },
      { cat: 'Drinks stock', sup: 'Drinks supplier', days: [2, 10, 19], amt: 6840, due: 14, pay: 12, how: 'gcash', dec: [0, 1] },
      { cat: 'Protein stock', sup: 'Protein supplier', days: [18], amt: [23400, 25200, 24600, 22800, 23100, 23700, 24300, 24900, 25200, 24600, 25500, 25800, 0], due: 14, pay: 12, how: 'bank', dec: [] },
      { cat: 'Cleaning and laundry', sup: 'Cleaning supplier', fixed: 1, days: [9], amt: 4860, due: 14, pay: 12, how: 'gcash', no: 'CS-5518' },
      { cat: 'Cleaning and laundry', sup: 'Towel laundry', fixed: 1, days: [20], amt: [2980, 3060, 3020, 3110, 3090, 3140, 3080, 3120, 3150, 3100, 3160, 3140, 0], due: 7, pay: 5, how: 'cash', dec: [] },
      { cat: 'Repairs', sup: 'Repair shop', fixed: 1, days: [17], amt: [0, 2400, 0, 1800, 3600, 0, 2900, 0, 1500, 3800, 0, 2600, 0], due: 0, pay: 0, how: 'cash', dec: [] },
      { cat: 'Online ads', sup: 'Online ads', fixed: 1, once: 1, days: [3], amt: 3500, due: 0, pay: 0, how: 'gcash' }
    ],
    missing: { cat: 'Electricity', by: 12, word: 'electricity' },
    inbox: [
      { id: 'i1', flag: 'held', from: 'billing@proteln-supplier.example', usual: 'billing@protein-supplier.example', subject: 'Invoice PS-2291, due in 3 days', got: '2026-12-18',
        sup: 'Protein supplier', no: 'PS-2291', d: '2026-12-18', due: '2026-12-21', cat: 'Protein stock', amt: 28500, payto: 'GCash ending 7781', oldpay: 'bank account ending 4402',
        lines: [['Whey protein, 2 lb', 10, 2100], ['Creatine, 300 g', 10, 750]], note: 'New payment details. Please pay today to keep your price.' },
      { id: 'i2', flag: 'dup', from: 'orders@cleaning-supplier.example', subject: 'Your invoice CS-5518', got: '2026-12-17',
        sup: 'Cleaning supplier', no: 'CS-5518', d: '2026-12-09', due: '2026-12-23', cat: 'Cleaning and laundry', amt: 4860, payto: 'GCash ending 0318',
        lines: [['Floor cleaner, gallon', 6, 410], ['Disinfectant spray', 12, 200]] },
      { id: 'i3', flag: 'up', from: 'sales@drinks-supplier.example', subject: 'Delivery receipt DS-0873', got: '2026-12-19',
        sup: 'Drinks supplier', no: 'DS-0873', d: '2026-12-19', due: '2027-01-02', cat: 'Drinks stock', amt: 7920, payto: 'GCash ending 2046',
        lines: [['Bottled water, case of 24', 24, 330]], old: 285, qty: 24, perMonth: 72, unit: 'cases', what: 'Bottled water' },
      { id: 'i4', flag: 'unclear', from: 'Photo from your phone', subject: 'Handwritten receipt', got: '2026-12-17', hand: 1, paid: 'cash',
        sup: 'Repair shop', no: '0417', d: '2026-12-17', due: '2026-12-17', cat: 'Repairs', amt: 1350, alt: 1850, payto: 'Already paid in cash',
        lines: [['Belt grease and parts', 1, 850], ['Labor', 1, 500]] },
      { id: 'i5', flag: 'ready', from: 'ebill@internet-provider.example', subject: 'Your December bill', got: '2026-12-16',
        sup: 'Internet provider', no: '6610-12', d: '2026-12-16', due: '2027-01-02', cat: 'Internet', amt: 2099, payto: 'GCash biller 6610',
        lines: [['Fiber plan, December', 1, 2099]] },
      { id: 'i6', flag: 'skip', from: 'news@gym-mats.example', subject: 'Holiday sale on gym mats', got: '2026-12-15', why: 'This is an advert, not a bill.' },
      { id: 'i7', flag: 'ready', late: 1, from: 'hello@towel-laundry.example', subject: 'Towels, December', got: '2026-12-20',
        sup: 'Towel laundry', no: 'TL-112', d: '2026-12-20', due: '2026-12-27', cat: 'Cleaning and laundry', amt: 3180, payto: 'Cash on pickup',
        lines: [['Towel wash, per kilo', 53, 60]] }
    ]
  },

  cafe: {
    label: 'Café or eatery', name: 'Sample Café', seed: 23, open: 112000, cushion: 50000, draw: 17500,
    buy: { item: 'coffee grinder', price: 30000 }, sells: /latte|americano|cappuccino|frappe|brewed/i,
    grow: [1.04, .95, .97, .98, 1.0, .99, .96, .97, .98, 1.0, 1.01, 1.02, 1.05],
    sales: [
      { cat: 'Coffee and drinks', base: 3700, step: 5, gcash: .45, payday: 1.15, wk: [1.2, .9, .9, .95, 1, 1.1, 1.25], words: /coffee|kape|drink|latte|\btea\b|milk ?tea|americano|cappuccino|mocha|frappe|brewed|juice|shake|soda/i },
      { cat: 'Food', base: 1650, step: 5, gcash: .4, payday: 1.15, wk: [1.25, .9, .9, .95, 1, 1.1, 1.2], words: /\bfood\b|pagkain|pagkaon|cake|bread|tinapay|rice|lunch|breakfast|dinner|meal|silog|pastr|snack|sandwich|burger|pasta|pizza|cookie|donut|\brolls?\b|fries|egg/i },
      { cat: 'Delivery apps', base: 950, step: 5, how: 'bank', payday: 1.05, wk: [1.2, .95, .95, .95, 1, 1.1, 1.2], words: /deliver|\bapps?\b|rider|\bgrab|panda/i }
    ],
    credit: [
      { d: '2026-08-30', who: 'Office upstairs', what: 'coffee for meetings', amt: 5200, due: 10, got: '2026-09-12' },
      { d: '2026-10-31', who: 'Office upstairs', what: 'coffee for meetings', amt: 5600, due: 10, got: '2026-11-16' },
      { d: '2026-11-21', who: 'Wedding couple', what: 'coffee cart', amt: 15000, due: 14 },
      { d: '2026-11-30', who: 'Office upstairs', what: 'coffee for meetings', amt: 5400, due: 10 },
      { d: '2026-12-16', who: 'Church group', what: 'breakfast trays', amt: 3600, due: 10 }
    ],
    costs: [
      { cat: 'Rent', sup: 'Building owner', fixed: 1, once: 1, days: [1], amt: 28000, due: 4, pay: 3, how: 'bank' },
      { cat: 'Staff pay', sup: 'Staff', fixed: 1, days: [15, 31], amt: 24500, due: 0, pay: 0, how: 'cash' },
      { cat: 'Electricity', sup: 'Electric company', fixed: 1, once: 1, days: [9], amt: [12900, 12700, 13200, 14300, 15100, 15400, 14600, 14000, 13800, 13700, 13900, 13800, 0], due: 14, pay: 12, how: 'bank', dec: [] },
      { cat: 'Water', sup: 'Water company', fixed: 1, once: 1, days: [14], amt: [1820, 1790, 1810, 1880, 1930, 1950, 1870, 1840, 1830, 1860, 1850, 1840, 2290], due: 14, pay: 12, how: 'cash' },
      { cat: 'Internet', sup: 'Internet provider', fixed: 1, once: 1, days: [16], amt: 1699, due: 17, pay: 15, how: 'gcash', dec: [] },
      { cat: 'Milk', sup: 'Milk supplier', days: [5, 12, 19, 26], amt: 5880, due: 14, pay: 10, how: 'gcash', dec: [0, 1] },
      { cat: 'Coffee beans', sup: 'Coffee bean supplier', days: [18], amt: [22400, 21600, 21600, 22400, 22400, 22400, 21600, 21600, 22400, 22400, 23200, 23200, 0], due: 14, pay: 12, how: 'bank', dec: [] },
      { cat: 'Food supplies', sup: 'Public market', days: [6, 13, 20, 27], amt: [5100, 4900, 4950, 5000, 5050, 5100, 4900, 4950, 5000, 5100, 5150, 5200, 5300], due: 0, pay: 0, how: 'cash', dec: [0, 1] },
      { cat: 'Cups and packaging', sup: 'Packaging supplier', days: [9], amt: 5640, due: 14, pay: 12, how: 'gcash', no: 'PK-3307' },
      { cat: 'Cleaning', sup: 'Cleaning supplier', fixed: 1, once: 1, days: [11], amt: 2250, due: 0, pay: 0, how: 'cash' },
      { cat: 'Repairs', sup: 'Repair shop', fixed: 1, days: [17], amt: [0, 0, 1800, 0, 2600, 0, 0, 1500, 0, 1900, 0, 1400, 0], due: 0, pay: 0, how: 'cash' },
      { cat: 'Online ads', sup: 'Online ads', fixed: 1, once: 1, days: [3], amt: 2000, due: 0, pay: 0, how: 'gcash' }
    ],
    missing: { cat: 'Electricity', by: 11, word: 'electricity' },
    inbox: [
      { id: 'i1', flag: 'held', from: 'accounts@coffee-bean-suppller.example', usual: 'accounts@coffee-bean-supplier.example', subject: 'Invoice CB-1184, new account', got: '2026-12-18',
        sup: 'Coffee bean supplier', no: 'CB-1184', d: '2026-12-18', due: '2026-12-21', cat: 'Coffee beans', amt: 24000, payto: 'GCash ending 9153', oldpay: 'bank account ending 6620',
        lines: [['House blend, 1 kg', 30, 800]], note: 'We changed our account. Please pay today.' },
      { id: 'i2', flag: 'dup', from: 'orders@packaging-supplier.example', subject: 'Invoice PK-3307', got: '2026-12-16',
        sup: 'Packaging supplier', no: 'PK-3307', d: '2026-12-09', due: '2026-12-23', cat: 'Cups and packaging', amt: 5640, payto: 'GCash ending 4410',
        lines: [['Paper cups, 12 oz, box', 4, 960], ['Lids, box', 4, 450]] },
      { id: 'i3', flag: 'up', from: 'sales@milk-supplier.example', subject: 'Delivery receipt MK-2205', got: '2026-12-19',
        sup: 'Milk supplier', no: 'MK-2205', d: '2026-12-19', due: '2027-01-02', cat: 'Milk', amt: 6720, payto: 'GCash ending 7702',
        lines: [['Fresh milk, 1 litre', 60, 112]], old: 98, qty: 60, perMonth: 240, unit: 'litres', what: 'Fresh milk' },
      { id: 'i4', flag: 'unclear', from: 'Photo from your phone', subject: 'Market receipt', got: '2026-12-20', hand: 1, paid: 'cash',
        sup: 'Public market', no: '0092', d: '2026-12-20', due: '2026-12-20', cat: 'Food supplies', amt: 4220, alt: 4720, payto: 'Already paid in cash',
        lines: [['Eggs, trays', 8, 240], ['Vegetables', 1, 2300]] },
      { id: 'i5', flag: 'ready', from: 'ebill@internet-provider.example', subject: 'Your December bill', got: '2026-12-16',
        sup: 'Internet provider', no: '2207-12', d: '2026-12-16', due: '2027-01-02', cat: 'Internet', amt: 1699, payto: 'GCash biller 2207',
        lines: [['Fiber plan, December', 1, 1699]] },
      { id: 'i6', flag: 'skip', from: 'promo@cafe-chairs.example', subject: 'New chairs for your café', got: '2026-12-14', why: 'This is an advert, not a bill.' },
      { id: 'i7', flag: 'ready', late: 1, from: 'hello@pastry-kitchen.example', subject: 'Pastries, 20 December', got: '2026-12-20',
        sup: 'Pastry kitchen', no: 'PT-61', d: '2026-12-20', due: '2026-12-27', cat: 'Food supplies', amt: 3150, payto: 'GCash ending 5524',
        lines: [['Cheese rolls', 45, 40], ['Banana bread, loaf', 9, 150]] }
    ]
  },

  store: {
    label: 'Store or shop', name: 'Sample Store', seed: 37, open: 18000, cushion: 40000, draw: 9500,
    buy: { item: 'freezer', price: 38000 }, sells: /counter|bulk order/i,
    grow: [1.08, .95, .96, .98, .99, 1.0, .97, .98, .99, 1.0, 1.02, 1.03, 1.07],
    sales: [
      { cat: 'Counter sales', base: 5050, step: 1, gcash: .3, payday: 1.25, wk: [1.15, .95, .95, .95, 1, 1.05, 1.15], words: /counter|store|tinda/i },
      { cat: 'Bulk orders', base: 1170, step: 50, gcash: .5, payday: 1.2, wk: [.6, 1.1, 1, 1, 1.1, 1.2, 1], words: /bulk|wholesale|pakyaw/i }
    ],
    credit: [
      { d: '2026-09-18', who: 'Nearby eatery', what: 'rice and oil', amt: 7200, due: 14, got: '2026-10-05' },
      { d: '2026-11-18', who: 'Nearby eatery', what: 'rice and oil', amt: 7600, due: 14 },
      { d: '2026-12-05', who: 'Village office', what: 'event snacks', amt: 3850, due: 10 },
      { d: '2026-12-15', who: 'Tricycle group', what: 'bottled water', amt: 1900, due: 10 }
    ],
    costs: [
      { cat: 'Rent', sup: 'Building owner', fixed: 1, once: 1, days: [1], amt: 14000, due: 4, pay: 3, how: 'cash' },
      { cat: 'Staff pay', sup: 'Staff', fixed: 1, days: [15, 31], amt: 13000, due: 0, pay: 0, how: 'cash' },
      { cat: 'Electricity', sup: 'Electric company', fixed: 1, once: 1, days: [10], amt: [6700, 6500, 6600, 7100, 7500, 7700, 7300, 7000, 6900, 6900, 7000, 6900, 0], due: 14, pay: 12, how: 'bank', dec: [] },
      { cat: 'Internet', sup: 'Internet provider', fixed: 1, once: 1, days: [16], amt: 1499, due: 17, pay: 15, how: 'gcash', dec: [] },
      { cat: 'Groceries to sell', sup: 'Grocery wholesaler', days: [4, 11, 18, 25], amt: [28600, 26200, 26000, 26400, 26600, 26800, 26200, 26600, 26800, 27000, 27400, 27600, 28200], due: 14, pay: 12, how: 'bank', dec: [0, 1] },
      { cat: 'Rice to sell', sup: 'Rice supplier', days: [7], amt: 18000, due: 14, pay: 12, how: 'gcash', no: 'RC-0764' },
      { cat: 'Transport', sup: 'Delivery truck', fixed: 1, days: [12], amt: 3600, due: 0, pay: 0, how: 'cash' },
      { cat: 'Repairs', sup: 'Repair shop', fixed: 1, days: [17], amt: [0, 1200, 0, 0, 1900, 0, 900, 0, 0, 1600, 0, 1100, 0], due: 0, pay: 0, how: 'cash', dec: [] }
    ],
    missing: { cat: 'Electricity', by: 12, word: 'electricity' },
    inbox: [
      { id: 'i1', flag: 'held', from: 'billing@grocery-wholesa1er.example', usual: 'billing@grocery-wholesaler.example', subject: 'Invoice GW-9042, pay to new account', got: '2026-12-18',
        sup: 'Grocery wholesaler', no: 'GW-9042', d: '2026-12-18', due: '2026-12-21', cat: 'Groceries to sell', amt: 27600, payto: 'GCash ending 3367', oldpay: 'bank account ending 1195',
        lines: [['Canned goods, case', 18, 1150], ['Cooking oil, case', 5, 1380]], note: 'Our bank is under audit. Please use this GCash number.' },
      { id: 'i2', flag: 'dup', from: 'orders@rice-supplier.example', subject: 'Invoice RC-0764', got: '2026-12-17',
        sup: 'Rice supplier', no: 'RC-0764', d: '2026-12-07', due: '2026-12-21', cat: 'Rice to sell', amt: 18000, payto: 'GCash ending 8830',
        lines: [['Rice, 25 kg sack', 15, 1200]] },
      { id: 'i3', flag: 'up', from: 'sales@egg-farm.example', subject: 'Delivery receipt EG-310', got: '2026-12-19',
        sup: 'Egg farm', no: 'EG-310', d: '2026-12-19', due: '2026-12-26', cat: 'Groceries to sell', amt: 5200, payto: 'GCash ending 6001',
        lines: [['Eggs, tray of 30', 20, 260]], old: 230, qty: 20, perMonth: 80, unit: 'trays', what: 'Eggs' },
      { id: 'i4', flag: 'unclear', from: 'Photo from your phone', subject: 'Handwritten receipt', got: '2026-12-17', hand: 1, paid: 'cash',
        sup: 'Repair shop', no: '0233', d: '2026-12-17', due: '2026-12-17', cat: 'Repairs', amt: 1150, alt: 1750, payto: 'Already paid in cash',
        lines: [['Light and wiring', 1, 650], ['Labor', 1, 500]] },
      { id: 'i5', flag: 'ready', from: 'ebill@internet-provider.example', subject: 'Your December bill', got: '2026-12-16',
        sup: 'Internet provider', no: '9031-12', d: '2026-12-16', due: '2027-01-02', cat: 'Internet', amt: 1499, payto: 'GCash biller 9031',
        lines: [['Fiber plan, December', 1, 1499]] },
      { id: 'i6', flag: 'skip', from: 'deals@shelving.example', subject: 'Shelves at half price', got: '2026-12-14', why: 'This is an advert, not a bill.' },
      { id: 'i7', flag: 'ready', late: 1, from: 'hello@ice-supplier.example', subject: 'Ice, December', got: '2026-12-20',
        sup: 'Ice supplier', no: 'IC-88', d: '2026-12-20', due: '2026-12-27', cat: 'Groceries to sell', amt: 1680, payto: 'Cash on delivery',
        lines: [['Tube ice, bag', 42, 40]] }
    ]
  },

  empty: {
    label: 'Something else (start empty)', name: 'My business', seed: 1, open: 0, cushion: 10000, draw: 0,
    buy: { item: 'new machine', price: 20000 },
    grow: Array(13).fill(1), credit: [], inbox: [],
    sales: [{ cat: 'Sales', base: 0, step: 1, words: /./ }],
    costs: [
      { cat: 'Rent', sup: 'Building owner', fixed: 1, once: 1, days: [1], amt: 0, due: 0, pay: 0 },
      { cat: 'Staff pay', sup: 'Staff', fixed: 1, days: [15, 31], amt: 0, due: 0, pay: 0 },
      { cat: 'Stock', sup: 'Supplier', days: [10], amt: 0, due: 0, pay: 0 },
      { cat: 'Other costs', sup: 'Other', fixed: 1, days: [20], amt: 0, due: 0, pay: 0 }
    ]
  }
};

if (typeof module !== 'undefined') module.exports = { APP, FEE, VAT_LINE, COST_WORDS, TYPES };
