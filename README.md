# Karnataka Tourism

A cinematic travel guide for Karnataka: 30 top places with photos, how to reach, best time and detailed daily budgets, a trip budget planner, the 37 Aranya Vihaara treks, and a three.js + GSAP animated home page. Dark "night" theme. No database.

## Home page map
The home page has a 3D map of Karnataka (`public/js/map3d.js`): drag to turn it, point at a glowing dot to see the place and its daily budget. Without WebGL it shows a flat SVG map; both use each place's `ll` (latitude, longitude) in `places-data.js`. The outline and district borders are real GADM data (via github.com/geohacker/india, MIT licence), simplified by me into `public/js/karnataka-geo.js`. They use the older 27-district layout and are approximate, not for legal or survey use. Place coordinates are approximate too.

## Run with FastAPI (recommended)
```
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 5000
```
Open http://localhost:5000 for the site and http://localhost:5000/docs for the API.

| Endpoint | What it does |
|---|---|
| `GET /api/places?q=&cat=&sort=name\|low\|high` | list and filter places, with daily budgets for each style |
| `GET /api/places/{id}` | one place |
| `POST /api/budget` | trip total from stops, days, travellers, style (the planner page uses it when the server is running) |
| `POST /api/trips` | save a trip plan, returns a short id (shareable link `budget.html?trip=ID`); stored in `backend/data/trips.sqlite3`, 20 saves per IP per hour |
| `GET /api/trips/{id}` | load a saved plan |
| `GET /api/health` | status |

For the 3D scene libraries, run `npm install` in the project root once (copies three.js and GSAP into `public/vendor`). Without it they load from jsDelivr, and a built-in WebGL scene is the last fallback.

## Run without Python
`npm install && npm start` serves `public/` on http://localhost:5000. Everything works except the server-side budget endpoint (the page calculates locally).

## Editing content
- Places and budgets: `public/js/places-data.js`, then regenerate the API copy:
  `node -e 'global.window={};require("./public/js/places-data.js");require("fs").writeFileSync("backend/data/places.json",JSON.stringify(window.KT_PLACES,null,1))'`
- Budget numbers are indicative 2026 estimates per person per day (twin sharing); update them as prices change.
- Photos: put a file in `public/images/` and set `img` on the place. Places without one load a free Wikipedia photo in the visitor's browser (credited), or show a drawn landscape.
- Languages: English, ಕನ್ನಡ, हिन्दी (menu and main headings). New place text is English only.

## Host it
Static: publish `public/` (Vercel settings are in `vercel.json`). With the API: any host that runs Python (Render, Railway, a VPS): `uvicorn main:app --host 0.0.0.0 --port $PORT` from `backend/`.
