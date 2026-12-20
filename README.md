# Peso Guard: AI accountant demo

A clickable demo of a money app for small businesses. It shows today's cash, checks bills before they are paid, and answers "Can I buy it?" in plain English.

**This is a demo.** The businesses, emails and bills are made up, and the day is fixed at 20 December 2026. No AI runs in it and no email is connected. The sums, projections and downloads are real calculations. "Peso Guard" is a working name.

![Today: cash now, the tightest day ahead, and what needs attention](docs/screenshots/today.jpg)

| Bills | Ahead | Phone |
|---|---|---|
| ![Bills: a supplier's payment details changed](docs/screenshots/bills.jpg) | ![Ahead: can I buy a treadmill](docs/screenshots/ahead.jpg) | ![Today on a phone](docs/screenshots/phone.jpg) |

## What it does

- **Today:** cash now, a day-by-day projection, and the tightest day ahead.
- **Bills:** flags changed payment details, bills sent twice, price rises, missing regular bills and amounts that are hard to read.
- **Sales:** type a line such as `sold 3500 gcash`. If it can mean two things, it asks.
- **Ahead:** says whether a purchase fits, or the first day that it will, with instalments and lower or higher sales.
- **Reports:** profit by month, and files to download for an accountant.
- **Several businesses:** each one has its own books.

It does not file taxes and does not replace an accountant.

## Tech stack

Plain JavaScript, HTML and CSS, built into one HTML file that works offline. Node.js for the build and tests, with headless Chrome for the screen checks. No packages to install.

## Open it

Download `AI Accountant Demo.html` and double-click it.

## Change it

The source is in `src/`. Run these from the project folder:

```bash
node src/test.js
node src/build.mjs
```

| File | What it holds |
|---|---|
| `src/data.js` | The made-up businesses and bills |
| `src/engine.js` | The sums, projections and warnings |
| `src/voice.js` | The rules that read typed lines |
| `src/ui.js`, `src/style.css`, `src/index.html` | The screens |

## Tests

`src/test.js` runs 922 checks on the numbers. The scripts in `src/checks/` open a private Chrome (on a Mac) and test the buttons, offline use and downloads at laptop and phone sizes: `run-buttons.mjs`, `offline.mjs` and `real.mjs`. `guide.mjs` needs private notes that are not in this repo.
