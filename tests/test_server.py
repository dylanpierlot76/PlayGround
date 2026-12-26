"""HTTP/SQLite integration tests for the UrbanLife vertical slice."""
import json
import os
import tempfile
import threading
import time
import unittest
from http.server import ThreadingHTTPServer
from urllib.error import HTTPError
from urllib.request import Request, urlopen

import server


class UrbanLifeHTTPTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tempdir = tempfile.TemporaryDirectory()
        server.DB = os.path.join(cls.tempdir.name, "test.sqlite3")
        server.init_db()
        cls.httpd = ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
        cls.thread = threading.Thread(target=cls.httpd.serve_forever, daemon=True)
        cls.thread.start()
        cls.base = f"http://127.0.0.1:{cls.httpd.server_port}"

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown()
        cls.httpd.server_close()
        cls.thread.join(timeout=2)
        cls.tempdir.cleanup()

    def request(self, method, path, payload=None, token=None):
        data = None if payload is None else json.dumps(payload).encode()
        headers = {"Content-Type": "application/json"}
        if token:
            headers["Authorization"] = f"Bearer {token}"
        request = Request(self.base + path, data=data, headers=headers, method=method)
        try:
            with urlopen(request, timeout=3) as response:
                return response.status, json.loads(response.read())
        except HTTPError as error:
            try:
                return error.code, json.loads(error.read())
            finally:
                error.close()

    def create_player(self, first="Test", last="Joueur", age=27):
        status, result = self.request("POST", "/api/login", {"firstName": first, "lastName": last, "age": age})
        self.assertEqual(status, 201)
        return result["token"], result["player"]

    def action(self, token, action, **values):
        return self.request("POST", "/api/action", {"action": action, **values}, token)

    def test_character_and_state_persist_in_sqlite(self):
        token, player = self.create_player()
        self.assertEqual((player["firstName"], player["lastName"], player["age"]), ("Test", "Joueur", 27))
        self.assertEqual(len(player["assets"]), 2)
        status, state = self.request("GET", "/api/state", token=token)
        self.assertEqual(status, 200)
        self.assertEqual(state["player"]["id"], player["id"])
        status, again = self.request("POST", "/api/login", {"key": token})
        self.assertEqual(status, 200)
        self.assertEqual(again["player"]["id"], player["id"])

    def test_job_and_paid_shift_are_authoritative(self):
        token, player = self.create_player()
        initial_bank = player["bank"]
        status, result = self.action(token, "job", job="Mécanicien")
        self.assertEqual(status, 200)
        self.assertEqual(result["player"]["job"], "Mécanicien")
        status, result = self.action(token, "work")
        self.assertEqual(status, 200)
        self.assertEqual(result["player"]["bank"], initial_bank + 170)
        with server.connect() as db:
            self.assertGreaterEqual(db.execute("SELECT COUNT(*) FROM audit WHERE player_id=?", (player["id"],)).fetchone()[0], 2)

    def test_money_and_needs_actions_validate_and_commit(self):
        token, player = self.create_player()
        status, result = self.action(token, "eat")
        self.assertEqual(status, 200)
        self.assertEqual(result["player"]["cash"], player["cash"] - 12)
        self.assertGreater(result["player"]["hunger"], player["hunger"])
        status, result = self.action(token, "deposit", amount=100)
        self.assertEqual(status, 200)
        self.assertEqual(result["player"]["cash"], player["cash"] - 112)
        status, result = self.action(token, "deposit", amount=100000)
        self.assertEqual(status, 400)
        self.assertIn("Solde", result["error"])

    def test_permission_and_duplicate_property_are_enforced(self):
        token, player = self.create_player()
        status, result = self.action(token, "fine", amount=200)
        self.assertEqual(status, 400)
        self.assertIn("forces de l'ordre", result["error"])
        status, result = self.action(token, "buy_home")
        self.assertEqual(status, 200)
        status, result = self.action(token, "buy_home")
        self.assertEqual(status, 400)
        self.assertIn("déjà", result["error"])

    def test_invalid_session_and_unknown_job_are_rejected(self):
        status, result = self.request("GET", "/api/state", token="not-a-token")
        self.assertEqual(status, 401)
        token, _ = self.create_player()
        status, result = self.action(token, "job", job="Admin")
        self.assertEqual(status, 400)

    def test_jobs_catalog_contains_all_configured_roles(self):
        status, result = self.request("GET", "/api/jobs")
        self.assertEqual(status, 200)
        self.assertEqual([job["name"] for job in result["jobs"]], [name for name, _ in server.JOBS])

    def test_position_chat_property_vehicle_and_audit_persist(self):
        token, player = self.create_player("RP", "Multi")
        status, _ = self.request("POST", "/api/position", {"x": 123.5, "y": -88.25}, token)
        self.assertEqual(status, 200)
        status, _ = self.request("POST", "/api/chat", {"text": "Message persistant"}, token)
        self.assertEqual(status, 200)
        status, result = self.request("GET", "/api/state", token=token)
        self.assertEqual(status, 200)
        self.assertEqual((result["player"]["x"], result["player"]["y"]), (123.5, -88.25))
        self.assertTrue(any(m["text"] == "Message persistant" for m in result["messages"]))
        status, _ = self.action(token, "buy_home")
        self.assertEqual(status, 200)
        status, result = self.action(token, "refuel")
        self.assertEqual(status, 200)
        self.assertEqual(result["player"]["assets"][0]["data"]["fuel"], 100)
        with server.connect() as db:
            audit_count = db.execute("SELECT COUNT(*) FROM audit WHERE player_id=?", (player["id"],)).fetchone()[0]
            property_count = db.execute("SELECT COUNT(*) FROM assets WHERE player_id=? AND kind='property'", (player["id"],)).fetchone()[0]
        self.assertGreaterEqual(audit_count, 2)
        self.assertEqual(property_count, 1)

    def test_invalid_json_position_bounds_and_empty_chat_are_rejected(self):
        token, _ = self.create_player()
        status, _ = self.request("POST", "/api/chat", {"text": "   "}, token)
        self.assertEqual(status, 400)
        status, result = self.request("POST", "/api/position", {"x": 9999, "y": -9999}, token)
        self.assertEqual(status, 200)
        status, state = self.request("GET", "/api/state", token=token)
        self.assertEqual((state["player"]["x"], state["player"]["y"]), (500.0, -420.0))

    def test_unknown_stored_key_is_rejected_without_creating_a_citizen(self):
        with server.connect() as db:
            before = db.execute("SELECT COUNT(*) FROM players").fetchone()[0]
        status, result = self.request("POST", "/api/login", {"key": "cle-inconnue"})
        self.assertEqual(status, 401)
        self.assertIn("Session", result["error"])
        with server.connect() as db:
            after = db.execute("SELECT COUNT(*) FROM players").fetchone()[0]
        self.assertEqual(before, after)

    def test_login_money_and_position_validation(self):
        status, result = self.request("POST", "/api/login", {"firstName": "A", "lastName": "B", "age": 17})
        self.assertEqual(status, 400)
        status, result = self.request("POST", "/api/login", {"firstName": "   ", "lastName": "B", "age": 25})
        self.assertEqual(status, 400)
        token, _ = self.create_player()
        status, result = self.action(token, "deposit", amount=0)
        self.assertEqual(status, 400)
        self.assertIn("Montant", result["error"])
        status, result = self.action(token, "deposit", amount="abc")
        self.assertEqual(status, 400)
        status, result = self.request("POST", "/api/position", {"x": float("nan"), "y": 10}, token)
        self.assertEqual(status, 400)

    def test_work_cooldown_promotion_sleep_and_audit(self):
        token, player = self.create_player()
        status, _ = self.action(token, "job", job="Mécanicien")
        self.assertEqual(status, 200)
        status, result = self.action(token, "work")
        self.assertEqual(status, 200)
        self.assertEqual(result["details"]["paid"], 170)
        status, result = self.action(token, "work")
        self.assertEqual(status, 400)
        self.assertIn("service", result["error"])
        for expected_paid, expected_grade in ((170, "Stagiaire"), (170, "Employé"), (187, "Employé")):
            with server.connect() as db:
                db.execute("UPDATE players SET last_work_at=0,energy=100 WHERE id=?", (player["id"],))
                db.commit()
            status, result = self.action(token, "work")
            self.assertEqual(status, 200)
            self.assertEqual(result["details"]["paid"], expected_paid)
            self.assertEqual(result["player"]["grade"], expected_grade)
        self.assertEqual(result["player"]["bank"], player["bank"] + 697)
        status, result = self.action(token, "sleep")
        self.assertEqual(status, 200)
        self.assertEqual(result["player"]["cash"], player["cash"] - 15)
        self.assertEqual(result["player"]["energy"], 100)
        status, result = self.action(token, "buy_home")
        self.assertEqual(status, 200)
        cash_after_home = result["player"]["cash"]
        status, result = self.action(token, "sleep")
        self.assertEqual(status, 200)
        self.assertEqual(result["player"]["cash"], cash_after_home)
        status, audit = self.request("GET", "/api/audit", token=token)
        self.assertEqual(status, 200)
        self.assertIn("sleep", [event["action"] for event in audit["events"]])

    def test_survival_tick_persists_and_http_methods_return_json(self):
        token, player = self.create_player()
        with server.connect() as db:
            db.execute("UPDATE players SET hunger=80,thirst=80,energy=80,health=90,last_tick=? WHERE id=?",
                       (int(time.time()) - 120, player["id"]))
            db.commit()
        status, state = self.request("GET", "/api/state", token=token)
        self.assertEqual(status, 200)
        self.assertLess(state["player"]["hunger"], 80)
        self.assertLess(state["player"]["thirst"], 80)
        self.assertLess(state["player"]["energy"], 80)
        for method in ("PUT", "PATCH", "DELETE"):
            status, result = self.request(method, "/api/state", {"action": "eat"})
            self.assertEqual(status, 405)
            self.assertIn("Méthode", result["error"])


if __name__ == "__main__":
    unittest.main()
