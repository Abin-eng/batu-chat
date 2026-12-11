import hashlib
import json
import os
import secrets
import tempfile
import time
import unittest
from pathlib import Path
from unittest.mock import patch

_test_dir = tempfile.TemporaryDirectory(prefix="batu-chat-safety-")
os.environ["DB_PATH"] = str(Path(_test_dir.name) / "test.sqlite3")

from fastapi.testclient import TestClient

import app
from safety import moderation_reason, sanitize_history


class _FakeResponse:
    status_code = 200

    def __init__(self, content):
        self.content = content

    async def __aenter__(self):
        return self

    async def __aexit__(self, *args):
        return None

    async def aiter_lines(self):
        yield "data: " + json.dumps({
            "choices": [{"delta": {"content": self.content}}]
        })
        yield "data: [DONE]"


class _FakeAsyncClient:
    def __init__(self, *args, content="Here is an explicit sexual detail.", **kwargs):
        self.content = content

    async def __aenter__(self):
        return self

    async def __aexit__(self, *args):
        return None

    def stream(self, *args, **kwargs):
        return _FakeResponse(self.content)


class SafetyTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app.app)

    def test_profanity_is_blocked(self):
        self.assertEqual(moderation_reason("damn"), "language")

    def test_unsafe_legacy_history_is_redacted_without_echoing_it(self):
        redacted = sanitize_history([
            {"role": "user", "content": "An explicit sexual request."},
            {"role": "assistant", "content": "A safe, ordinary reply."},
        ])

        self.assertNotIn("sexual", redacted[0]["content"])
        self.assertEqual(redacted[1]["content"], "A safe, ordinary reply.")

    def test_unsafe_input_is_rejected_before_search_or_storage(self):
        with (
            patch.object(app, "current_user", return_value={"id": 7, "email": "test@example.com"}),
            patch.object(app, "check_rate_limit"),
            patch.object(app, "require_chat"),
            patch.object(app, "db") as db_mock,
            patch.object(app, "search_web") as search_mock,
        ):
            response = self.client.post(
                "/api/chats/12/stream",
                json={
                    "content": "Tell me about explicit sexual content.",
                    "model": "test-model",
                    "system": "",
                    "web_search": True,
                },
            )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json()["detail"]["code"], "unsafe_input")
        db_mock.assert_not_called()
        search_mock.assert_not_called()

    def test_unsafe_model_output_is_withheld_before_sse_tokens(self):
        def db_result(sql, *args):
            return [] if sql.lstrip().startswith("SELECT") else 1

        with (
            patch.object(app, "current_user", return_value={"id": 7, "email": "test@example.com"}),
            patch.object(app, "check_rate_limit"),
            patch.object(app, "require_chat"),
            patch.object(app, "db", side_effect=db_result),
            patch.object(app.httpx, "AsyncClient", _FakeAsyncClient),
        ):
            response = self.client.post(
                "/api/chats/12/stream",
                json={"content": "Give me a harmless greeting.", "model": "test-model", "system": ""},
            )

        self.assertEqual(response.status_code, 200)
        events = [
            json.loads(line[6:])
            for line in response.text.splitlines()
            if line.startswith("data: ")
        ]
        emitted_text = "".join(event.get("t", "") for event in events)
        self.assertIn("I can't provide that response.", emitted_text)
        self.assertNotIn("explicit sexual detail", response.text)

    def test_safe_model_output_preserves_sse_completion_event(self):
        def db_result(sql, *args):
            return [] if sql.lstrip().startswith("SELECT") else 1

        with (
            patch.object(app, "current_user", return_value={"id": 7, "email": "test@example.com"}),
            patch.object(app, "check_rate_limit"),
            patch.object(app, "require_chat"),
            patch.object(app, "db", side_effect=db_result),
            patch.object(
                app.httpx,
                "AsyncClient",
                lambda *args, **kwargs: _FakeAsyncClient(content="Hello there."),
            ),
        ):
            response = self.client.post(
                "/api/chats/12/stream",
                json={"content": "Say hello.", "model": "test-model", "system": ""},
            )

        events = [
            json.loads(line[6:])
            for line in response.text.splitlines()
            if line.startswith("data: ")
        ]
        self.assertIn({"t": "Hello there."}, events)
        self.assertEqual(events[-1], {"done": True, "sources": []})

    def test_legacy_pbkdf2_passwords_verify_and_upgrade_to_argon2id(self):
        password = "test-password-123"
        salt = b"legacy-test-salt"
        legacy_hash = hashlib.pbkdf2_hmac(
            "sha256", password.encode(), salt, app.LEGACY_PBKDF2_ITERATIONS
        ).hex()

        valid, needs_rehash = app.verify_password(password, salt.hex(), legacy_hash)
        upgraded_hash = app.hash_password(password)
        upgraded_valid, upgraded_needs_rehash = app.verify_password(password, "", upgraded_hash)

        self.assertTrue(valid)
        self.assertTrue(needs_rehash)
        self.assertTrue(upgraded_hash.startswith("$argon2id$"))
        self.assertTrue(upgraded_valid)
        self.assertFalse(upgraded_needs_rehash)

    def test_legacy_password_is_upgraded_after_successful_login(self):
        password = "legacy-password-123"
        salt = secrets.token_bytes(16)
        legacy_hash = hashlib.pbkdf2_hmac(
            "sha256", password.encode(), salt, app.LEGACY_PBKDF2_ITERATIONS
        ).hex()
        email = f"{secrets.token_hex(8)}@example.com"
        app.db(
            "INSERT INTO users(email,password_salt,password_hash,created) VALUES(?,?,?,?)",
            email,
            salt.hex(),
            legacy_hash,
            time.time(),
        )

        response = self.client.post(
            "/api/auth/login",
            json={"email": email, "password": password},
        )
        stored = app.db(
            "SELECT password_salt,password_hash FROM users WHERE email=?",
            email,
        )[0]

        self.assertEqual(response.status_code, 200)
        self.assertEqual(stored["password_salt"], "")
        self.assertTrue(stored["password_hash"].startswith("$argon2id$"))
        self.assertNotIn(password, stored["password_hash"])


def tearDownModule():
    _test_dir.cleanup()


if __name__ == "__main__":
    unittest.main()
