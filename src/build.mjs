// node src/build.mjs  ->  puts everything into one file that opens without internet
import { readFileSync as r, writeFileSync as w } from 'node:fs';
const here = new URL('.', import.meta.url), f = n => r(new URL(n, here), 'utf8');
const js = ['data.js', 'engine.js', 'voice.js', 'ui.js'].map(f).join('\n').replace(/^'use strict';$/gm, '').replace(/^if \(typeof (module|require)[^\n]*$/gm, '');
const out = f('index.html').replace('/*CSS*/', () => f('style.css')).replace('/*JS*/', () => "'use strict';\n" + js);
if (/<\/script/i.test(js)) throw new Error('script would end early');
w(new URL('../AI Accountant Demo.html', here), out); console.log('built', (out.length / 1024).toFixed(0) + ' KB');
