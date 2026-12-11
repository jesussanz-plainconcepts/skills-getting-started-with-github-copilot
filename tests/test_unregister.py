import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from src.app import activities, app


class UnregisterTests(unittest.TestCase):
    def setUp(self):
        self.activities_patch = patch.dict(
            activities,
            {"Chess Club": {"participants": ["first+club@example.com", "other@example.com"]}},
            clear=True,
        )
        self.activities_patch.start()
        self.addCleanup(self.activities_patch.stop)
        self.client = TestClient(app)

    def test_unregister_removes_only_selected_participant(self):
        response = self.client.delete(
            "/activities/Chess%20Club/signup",
            params={"email": "first+club@example.com"},
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(activities["Chess Club"]["participants"], ["other@example.com"])
        self.assertEqual(
            self.client.get("/activities").json()["Chess Club"]["participants"],
            ["other@example.com"],
        )

    def test_unregister_missing_participant_or_activity(self):
        response = self.client.delete(
            "/activities/Chess%20Club/signup", params={"email": "missing@example.com"}
        )
        self.assertEqual(response.status_code, 404)
        self.assertEqual(response.json()["detail"], "Student is not signed up")
        self.assertEqual(len(activities["Chess Club"]["participants"]), 2)

        response = self.client.delete(
            "/activities/Missing/signup", params={"email": "first+club@example.com"}
        )
        self.assertEqual(response.status_code, 404)
        self.assertEqual(response.json()["detail"], "Activity not found")


if __name__ == "__main__":
    unittest.main()
