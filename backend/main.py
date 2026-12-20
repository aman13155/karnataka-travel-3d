"""Karnataka Tourism API and web server (FastAPI).

Run:   pip install -r requirements.txt   then   uvicorn main:app --reload --port 5000
Open:  http://localhost:5000          (site)      http://localhost:5000/docs   (API docs)

No database: places and budget templates are read from data/places.json. The front end also works without this server
(it falls back to js/places-data.js), so the same files can be hosted on any static host.
"""
import json
import secrets
import sqlite3
import time
from collections import defaultdict, deque
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

BASE = Path(__file__).resolve().parent
PUBLIC = (BASE.parent / "public").resolve()
DATA = json.loads((BASE / "data" / "places.json").read_text(encoding="utf-8"))
TEMPLATES: dict = DATA["templates"]
PLACES: list[dict] = DATA["list"]
BY_ID = {p["id"]: p for p in PLACES}
TIERS = ["budget", "comfort", "luxury"]
PARTS = ["stay", "food", "move", "do"]

app = FastAPI(title="Karnataka Tourism API", version="2.0.0",
              description="Top places in Karnataka and indicative trip budgets (INR, per person, twin sharing).")
app.add_middleware(GZipMiddleware, minimum_size=800)


def day_parts(place: dict, tier: int) -> dict:
    """Per person per day, with the place's own overrides applied."""
    t, o = TEMPLATES[place["bt"]], place.get("bx", {})
    return {k: (o.get(k) or t[k])[tier] for k in PARTS}


def public_place(p: dict) -> dict:
    out = {k: v for k, v in p.items() if k not in ("bt", "bx")}
    out["daily"] = {name: {**day_parts(p, i), "total": sum(day_parts(p, i).values())} for i, name in enumerate(TIERS)}
    return out


@app.get("/api/health")
def health():
    return {"ok": True, "places": len(PLACES)}


@app.get("/api/places")
def list_places(q: str = "", cat: str = "", sort: Literal["name", "low", "high"] = "name"):
    term, rows = q.strip().lower(), PLACES
    if cat and cat != "all":
        rows = [p for p in rows if cat in p["cat"]]
    if term:
        rows = [p for p in rows if term in f'{p["n"]} {p["reg"]} {p["tag"]} {" ".join(p["cat"])}'.lower()]
    out = [public_place(p) for p in rows]
    if sort == "name":
        out.sort(key=lambda p: p["n"])
    else:
        out.sort(key=lambda p: p["daily"]["budget"]["total"], reverse=(sort == "high"))
    return {"count": len(out), "places": out}


@app.get("/api/places/{place_id}")
def get_place(place_id: str):
    if place_id not in BY_ID:
        raise HTTPException(404, "Place not found")
    return public_place(BY_ID[place_id])


class Stop(BaseModel):
    place: str
    days: int = Field(1, ge=1, le=14)


class BudgetRequest(BaseModel):
    stops: list[Stop] = Field(min_length=1, max_length=30)
    travellers: int = Field(2, ge=1, le=20)
    style: Literal["budget", "comfort", "luxury"] = "comfort"
    include_travel: bool = True
    buffer: bool = True


@app.post("/api/budget")
def budget(req: BudgetRequest):
    """Same maths as the budget planner page: solo travellers pay 1.6x for a room, optional 10% buffer."""
    tier = TIERS.index(req.style)
    rows, totals = [], dict.fromkeys(["stay", "food", "move", "do", "reach"], 0.0)
    for s in req.stops:
        p = BY_ID.get(s.place)
        if not p:
            raise HTTPException(404, f"Unknown place: {s.place}")
        d = day_parts(p, tier)
        row = {"place": p["id"], "days": s.days,
               "stay": d["stay"] * s.days * (1.6 if req.travellers == 1 else 1), "food": d["food"] * s.days,
               "move": d["move"] * s.days, "do": d["do"] * s.days, "reach": p["reach"][tier] if req.include_travel else 0}
        row["per_person"] = sum(row[k] for k in ("stay", "food", "move", "do", "reach"))
        for k in totals:
            totals[k] += row[k]
        rows.append(row)
    per = sum(totals.values())
    buf = per * 0.1 if req.buffer else 0
    days = sum(s.days for s in req.stops)
    return {"style": req.style, "travellers": req.travellers, "days": days, "rows": rows, "totals": totals,
            "buffer": round(buf), "per_person": round(per + buf), "per_person_per_day": round((per + buf) / days),
            "group_total": round((per + buf) * req.travellers),
            "note": "Indicative estimates in INR, twin sharing. Confirm prices before booking."}


# ---- saved trip plans (SQLite file, no server to install) ----
_os = __import__("os")
# Vercel's filesystem is read-only except /tmp, so saved trips there are temporary. Use a hosted database for permanent trips.
DB_PATH = Path(_os.environ.get("TRIPS_DB") or ("/tmp/trips.sqlite3" if _os.environ.get("VERCEL") else BASE / "data" / "trips.sqlite3"))


def db():
    con = sqlite3.connect(DB_PATH)
    con.execute("CREATE TABLE IF NOT EXISTS trips (id TEXT PRIMARY KEY, plan TEXT NOT NULL, created REAL NOT NULL)")
    return con


_hits: dict[str, deque] = defaultdict(deque)


def limited(ip: str, limit: int = 20, window: int = 3600) -> bool:
    """At most `limit` saved plans per IP per hour (in-memory, per process)."""
    q, now = _hits[ip], time.time()
    while q and now - q[0] > window:
        q.popleft()
    if len(q) >= limit:
        return True
    q.append(now)
    return False


class TripPlan(BaseModel):
    stops: list[Stop] = Field(min_length=1, max_length=30)
    travellers: int = Field(2, ge=1, le=20)
    style: Literal["budget", "comfort", "luxury"] = "comfort"
    include_travel: bool = True
    buffer: bool = True


@app.post("/api/trips", status_code=201)
def save_trip(plan: TripPlan, request: Request):
    """Save a trip plan and return a short id for a shareable link (budget.html?trip=ID)."""
    ip = request.client.host if request.client else "unknown"
    if limited(ip):
        raise HTTPException(429, "Too many saved plans. Try again later.")
    for s in plan.stops:
        if s.place not in BY_ID:
            raise HTTPException(404, f"Unknown place: {s.place}")
    tid = secrets.token_urlsafe(6)
    with db() as con:
        con.execute("INSERT INTO trips VALUES (?, ?, ?)", (tid, plan.model_dump_json(), time.time()))
    return {"id": tid}


@app.get("/api/trips/{trip_id}")
def get_trip(trip_id: str):
    if not (4 <= len(trip_id) <= 16) or not all(c.isalnum() or c in "-_" for c in trip_id):
        raise HTTPException(404, "Trip not found")
    with db() as con:
        row = con.execute("SELECT plan FROM trips WHERE id = ?", (trip_id,)).fetchone()
    if not row:
        raise HTTPException(404, "Trip not found")
    return json.loads(row[0])


# ---- the website itself (must come last) ----
@app.get("/")
def home():
    return FileResponse(PUBLIC / "index.html")


@app.get("/{page}")
def page(page: str):
    f = (PUBLIC / (page if "." in page else page + ".html")).resolve()
    if PUBLIC in f.parents and f.is_file():
        return FileResponse(f)
    raise HTTPException(404, "Not found")


app.mount("/", StaticFiles(directory=PUBLIC), name="site")
