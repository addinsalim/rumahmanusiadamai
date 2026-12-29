"""Vercel Python Serverless Function for Yayasan Rumah Manusia Damai Self-Learning Chatbot."""

from __future__ import annotations

import hashlib
import hmac
import json
import os
import sys
import time
from http.server import BaseHTTPRequestHandler

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from python_chatbot.engine import handle_request  # noqa: E402

MAX_BODY_BYTES = 3 * 1024 * 1024  # 3 MB max


def _verify_internal_signature(headers: object, raw_body: bytes) -> bool:
    secret = os.environ.get("AUTH_SECRET") or "rmd-local-dev-session-secret"
    ts_str = str(headers.get("x-py-timestamp") or "")
    sig = str(headers.get("x-py-signature") or "")
    if not ts_str or not sig:
        return False
    try:
        ts = int(ts_str)
    except ValueError:
        return False
    if abs(int(time.time()) - ts) > 300:
        return False

    msg = f"{ts_str}.".encode("utf-8") + raw_body
    expected = hmac.new(secret.encode("utf-8"), msg, hashlib.sha256).hexdigest()
    return hmac.compare_digest(sig, expected)


class handler(BaseHTTPRequestHandler):
    def _send_json(self, status: int, payload: dict) -> None:
        encoded = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(encoded)

    def do_GET(self) -> None:
        health = handle_request({"action": "health"})
        health["runtime"] = "vercel-python"
        self._send_json(200, health)

    def do_POST(self) -> None:
        try:
            length = int(self.headers.get("Content-Length") or "0")
        except ValueError:
            self._send_json(400, {"error": "Invalid Content-Length"})
            return

        if length <= 0 or length > MAX_BODY_BYTES:
            self._send_json(413, {"error": "Payload too large or empty"})
            return

        raw_body = self.rfile.read(length)
        if not _verify_internal_signature(self.headers, raw_body):
            self._send_json(401, {"error": "Unauthorized internal call"})
            return

        try:
            payload = json.loads(raw_body.decode("utf-8"))
            if "runtimeMode" not in payload:
                payload["runtimeMode"] = "python-serverless"
            result = handle_request(payload)
            self._send_json(200, result)
        except Exception as exc:
            self._send_json(500, {"error": f"Python engine error: {type(exc).__name__}"})

    def log_message(self, format: str, *args: object) -> None:  # noqa: A002
        return
