"""Self-Learning Engine (Python): learns continuously from donor queries, feedback, admin replies & DB."""

from __future__ import annotations

import math
from collections import Counter, defaultdict
from datetime import datetime, timezone
from typing import Any, Dict, List, Sequence, Tuple

from python_chatbot.harness import LearningQualityGate, PreFlightGuard
from python_chatbot.rag import get_conversational_reply
from python_chatbot.nlp import (
    LOCAL_EMBEDDING_MODEL,
    cosine_similarity,
    detect_language,
    generate_local_vector,
    sha256_hex,
    tokenize,
)

MAX_LEARNED_QAS = 80
MAX_LEARNED_ALIASES = 150
MAX_UNANSWERED_CLUSTERS = 25

ALIAS_NOISE_WORDS = frozenset({
    "rumah", "manusia", "damai", "rmd", "yayasan", "resmi", "pakai", "kalo",
    "kalau", "perlu", "dahulu", "dulu", "terlebih", "saat", "tentang", "punya",
    "pengen", "butuh", "kasih", "dapat", "lewat", "melalui", "sesuai",
})


def _extract_donor_qa_pairs(messages: Sequence[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Pair USER questions with either ADMIN replies or positively-rated AI answers."""
    by_conv: Dict[str, List[Dict[str, Any]]] = defaultdict(list)
    for m in messages:
        cid = str(m.get("conversationId") or "")
        if cid:
            by_conv[cid].append(m)

    candidates: List[Dict[str, Any]] = []
    for cid, msgs in by_conv.items():
        msgs_sorted = sorted(msgs, key=lambda x: str(x.get("createdAt") or ""))
        for i, msg in enumerate(msgs_sorted):
            sender = msg.get("senderType")
            content = str(msg.get("content") or "").strip()
            rating = msg.get("feedbackRating")

            # Find preceding USER message
            prev_user: Dict[str, Any] | None = None
            for j in range(i - 1, -1, -1):
                if msgs_sorted[j].get("senderType") == "USER":
                    prev_user = msgs_sorted[j]
                    break
            if not prev_user:
                continue

            question = str(prev_user.get("content") or "").strip()
            if sender == "ADMIN" and len(content) >= 20:
                candidates.append({
                    "conversationId": cid,
                    "question": question,
                    "answer": content,
                    "origin": "ADMIN_REPLY",
                    "confidenceBoost": 0.20,
                    "language": detect_language(question),
                })
            elif sender == "AI" and rating == "POSITIVE" and not msg.get("isUnanswered"):
                candidates.append({
                    "conversationId": cid,
                    "question": question,
                    "answer": content,
                    "origin": "DONOR_POSITIVE_FEEDBACK",
                    "confidenceBoost": 0.12,
                    "language": detect_language(question),
                })
    return candidates


def _compute_source_feedback_weights(messages: Sequence[Dict[str, Any]]) -> Dict[str, float]:
    """Empirical Bayes affinity per sourceId based on donor feedback."""
    stats: Dict[str, List[int]] = defaultdict(lambda: [0, 0])  # [pos, neg]
    for m in messages:
        if m.get("senderType") != "AI":
            continue
        rating = m.get("feedbackRating")
        if rating not in ("POSITIVE", "NEGATIVE"):
            continue
        citations = m.get("citations") or []
        for idx, c in enumerate(citations[:3]):
            sid = str(c.get("sourceId") or "")
            if not sid:
                continue
            weight_slot = 0 if rating == "POSITIVE" else 1
            # Primary citation carries full signal; secondary carries partial
            stats[sid][weight_slot] += 2 if idx == 0 else 1

    weights: Dict[str, float] = {}
    for sid, (pos, neg) in stats.items():
        # Laplace smoothing with neutral prior (pos+2)/(pos+neg+4) centered around 0.5
        posterior = (pos + 2.0) / (pos + neg + 4.0)
        delta = round((posterior - 0.5) * 0.40, 4)  # bounded in [-0.20, +0.20]
        if abs(delta) >= 0.01:
            weights[sid] = delta
    return weights


def _learn_donor_aliases(
    messages: Sequence[Dict[str, Any]],
    existing_aliases: Dict[str, List[str]],
) -> Dict[str, List[str]]:
    """
    Discover recurring donor vocabulary linked to verified answers / high-confidence citations
    so colloquial donor terms improve retrieval automatically over time.
    """
    cooccur: Dict[str, Counter[str]] = defaultdict(Counter)

    by_conv: Dict[str, List[Dict[str, Any]]] = defaultdict(list)
    for m in messages:
        cid = str(m.get("conversationId") or "")
        if cid:
            by_conv[cid].append(m)

    for msgs in by_conv.values():
        msgs_sorted = sorted(msgs, key=lambda x: str(x.get("createdAt") or ""))
        for i, msg in enumerate(msgs_sorted):
            if msg.get("senderType") != "USER":
                continue
            q = str(msg.get("content") or "")
            if not PreFlightGuard.check_prompt_injection(q).passed:
                continue
            if LearningQualityGate.contains_donor_pii(q):
                continue
            q_toks = tokenize(q)
            if not q_toks or len(q_toks) > 16:
                continue

            # Look ahead for AI positive response or Admin reply
            next_reply = msgs_sorted[i + 1] if i + 1 < len(msgs_sorted) else None
            if not next_reply:
                continue

            ans_tokens: List[str] = []
            if next_reply.get("senderType") == "ADMIN":
                ans_tokens = tokenize(str(next_reply.get("content") or ""))
            elif (
                next_reply.get("senderType") == "AI"
                and (
                    next_reply.get("feedbackRating") == "POSITIVE"
                    or (float(next_reply.get("confidenceScore") or 0) >= 0.55 and not next_reply.get("isUnanswered"))
                )
            ):
                cite_titles = " ".join(
                    str(c.get("sourceTitle") or "") for c in (next_reply.get("citations") or [])[:2]
                )
                ans_tokens = tokenize(cite_titles)

            if not ans_tokens:
                continue
            top_targets = [
                w for w, _ in Counter(ans_tokens).most_common(6)
                if len(w) >= 3 and w not in ALIAS_NOISE_WORDS
            ][:4]
            for qt in set(q_toks):
                if len(qt) < 3 or qt in top_targets or qt in ALIAS_NOISE_WORDS:
                    continue
                for tt in top_targets:
                    cooccur[qt][tt] += 1

    merged: Dict[str, Counter[str]] = defaultdict(Counter)
    for k, vals in (existing_aliases or {}).items():
        for v in vals:
            merged[k][v] += 1

    for qt, cnts in cooccur.items():
        for tt, freq in cnts.items():
            # Require repeated or strong signal before adding alias
            if freq >= 1:
                merged[qt][tt] += freq

    final_aliases: Dict[str, List[str]] = {}
    ranked_keys = sorted(merged.keys(), key=lambda k: sum(merged[k].values()), reverse=True)
    for k in ranked_keys[:MAX_LEARNED_ALIASES]:
        top = [w for w, _ in merged[k].most_common(5)]
        if top:
            final_aliases[k] = top
    return final_aliases


def _cluster_unanswered_questions(messages: Sequence[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Cluster recurring unanswered donor questions to highlight real knowledge gaps."""
    by_conv: Dict[str, List[Dict[str, Any]]] = defaultdict(list)
    for m in messages:
        cid = str(m.get("conversationId") or "")
        if cid:
            by_conv[cid].append(m)

    unanswered_queries: List[str] = []
    for msgs in by_conv.values():
        msgs_sorted = sorted(msgs, key=lambda x: str(x.get("createdAt") or ""))
        for i, msg in enumerate(msgs_sorted):
            if msg.get("senderType") == "AI" and (
                msg.get("isUnanswered") or msg.get("feedbackRating") == "NEGATIVE"
            ):
                # Skip if an Admin already answered later in the same conversation
                has_later_admin = any(
                    later.get("senderType") == "ADMIN" for later in msgs_sorted[i + 1:]
                )
                if has_later_admin:
                    continue
                for j in range(i - 1, -1, -1):
                    if msgs_sorted[j].get("senderType") == "USER":
                        q = PreFlightGuard.sanitize_input(str(msgs_sorted[j].get("content") or ""))
                        if (
                            len(q) >= 6
                            and get_conversational_reply(q, detect_language(q)) is None
                            and PreFlightGuard.check_prompt_injection(q).passed
                            and not LearningQualityGate.contains_donor_pii(q)
                        ):
                            unanswered_queries.append(q)
                        break

    clusters: List[Dict[str, Any]] = []
    cluster_vecs: List[List[float]] = []
    for q in unanswered_queries:
        qv = generate_local_vector(q)
        matched_idx = -1
        for idx, cv in enumerate(cluster_vecs):
            if cosine_similarity(qv, cv) >= 0.72:
                matched_idx = idx
                break
        if matched_idx >= 0:
            clusters[matched_idx]["count"] += 1
            if q not in clusters[matched_idx]["examples"] and len(clusters[matched_idx]["examples"]) < 3:
                clusters[matched_idx]["examples"].append(q)
        else:
            clusters.append({
                "representativeQuery": q,
                "count": 1,
                "examples": [q],
                "language": detect_language(q),
            })
            cluster_vecs.append(qv)

    clusters.sort(key=lambda c: c["count"], reverse=True)
    return clusters[:MAX_UNANSWERED_CLUSTERS]


def run_learning_cycle(payload: Dict[str, Any]) -> Dict[str, Any]:
    """
    Execute a full Python self-learning cycle over:
    - Donor questions, positive/negative feedback, and admin replies
    - Existing active knowledge chunks (for deduplication)
    - Prior learning state (for incremental alias preservation)
    """
    messages: List[Dict[str, Any]] = payload.get("messages") or []
    existing_chunks: List[Dict[str, Any]] = payload.get("existingChunks") or []
    prev_state: Dict[str, Any] = payload.get("previousState") or {}

    existing_vectors: List[List[float]] = []
    for ch in existing_chunks:
        emb = ch.get("embedding")
        if isinstance(emb, list) and len(emb) > 0:
            existing_vectors.append([float(x) for x in emb])
        elif ch.get("content"):
            existing_vectors.append(generate_local_vector(str(ch["content"])))

    qa_candidates = _extract_donor_qa_pairs(messages)
    learned_qas: List[Dict[str, Any]] = []
    rejected_candidates: Dict[str, int] = Counter()

    for cand in qa_candidates:
        if len(learned_qas) >= MAX_LEARNED_QAS:
            break
        ok, reason = LearningQualityGate.validate_qa_candidate(
            cand["question"], cand["answer"], existing_vectors
        )
        if not ok:
            rejected_candidates[reason] += 1
            continue

        raw_content = (
            f"Pertanyaan Donatur Terverifikasi ({cand['origin']}):\n"
            f"Pertanyaan: {cand['question']}\n\n"
            f"Jawaban Resmi:\n{cand['answer']}"
        )
        title_snippet = cand["question"][:90].strip()
        title = f"Pembelajaran Mandiri: {title_snippet}"
        content_hash = sha256_hex(f"learned-v1::{cand['question']}::{cand['answer']}")
        chunk_text_str = f"{title}\n\n{raw_content}"
        emb = generate_local_vector(chunk_text_str)
        existing_vectors.append(emb)

        learned_qas.append({
            "title": title,
            "sourceType": "FAQ",
            "sourceUrl": "/#learned-qa",
            "rawContent": raw_content,
            "contentHash": content_hash,
            "origin": cand["origin"],
            "language": cand["language"],
            "chunkContent": chunk_text_str,
            "embedding": emb,
            "embeddingModel": LOCAL_EMBEDDING_MODEL,
            "tokenCount": max(1, math.ceil(len(chunk_text_str) / 4)),
        })

    source_weights = _compute_source_feedback_weights(messages)
    learned_aliases = _learn_donor_aliases(
        messages, prev_state.get("learnedAliases") or {}
    )
    unanswered_clusters = _cluster_unanswered_questions(messages)

    return {
        "learnedAt": datetime.now(timezone.utc).isoformat(),
        "engine": "python-self-learner-v1",
        "learnedQAs": learned_qas,
        "rejectedStats": dict(rejected_candidates),
        "learningState": {
            "learnedAliases": learned_aliases,
            "sourceWeights": source_weights,
            "unansweredClusters": unanswered_clusters,
            "stats": {
                "scannedMessages": len(messages),
                "qaCandidates": len(qa_candidates),
                "newLearnedQAs": len(learned_qas),
                "aliasCount": len(learned_aliases),
                "weightedSources": len(source_weights),
                "openGapClusters": len(unanswered_clusters),
            },
        },
    }
