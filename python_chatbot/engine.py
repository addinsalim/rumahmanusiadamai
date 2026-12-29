"""Unified request dispatcher and CLI entrypoint for the Python chatbot engine."""

from __future__ import annotations

import json
from typing import Any, Dict, List

from python_chatbot.learner import run_learning_cycle
from python_chatbot.nlp import (
    LOCAL_EMBEDDING_MODEL,
    chunk_text,
    generate_local_vector,
    sha256_hex,
)
from python_chatbot.rag import answer_question


def handle_request(payload: Dict[str, Any]) -> Dict[str, Any]:
    action = str(payload.get("action") or "chat")

    if action == "health":
        return {
            "ok": True,
            "engine": "python-self-learning-rag",
            "embeddingModel": LOCAL_EMBEDDING_MODEL,
            "actions": ["chat", "learn", "embed", "chunk", "health"],
        }

    if action == "chat":
        return answer_question(payload)

    if action == "learn":
        return run_learning_cycle(payload)

    if action == "embed":
        texts: List[str] = payload.get("texts") or []
        return {
            "model": LOCAL_EMBEDDING_MODEL,
            "embeddings": [generate_local_vector(str(t)) for t in texts],
        }

    if action == "chunk":
        text = str(payload.get("text") or "")
        max_chars = int(payload.get("maxChars") or 1400)
        overlap = int(payload.get("overlapChars") or 120)
        chunks = chunk_text(text, max_chars=max_chars, overlap_chars=overlap)
        return {
            "model": LOCAL_EMBEDDING_MODEL,
            "chunks": [
                {**c, "embedding": generate_local_vector(str(c["content"])), "embeddingModel": LOCAL_EMBEDDING_MODEL}
                for c in chunks
            ],
            "contentHash": sha256_hex(text),
        }

    raise ValueError(f"Unsupported action: {action}")
