# حاسبة ثمن الكيك — Cake price calculator

A free, static, mobile-first calculator for home bakers: real cost, cost per slice, suggested price and a quote she can print or screenshot for WhatsApp.

No login, no database, no analytics, no network calls of any kind. Everything lives in `localStorage` on her phone.

## Files

| File | What it is |
| --- | --- |
| `index.html` | The whole app shell (calculator + quote screen + sheets) |
| `styles.css` | All styling, including the print stylesheet |
| `app.js` | State, arithmetic, rendering, storage, quote |
| `data.js` | Seed ingredients, sample recipe, all strings (AR/EN) |
| `fonts.css` + `cairo-*.woff2` | Self-hosted Cairo webfont (Arabic + Latin subsets, variable 400-800) |
| `sw.js` | Service worker: offline after first load |
| `manifest.webmanifest`, `icon.svg`, `icon-192.png`, `icon-512.png` | Install-to-home-screen bits |

No build step, no dependencies, no server code. Open `index.html` from any static host.

## Deploy (both free)

**GitHub Pages**
1. Create a repo, upload these files at the root (not in a subfolder, or keep the subfolder path consistent).
2. Settings -> Pages -> Source: "Deploy from a branch" -> `main` / `/ (root)`.
3. Wait a minute; the site is at `https://<user>.github.io/<repo>/`.

**Cloudflare Pages**
1. Workers & Pages -> Create -> Pages -> "Upload assets".
2. Drag this folder in, deploy. You get a `*.pages.dev` URL immediately.

Relative paths are used throughout, so a subfolder deploy works.

## Local test

```
cd cake-calculator
python3 -m http.server 8000
# open http://localhost:8000
```

Service worker and offline mode need `http://localhost` or a real https host; `file://` skips the service worker but the calculator still works.

## Changing the defaults

- **Ingredient list and prices**: `data.js` -> `SEED`. `price` is MAD per **kg** (weight), per **litre** (volume) or per **piece** (count). Add or remove entries freely; `cat` must be one of `basics`, `flavour`, `nuts`, `other`.
- **Sample recipe**: `data.js` -> `SAMPLE`.
- **Font**: `fonts.css` + the two `cairo-*.woff2` files, applied through the `--font` variable at the top of `styles.css`. Swap in another family by replacing those two files and the variable.
- **Colours**: the `:root` block at the top of `styles.css` (rose, cream, gold, ink).
- **Any text, in both languages**: `data.js` -> `I18N` (each key is `[arabic, english]`).
- **Starting values** (packaging, hours, rate, margin, slices, exchange rates): `app.js` -> `DEFAULTS`.
- **Currency**: amounts are stored in MAD and converted for display. Rates are MAD per 1 EUR / 1 USD, editable in the app under Settings.

## Where the default prices come from

- Staples (flour, sugar, eggs, butter, milk, oil, yogurt, bananas, semolina) are observed market prices from prixo.ma for Agadir, 27 October 2026: https://prixo.ma/ar/agadir/
- Everything else is a plain estimate, labelled as such in the app ("الباقي تقديري").
- Exchange rates are xe.com mid-market on 23 December 2026 (1 EUR = 11.03 MAD, 1 USD = 10.31 MAD). Not live; editable.
- Every default is editable in the app, and the app tells her to replace them with her own market prices. Nothing is presented as an official or industry figure.

## Maths

```
ingredient cost = qty_in_base_units x price_per_base_unit
real cost       = ingredients + packaging + delivery + (hours x hourly rate)
suggested price = real cost / (1 - margin/100), rounded up to the nearest 5 MAD (0.5 for EUR/USD)
profit          = suggested price - real cost
price per slice = suggested price / slices
cost per slice  = real cost / slices
```

Margin is a share of the **selling price**, not a markup on cost. The app says this in both languages.

## Offline / updates

`sw.js` serves from cache first and refreshes the cache in the background, so a returning visitor gets the previous version immediately and the new one on the next visit. Bump `CACHE` in `sw.js` if you ever need to force-drop old caches.

## Tested

Headless Chrome at 390x844 (mobile, touch, DSF 2), 47 automated checks: arithmetic against an independent recompute, unit conversion (g<->kg keeps the amount), price edits, custom ingredients, margin/slices/delivery changes, negative input clamping, RTL and LTR, currency conversion, touch-target sizes, no horizontal scroll, localStorage persistence across reload, service worker registration, and a real offline reload. Print output is one A4 page with only the quote card.
