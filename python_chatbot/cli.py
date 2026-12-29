"""Local CLI bridge (reads JSON payload from stdin, writes JSON response to stdout)."""

from __future__ import annotations

import io
import json
import sys

from python_chatbot.engine import handle_request


def main() -> int:
    sys.stdin = io.TextIOWrapper(sys.stdin.buffer, encoding="utf-8")
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")
    raw = sys.stdin.read()
    if not raw.strip():
        print(json.dumps({"error": "Empty payload"}))
        return 1

    try:
        payload = json.loads(raw)
        result = handle_request(payload)
        print(json.dumps(result, ensure_ascii=False))
        return 0
    except Exception as exc:
        print(json.dumps({"error": str(exc)}, ensure_ascii=False))
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
