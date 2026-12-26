#!/usr/bin/env python3
"""UrbanLife RP vertical-slice server: stdlib HTTP + SQLite persistence."""
from __future__ import annotations
import json, math, os, secrets, sqlite3, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parent
DB = Path(os.environ.get("URBANLIFE_DB", ROOT / "urbanlife.sqlite3"))
JOBS = [
    ("Civil", 0), ("Police", 220), ("Gendarmerie", 230), ("Pompiers", 210), ("Ambulancier", 200),
    ("Médecin", 210), ("Mécanicien", 170), ("Dépanneur", 160), ("Chauffeur de taxi", 140),
    ("Chauffeur de bus", 150), ("Transporteur", 180), ("Éboueur", 130), ("Agriculteur", 130),
    ("Commerçant", 150), ("Restaurateur", 160), ("Agent immobilier", 170), ("Avocat", 190),
    ("Juge", 230), ("Entrepreneur", 180),
]
# (grade, shifts required, salary multiplier)
GRADES = [
    ("Stagiaire", 0, 1.0),
    ("Employé", 3, 1.1),
    ("Responsable", 8, 1.2),
    ("Direction", 15, 1.35),
]
WORK_COOLDOWN = 5
MIN_AGE, MAX_AGE = 18, 90


def connect():
    db = sqlite3.connect(DB, timeout=10)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys=ON")
    return db


def init_db():
    with connect() as db:
        db.executescript("""
        CREATE TABLE IF NOT EXISTS players(
          id INTEGER PRIMARY KEY, token TEXT UNIQUE NOT NULL, first_name TEXT NOT NULL, last_name TEXT NOT NULL,
          age INTEGER NOT NULL DEFAULT 25, job TEXT NOT NULL DEFAULT 'Civil', grade TEXT NOT NULL DEFAULT 'Citoyen',
          cash INTEGER NOT NULL DEFAULT 240, bank INTEGER NOT NULL DEFAULT 12450,
          hunger REAL NOT NULL DEFAULT 78, thirst REAL NOT NULL DEFAULT 84, energy REAL NOT NULL DEFAULT 68,
          health REAL NOT NULL DEFAULT 92, x REAL NOT NULL DEFAULT 38, y REAL NOT NULL DEFAULT 41,
          shifts INTEGER NOT NULL DEFAULT 0, last_work_at INTEGER NOT NULL DEFAULT 0, last_tick INTEGER NOT NULL DEFAULT 0,
          created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS assets(id INTEGER PRIMARY KEY, player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
          kind TEXT NOT NULL, name TEXT NOT NULL, data TEXT NOT NULL DEFAULT '{}');
        CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY, player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
          name TEXT NOT NULL, text TEXT NOT NULL, created_at INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY, player_id INTEGER, action TEXT NOT NULL, details TEXT NOT NULL, created_at INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS world(id INTEGER PRIMARY KEY CHECK(id=1), weather TEXT NOT NULL DEFAULT 'Clair', day INTEGER NOT NULL DEFAULT 1);
        INSERT OR IGNORE INTO world(id) VALUES(1);
        """)
        # Lightweight migration for databases created by earlier versions.
        columns = {row["name"] for row in db.execute("PRAGMA table_info(players)")}
        additions = {
            "shifts": "INTEGER NOT NULL DEFAULT 0",
            "last_work_at": "INTEGER NOT NULL DEFAULT 0",
            "last_tick": "INTEGER NOT NULL DEFAULT 0",
        }
        for name, definition in additions.items():
            if name not in columns:
                db.execute(f"ALTER TABLE players ADD COLUMN {name} {definition}")
        db.execute("UPDATE players SET last_tick=updated_at WHERE last_tick=0")


def grade_for(shifts):
    current = GRADES[0]
    for grade in GRADES:
        if shifts >= grade[1]:
            current = grade
    return current


def next_grade(shifts):
    for grade in GRADES:
        if grade[1] > shifts:
            return grade
    return None


def salary_for(job, grade):
    base = next((salary for name, salary in JOBS if name == job), 0)
    multiplier = next((item[2] for item in GRADES if item[0] == grade), 1.0)
    return int(round(base * multiplier))


def jobs_payload():
    return [
        {
            "name": name,
            "salary": salary,
            "grades": [{"name": grade, "shifts": shifts, "multiplier": mult} for grade, shifts, mult in GRADES],
        }
        for name, salary in JOBS
    ]


def player_json(db, row):
    assets = [dict(a) | {"data": json.loads(a["data"])} for a in db.execute("SELECT kind,name,data FROM assets WHERE player_id=? ORDER BY id", (row["id"],))]
    current = grade_for(row["shifts"])
    upcoming = next_grade(row["shifts"])
    return {
        "id": row["id"], "firstName": row["first_name"], "lastName": row["last_name"], "age": row["age"],
        "job": row["job"], "grade": row["grade"] if row["job"] != "Civil" else "Citoyen",
        "shifts": row["shifts"], "salary": salary_for(row["job"], row["grade"]),
        "nextPromotion": upcoming[1] if upcoming else None,
        "cash": row["cash"], "bank": row["bank"], "hunger": row["hunger"], "thirst": row["thirst"],
        "energy": row["energy"], "health": row["health"], "x": row["x"], "y": row["y"], "assets": assets,
    }


def tick_player(db, player, now):
    """Persist gentle survival decay based on elapsed real time since the last tick."""
    last_tick = player["last_tick"] or player["updated_at"] or now
    elapsed = min(max(0, now - last_tick), 3600)
    if elapsed <= 0:
        return player
    hunger = max(0.0, player["hunger"] - elapsed * 0.012)
    thirst = max(0.0, player["thirst"] - elapsed * 0.018)
    energy = max(0.0, player["energy"] - elapsed * 0.006)
    health = player["health"]
    if hunger <= 0 or thirst <= 0:
        health = max(0.0, health - elapsed * 0.01)
    db.execute("UPDATE players SET hunger=?,thirst=?,energy=?,health=?,last_tick=? WHERE id=?",
               (round(hunger, 3), round(thirst, 3), round(energy, 3), round(health, 3), now, player["id"]))
    db.commit()
    return db.execute("SELECT * FROM players WHERE id=?", (player["id"],)).fetchone()


class RequestError(Exception):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.status = status
        self.message = message


def fail(message, code=400):
    raise RequestError(message, code)


class Handler(BaseHTTPRequestHandler):
    server_version = "UrbanLife/0.2"

    def log_message(self, fmt, *args):
        if os.environ.get("URBANLIFE_LOG"):
            super().log_message(fmt, *args)

    def send_json(self, data, status=200, head_only=False):
        raw = json.dumps(data, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.end_headers()
        if not head_only:
            self.wfile.write(raw)

    def body(self):
        try:
            length = int(self.headers.get("Content-Length", 0))
            if length < 0 or length > 10000:
                fail("Corps trop volumineux")
            data = json.loads(self.rfile.read(length) or b"{}")
        except RequestError:
            raise
        except (ValueError, UnicodeDecodeError):
            fail("Corps JSON invalide")
        if not isinstance(data, dict):
            fail("Un objet JSON est requis")
        return data

    def auth(self, db):
        token = self.headers.get("Authorization", "").removeprefix("Bearer ").strip()
        row = db.execute("SELECT * FROM players WHERE token=?", (token,)).fetchone()
        if not row:
            fail("Session absente ou expirée", 401)
        return row

    def do_GET(self):
        path = urlparse(self.path).path
        if path == "/api/jobs":
            return self.send_json({"jobs": jobs_payload()})
        if path.startswith("/api/"):
            try:
                with connect() as db:
                    p = self.auth(db)
                    if path == "/api/state":
                        p = tick_player(db, p, int(time.time()))
                        messages = [dict(m) for m in db.execute("SELECT name,text,created_at FROM messages ORDER BY id DESC LIMIT 30")][::-1]
                        world = dict(db.execute("SELECT weather,day FROM world WHERE id=1").fetchone())
                        others = [
                            {"name": f'{r["first_name"]} {r["last_name"]}', "x": r["x"], "y": r["y"], "job": r["job"]}
                            for r in db.execute(
                                "SELECT first_name,last_name,x,y,job FROM players WHERE id!=? AND updated_at>? ORDER BY updated_at DESC LIMIT 32",
                                (p["id"], int(time.time()) - 90),
                            )
                        ]
                        return self.send_json({
                            "player": player_json(db, p), "messages": messages, "others": others,
                            "world": world, "jobs": jobs_payload(),
                        })
                    if path == "/api/audit":
                        events = []
                        for row in db.execute("SELECT action,details,created_at FROM audit WHERE player_id=? ORDER BY id DESC LIMIT 30", (p["id"],)):
                            try:
                                details = json.loads(row["details"])
                            except (TypeError, ValueError):
                                details = {}
                            events.append({"action": row["action"], "details": details, "createdAt": row["created_at"]})
                        return self.send_json({"events": events})
                    return self.send_json({"error": "Route inconnue"}, 404)
            except RequestError as e:
                return self.send_json({"error": e.message}, e.status)
            except Exception:
                if os.environ.get("URBANLIFE_LOG"):
                    import traceback
                    traceback.print_exc()
                return self.send_json({"error": "Erreur interne du serveur"}, 500)
        return self.static(path)

    def static(self, path):
        name = "index.html" if path == "/" else path.lstrip("/")
        target = (ROOT / name).resolve()
        if ROOT not in target.parents and target != ROOT:
            return self.send_json({"error": "Introuvable"}, 404)
        if not target.is_file():
            return self.send_json({"error": "Introuvable"}, 404)
        data = target.read_bytes()
        typ = "text/html; charset=utf-8" if target.suffix == ".html" else "application/octet-stream"
        self.send_response(200)
        self.send_header("Content-Type", typ)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.end_headers()
        self.wfile.write(data)

    def do_HEAD(self):
        path = urlparse(self.path).path
        if path.startswith("/api/"):
            return self.send_json({"error": "Méthode HTTP non prise en charge pour HEAD"}, 405, head_only=True)
        name = "index.html" if path == "/" else path.lstrip("/")
        target = (ROOT / name).resolve()
        if ROOT not in target.parents and target != ROOT:
            return self.send_json({"error": "Introuvable"}, 404, head_only=True)
        if not target.is_file():
            return self.send_json({"error": "Introuvable"}, 404, head_only=True)
        data = target.read_bytes()
        typ = "text/html; charset=utf-8" if target.suffix == ".html" else "application/octet-stream"
        self.send_response(200)
        self.send_header("Content-Type", typ)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.end_headers()

    def method_not_allowed(self):
        self.send_json({"error": "Méthode HTTP non autorisée"}, 405)

    do_PUT = method_not_allowed
    do_PATCH = method_not_allowed
    do_DELETE = method_not_allowed

    def do_POST(self):
        path = urlparse(self.path).path
        try:
            data = self.body()
            with connect() as db:
                if path == "/api/login":
                    # A stored key only resumes an existing citizen; it never silently creates another one.
                    key = str(data.get("key", "")).strip()[:100]
                    if key:
                        row = db.execute("SELECT * FROM players WHERE token=?", (key,)).fetchone()
                        if not row:
                            fail("Session expirée ou invalide", 401)
                        return self.send_json({"token": key, "player": player_json(db, row)})
                    first = str(data.get("firstName", "Alex")).strip()
                    last = str(data.get("lastName", "Martin")).strip()
                    if not first or not last:
                        fail("Prénom et nom requis")
                    if len(first) > 24 or len(last) > 24:
                        fail("Prénom et nom limités à 24 caractères")
                    try:
                        age = int(data.get("age", 25))
                    except (TypeError, ValueError):
                        fail("Âge invalide")
                    if not MIN_AGE <= age <= MAX_AGE:
                        fail(f"L'âge doit être compris entre {MIN_AGE} et {MAX_AGE} ans")
                    token = secrets.token_urlsafe(32)
                    now = int(time.time())
                    cur = db.execute(
                        "INSERT INTO players(token,first_name,last_name,age,created_at,updated_at,last_tick) VALUES(?,?,?,?,?,?,?)",
                        (token, first, last, age, now, now, now),
                    )
                    pid = cur.lastrowid
                    db.execute("INSERT INTO assets(player_id,kind,name,data) VALUES(?,?,?,?)",
                               (pid, "vehicle", "Declasse Premier", json.dumps({"plate": f"RP-{pid:04d}", "fuel": 72, "condition": 100, "insured": True})))
                    db.execute("INSERT INTO assets(player_id,kind,name,data) VALUES(?,?,?,?)",
                               (pid, "document", "Carte d'identité", json.dumps({"age": age})))
                    db.commit()
                    row = db.execute("SELECT * FROM players WHERE id=?", (pid,)).fetchone()
                    return self.send_json({"token": token, "player": player_json(db, row)}, 201)
                p = self.auth(db)
                pid = p["id"]
                now = int(time.time())
                if path == "/api/position":
                    try:
                        x = float(data.get("x", p["x"]))
                        y = float(data.get("y", p["y"]))
                    except (TypeError, ValueError):
                        fail("Position invalide")
                    if not (math.isfinite(x) and math.isfinite(y)):
                        fail("Position invalide")
                    x = max(-500.0, min(500.0, x))
                    y = max(-420.0, min(420.0, y))
                    db.execute("UPDATE players SET x=?,y=?,updated_at=? WHERE id=?", (x, y, now, pid))
                    db.commit()
                    return self.send_json({"ok": True})
                if path == "/api/chat":
                    text = " ".join(str(data.get("text", "")).split())[:240]
                    if not text:
                        fail("Message vide")
                    db.execute("INSERT INTO messages(player_id,name,text,created_at) VALUES(?,?,?,?)",
                               (pid, f'{p["first_name"]} {p["last_name"]}', text, now))
                    db.commit()
                    return self.send_json({"ok": True})
                if path != "/api/action":
                    return self.send_json({"error": "Route inconnue"}, 404)
                action = str(data.get("action", ""))
                try:
                    amount = int(data.get("amount", 0))
                except (TypeError, ValueError):
                    fail("Montant invalide")
                details = {}
                # Every state-changing action is checked and committed by the server.
                db.execute("BEGIN IMMEDIATE")
                p = db.execute("SELECT * FROM players WHERE id=?", (pid,)).fetchone()
                if action == "job":
                    job = str(data.get("job", ""))
                    item = next((j for j in JOBS if j[0] == job), None)
                    if not item:
                        fail("Métier inconnu")
                    if job != p["job"]:
                        db.execute("UPDATE players SET job=?,grade='Stagiaire',shifts=0,last_work_at=0,updated_at=? WHERE id=?", (job, now, pid))
                    else:
                        db.execute("UPDATE players SET updated_at=? WHERE id=?", (now, pid))
                    details = {"job": job, "salary": item[1]}
                elif action == "work":
                    salary = salary_for(p["job"], p["grade"])
                    if salary <= 0:
                        fail("Choisissez un métier avant de prendre un service")
                    if p["energy"] < 10:
                        fail("Énergie insuffisante : reposez-vous avant de travailler")
                    if p["last_work_at"]:
                        wait = WORK_COOLDOWN - (now - p["last_work_at"])
                        if wait > 0:
                            fail(f"Reprenez votre service dans {wait} s")
                    shifts = p["shifts"] + 1
                    new_grade = grade_for(shifts)[0]
                    db.execute(
                        "UPDATE players SET bank=bank+?,energy=MAX(0,energy-10),shifts=?,grade=?,last_work_at=?,updated_at=? WHERE id=?",
                        (salary, shifts, new_grade, now, now, pid),
                    )
                    details = {"paid": salary, "shifts": shifts, "grade": new_grade}
                    if new_grade != p["grade"]:
                        details["promoted"] = new_grade
                elif action == "eat":
                    if p["cash"] < 12:
                        fail("Il vous faut €12 en liquide")
                    db.execute("UPDATE players SET cash=cash-12,hunger=MIN(100,hunger+30),thirst=MIN(100,thirst+4),updated_at=? WHERE id=?", (now, pid))
                    details = {"cost": 12}
                elif action == "drink":
                    if p["cash"] < 4:
                        fail("Il vous faut €4 en liquide")
                    db.execute("UPDATE players SET cash=cash-4,thirst=MIN(100,thirst+35),updated_at=? WHERE id=?", (now, pid))
                    details = {"cost": 4}
                elif action in ("deposit", "withdraw"):
                    if amount <= 0 or amount > 1000000:
                        fail("Montant invalide (entre 1 et 1 000 000 €)")
                    field_from, field_to = ("cash", "bank") if action == "deposit" else ("bank", "cash")
                    if p[field_from] < amount:
                        fail("Solde insuffisant")
                    db.execute(f"UPDATE players SET {field_from}={field_from}-?,{field_to}={field_to}+?,updated_at=? WHERE id=?", (amount, amount, now, pid))
                    details = {"amount": amount}
                elif action == "buy_home":
                    cost = 6500
                    if db.execute("SELECT 1 FROM assets WHERE player_id=? AND kind='property'", (pid,)).fetchone():
                        fail("Vous possédez déjà un logement")
                    if p["bank"] < cost:
                        fail("Solde insuffisant : €6 500 requis")
                    db.execute("UPDATE players SET bank=bank-?,updated_at=? WHERE id=?", (cost, now, pid))
                    db.execute("INSERT INTO assets(player_id,kind,name,data) VALUES(?,?,?,?)",
                               (pid, "property", "Appartement · Résidence des Pins", json.dumps({"keys": 1, "storage": []})))
                    details = {"cost": cost}
                elif action == "refuel":
                    vehicle = db.execute("SELECT * FROM assets WHERE player_id=? AND kind='vehicle' ORDER BY id LIMIT 1", (pid,)).fetchone()
                    if not vehicle:
                        fail("Aucun véhicule possédé")
                    v = json.loads(vehicle["data"])
                    if v.get("fuel", 0) >= 100:
                        fail("Le réservoir est déjà plein")
                    cost = max(1, int((100 - v.get("fuel", 0)) * 0.7))
                    if p["cash"] < cost:
                        fail(f"€{cost} en liquide requis")
                    v["fuel"] = 100
                    db.execute("UPDATE assets SET data=? WHERE id=?", (json.dumps(v), vehicle["id"]))
                    db.execute("UPDATE players SET cash=cash-?,updated_at=? WHERE id=?", (cost, now, pid))
                    details = {"cost": cost}
                elif action == "repair":
                    vehicle = db.execute("SELECT * FROM assets WHERE player_id=? AND kind='vehicle' ORDER BY id LIMIT 1", (pid,)).fetchone()
                    if not vehicle:
                        fail("Aucun véhicule possédé")
                    v = json.loads(vehicle["data"])
                    if v.get("condition", 100) >= 100:
                        fail("Le véhicule est déjà en parfait état")
                    cost = max(20, int((100 - v.get("condition", 100)) * 4))
                    if p["bank"] < cost:
                        fail(f"€{cost} sur le compte requis")
                    v["condition"] = 100
                    db.execute("UPDATE assets SET data=? WHERE id=?", (json.dumps(v), vehicle["id"]))
                    db.execute("UPDATE players SET bank=bank-?,updated_at=? WHERE id=?", (cost, now, pid))
                    details = {"cost": cost}
                elif action == "medical":
                    if p["health"] >= 99.5:
                        fail("Vous êtes déjà en pleine santé")
                    cost = max(50, int((100 - p["health"]) * 8))
                    if p["bank"] < cost:
                        fail(f"Facture médicale de €{cost} : solde insuffisant")
                    db.execute("UPDATE players SET bank=bank-?,health=100,updated_at=? WHERE id=?", (cost, now, pid))
                    details = {"cost": cost}
                elif action == "sleep":
                    home = db.execute("SELECT 1 FROM assets WHERE player_id=? AND kind='property'", (pid,)).fetchone()
                    cost = 0 if home else 15
                    if cost and p["cash"] < cost:
                        fail("Il vous faut €15 en liquide pour dormir à l'hôtel")
                    db.execute(
                        "UPDATE players SET energy=100,health=MIN(100,health+10),hunger=MAX(0,hunger-8),thirst=MAX(0,thirst-12),cash=cash-?,updated_at=? WHERE id=?",
                        (cost, now, pid),
                    )
                    details = {"cost": cost, "home": bool(home)}
                elif action == "fine":
                    amount = max(20, min(amount, 1000))
                    if p["job"] not in ("Police", "Gendarmerie"):
                        fail("Action réservée aux forces de l'ordre")
                    if p["bank"] < amount:
                        fail("Le compte du citoyen ne peut pas couvrir cette amende")
                    db.execute("UPDATE players SET bank=bank-?,updated_at=? WHERE id=?", (amount, now, pid))
                    details = {"fine": amount, "subject": "vous-même (démo solo)"}
                else:
                    fail("Action inconnue")
                db.execute("UPDATE players SET last_tick=? WHERE id=?", (now, pid))
                db.execute("INSERT INTO audit(player_id,action,details,created_at) VALUES(?,?,?,?)",
                           (pid, action, json.dumps(details, ensure_ascii=False), now))
                db.commit()
                fresh = db.execute("SELECT * FROM players WHERE id=?", (pid,)).fetchone()
                return self.send_json({"ok": True, "player": player_json(db, fresh), "details": details})
        except RequestError as e:
            return self.send_json({"error": e.message}, e.status)
        except (TypeError, ValueError, OverflowError):
            return self.send_json({"error": "Paramètres invalides"}, 400)
        except Exception:
            if os.environ.get("URBANLIFE_LOG"):
                import traceback
                traceback.print_exc()
            return self.send_json({"error": "Erreur interne du serveur"}, 500)


if __name__ == "__main__":
    init_db()
    host = os.environ.get("HOST", "0.0.0.0")
    port = int(os.environ.get("PORT", "3002"))
    print(f"UrbanLife RP running at http://{host}:{port} · SQLite: {DB}", flush=True)
    ThreadingHTTPServer((host, port), Handler).serve_forever()
