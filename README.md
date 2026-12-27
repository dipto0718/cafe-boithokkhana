<div align="center">

# ☕ Cafe Boithok-Khana · বৈঠক-খানা

**QR table ordering & restaurant management system**
*“Your second home” — 10/14/1 Netaji Nagar, Kolkata 700040*

Created by **Diptanil Chakraborty**

Guests scan the QR on their table, order from their phone, play while they wait and split & pay at the table.
Waiters, the kitchen and the manager see everything live — one system, zero dependencies.

### ▶ [Open the live demo](https://dipto0718.github.io/cafe-boithokkhana/)

![Home page](docs/screenshots/home.jpg)

</div>

---

## ✨ What it does

| For | Features |
| --- | --- |
| 📱 **Guests** | Animated welcome by the owners as **3D characters** who change outfits (dhoti-punjabi → bodybuilder poses, laal-paar saree → jeans, black glasses and a coffee sip) · soft background music · Kolkata street animation (yellow taxi, metro, kites) · the cafe’s **real menu** (197 items), where every dish has its own **3D picture**, colour and loud headline · **make it yours**: tap an add-on and the burger opens, it drops in and the bun closes; spice level, sugar, ice, Veg/Egg/Chicken/Mix · allergy info · combo deals · request to order (or auto-accept) · one-time table code for friends · **watch your own dishes being made** while you wait, with a countdown · call waiter · Wi-Fi card · Adda Points · games + table quiz leaderboard · split bill · tip · UPI / card / cash · receipt · review |
| 🙋 **Waiters** | Live floor map with colour-coded tables · accept/deny table requests · send orders to the kitchen in one tap · calls & cash collection queue · take orders for walk-ins · close tables |
| 👨‍🍳 **Kitchen** | Cook login with a 4-digit PIN (demo PIN **1234**) · ticket board New → Cooking → Ready with timers · 📖 recipe card for every dish on a running order (ingredients × quantity, add-ons, guest notes, method) · prep list totalling ingredients for all running orders · records which cook started / finished each order |
| 📊 **Manager** | PIN login (starting PIN **0155**, change it in Settings) · Revenue & best sellers dashboard · menu editor & sold-out switch · printable table QR codes (rotate to kill old ones) · orders & bills · reviews · celebration hall enquiries · Star Wall for celebrity visits · cafe vibe & owner media · settings |

### 📱 Order straight from the phone
By default, a guest scans the table QR, types their name and taps **Start ordering** — no waiting.
For extra security, switch on **waiter approval** (waiter screen switch or Manager → Settings):

### 🔐 “Only your table can order” (waiter approval mode)
1. Scan the table QR → **Request to order**
2. The waiter glances at the table and taps **Accept**
3. The table gets a **one-time 4-digit code** friends use to join
4. **3 wrong codes** → that phone is blocked for the table
5. The code **dies when the bill is paid**; the manager can **rotate a table’s QR** any time

## 🎮 Cafe Owner Simulator

A small game about running Boithok-Khana for a day, at **`#/game`** (there is a door to it on the home page too).
Tap a table to take the order, pick up the food when it is ready, serve it, take the bill. Works with touch, mouse and keyboard.

| Owner | How the day feels |
| --- | --- |
| **Promith** | A fast day: guests can walk out. He has an energy bar, and when it is low he rests at a table, but only for a short time. The rest of him is a surprise. |
| **Tiyasha** | No stress: nobody walks out. Same cafe, plus one job that never stops: keep an eye on Promith, and end the adda when it gets too long. |

### ▶ [Play it now](https://dipto0718.github.io/cafe-boithokkhana/#/game)

Try it on your computer: run `npm start` and open **http://localhost:3000/#/game**. Progress is saved in the browser.

The rules are in `js/game/sim.js` (no screen code), what people say in `js/game/lines.js`, the table games in `js/game/minis.js`.

## 📸 Screens

| Welcome | Favourites | Menu cards |
| --- | --- | --- |
| ![](docs/screenshots/welcome.jpg) | ![](docs/screenshots/menu.jpg) | ![](docs/screenshots/cards.jpg) |

| Make it yours | Live cooking | Bill |
| --- | --- | --- |
| ![](docs/screenshots/dish.jpg) | ![](docs/screenshots/orders.jpg) | ![](docs/screenshots/bill.jpg) |

| Waiter floor | Kitchen display | Manager dashboard |
| --- | --- | --- |
| ![](docs/screenshots/waiter.jpg) | ![](docs/screenshots/kitchen.jpg) | ![](docs/screenshots/dashboard.jpg) |

## 🚀 Run it

Needs **Node.js 18+**. No `npm install` — there are no dependencies.

```bash
npm start
```

Open **http://localhost:3000**. The terminal also prints a Wi-Fi address (e.g. `http://192.168.1.20:3000`) —
phones on the same Wi-Fi can scan the table QR codes on the home page and order for real, while the
waiter tablet and kitchen screen update live.

### Share a temporary public link
With `npm start` running, open a second terminal and run:

```bash
npm run share
```

It prints a `https://….trycloudflare.com` link anyone can open — guests can even scan the table QRs from home.
Needs Cloudflare’s free `cloudflared.exe` in a `tools/` folder ([download](https://github.com/cloudflare/cloudflared/releases/latest)).
The link lasts while both commands keep running; it changes each time you start it.

### Two ways to demo

| Mode | How | Sync |
| --- | --- | --- |
| **Live server** | `npm start` | Real phones + tablets on the same Wi-Fi, via Server-Sent Events. Data saved in `data/db.json`. |
| **Browser demo** | GitHub Pages / any static host | Open the screens as tabs in **one browser** — they sync through `localStorage`. Each phone or browser keeps its own separate demo data. |

**Quick demo script:** open the home page → click *Table 3* (guest tab) → open *Waiter floor* in another tab → accept →
order → *Send to kitchen* → open *Kitchen* → Start → Ready → back on the guest tab: pay → receipt 🎉

### Publish a free live demo (GitHub Pages)
1. Push this repo to GitHub.
2. **Settings → Pages → Deploy from a branch → `main` / root**.
3. Your demo is at `https://<your-username>.github.io/<repo-name>/`.

## 🎨 Make it the owners’ own

Everything is editable in **Manager** (no code needed):

- **Cafe vibe** → owners’ greeting text, **voice greeting (mp3)**, **cafe vibe video (mp4)**, host names
- **Cafe vibe** → answer the open questions (pet friendly, smoking, celebration hall, live music) and attach a video / voice note to each
- **Star Wall** → add every celebrity visit with a photo
- **Upcoming Stars** → approve or delete guest selfies. Guests tap the mystery “Upcoming star” card (home page or Wait & play), the front camera opens, they pick a filter and send the photo
- **Menu** → the full menu (prices include GST) comes from the cafe’s menu card; edit customisation per dish as simple text, e.g. `+Add ons: Cheese +20, Mozzarella +40`. Allergy tags are a best guess from dish names — confirm with the kitchen
- **Menu → Photo** → swap any 3D picture for a real photo; a cut-out PNG on a transparent background looks best
- **Settings** → Wi-Fi, GST, service charge, auto-send to kitchen, wrong-code limit

Put media files in `assets/` and use paths like `assets/greeting.mp3`.

## 🧱 Tech

- Vanilla JavaScript (ES modules), HTML & CSS — no framework, no build step
- `server.js` — ~200 lines of Node `http`: static files + shared state + live updates (SSE) with optimistic concurrency
- QR codes: [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT, vendored in `js/vendor/`)
- Menu pictures and the owners: original 3D models rendered with Blender to small WebP files (`assets/food`, `assets/people`), loaded only when they scroll into view
- Fonts: Anton, Fraunces, Plus Jakarta Sans, Galada & Hind Siliguri (Google Fonts)
- Respects `prefers-reduced-motion`

```
index.html          app shell
server.js           live-sync server (npm start)
css/styles.css      design system + animations
css/flavour.css     guest look: colour per dish, cards, hero, dish sheet
js/art.js           which picture, colours and headline each dish gets
js/foodpics.js      list of the 3D pictures
js/prep3d.js        cooking and “make it yours” animations
js/app.js           router
js/store.js         state + sync (server SSE or localStorage)
js/actions.js       sessions, codes, orders, calls, billing
js/data.js          menu, tables & demo data
js/ui.js            sheets, toasts, confetti, QR, 3D owners
js/views/           hub · guest · waiter · kitchen · admin · games · game
js/game/            Cafe Owner Simulator: rules, lines, table games
css/game.css        its look (loaded only on #/game)
```

## 🛣️ Going to production

This is a working demo. Before real customers use it:
- Move the staff PIN checks to the server — in the demo they run in the browser, so they are a front door, not real security
- Replace the sample sales, ingredient costs and recipes with the cafe’s real numbers
- Enforce the code/approval checks on the server (the demo trusts the browser) and serve over HTTPS
- Connect a payment gateway (Razorpay / Paytm / PhonePe) — payments are simulated
- Connect an email/SMS service for receipts
- Move storage to a database (SQLite / Postgres / Firebase)

---

<div align="center">

Built for **[@cafe_boithok_khana](https://www.instagram.com/cafe_boithok_khana/)** · Kolkata ❤️
<br>Restaurant system created by **Diptanil Chakraborty**
<br><sub>The Boithok-Khana name, logo and menu belong to the cafe and its owners. Code under the MIT licence.</sub>

</div>
