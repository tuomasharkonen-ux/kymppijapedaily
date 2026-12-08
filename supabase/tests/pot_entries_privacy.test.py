"""Live privacy regression test, using only a temporary player's session.

Run after creating a test session and its one fixture entry:
POT_PRIVACY_TEST_USER=<temporary-user-id> POT_PRIVACY_TEST_DATE=<fixture-date> \
  python3 supabase/tests/pot_entries_privacy.test.py
The caller must remove its fixture after the check, including on failure.
"""
import json
import os
from pathlib import Path
import unittest
from urllib.request import Request, urlopen


def access_token(value):
    if isinstance(value, dict):
        token = value.get("access_token")
        if isinstance(token, str):
            return token
        for child in value.values():
            token = access_token(child)
            if token:
                return token
    return None


class PotEntryPrivacyTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.user_id = os.environ["POT_PRIVACY_TEST_USER"]
        cls.fixture_date = os.environ["POT_PRIVACY_TEST_DATE"]
        session = json.loads((Path.home() / ".cache/lovable-auth/session.json").read_text())
        cls.token = access_token(session)
        if not cls.token:
            raise RuntimeError("A temporary signed-in test session is required")
        config = dict(
            line.split("=", 1) for line in Path(".env").read_text().splitlines()
            if "=" in line and not line.startswith("#")
        )
        cls.url = config["VITE_SUPABASE_URL"].strip('"\'')
        cls.key = config["VITE_SUPABASE_PUBLISHABLE_KEY"].strip('"\'')

    def get_json(self, path):
        request = Request(self.url + path, headers={
            "apikey": self.key, "Authorization": "Bearer " + self.token,
        })
        with urlopen(request, timeout=30) as response:
            self.assertEqual(response.status, 200)
            return json.load(response)

    def test_player_can_read_own_entry(self):
        rows = self.get_json("/rest/v1/pot_entries?select=user_id,game_date&game_date=eq." + self.fixture_date)
        self.assertEqual(rows, [{"user_id": self.user_id, "game_date": self.fixture_date}])

    def test_player_cannot_read_other_entries(self):
        rows = self.get_json("/rest/v1/pot_entries?select=user_id&user_id=neq." + self.user_id)
        self.assertEqual(rows, [])

    def test_shared_board_still_loads(self):
        board = self.get_json("/functions/v1/get-daily-board")
        self.assertIsInstance(board["pot"]["entrants"], list)
        self.assertIsInstance(board["pot"]["total"], int)
        self.assertIsInstance(board["reveals"], list)


if __name__ == "__main__":
    unittest.main()