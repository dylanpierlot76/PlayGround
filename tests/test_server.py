"""HTTP/SQLite integration tests for the UrbanLife vertical slice."""
import json
import os
import tempfile
import threading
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
            return error.code, json.loads(error.read())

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


if __name__ == "__main__":
    unittest.main()
