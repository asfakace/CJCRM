"""Inbound AI voice agent 'test your agent' chat service.

Uses an OpenAI-compatible HTTP endpoint when OPENAI_API_KEY (or LLM_API_KEY) is
configured, and falls back to a deterministic knowledge-base responder derived
from the saved VoiceAgentSettings prompt so local/offline setups always work.
"""

import asyncio
import json
import logging
import os
import re
import uuid
from typing import AsyncIterator

import httpx

from lib.db import db
from models.common import utcnow
from models.support import VoiceAgentSettings

logger = logging.getLogger(__name__)


def build_system_prompt(cfg: VoiceAgentSettings) -> str:
    return (
        f"You are {cfg.agent_name}, the inbound AI voice support agent for AdGrowGen customers. "
        "You are answering a phone call, so reply in short, warm, spoken-style sentences (max 3 sentences), "
        "no markdown, no lists. Use Indian English and INR (₹) for prices. If you cannot resolve an issue, "
        "offer to raise a support ticket and transfer to a human agent.\n"
        f"Opening greeting you used: {cfg.greeting}\n\nKNOWLEDGE BASE:\n{cfg.prompt}"
    )


def _kb_reply(cfg: VoiceAgentSettings, message: str) -> str:
    """Generate a concise spoken-style reply from the saved knowledge base."""
    text = message.lower().strip()
    kb = cfg.prompt or ""
    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+|\n+", kb) if s.strip()]

    if any(w in text for w in ("hello", "hi", "hey", "namaste", "good morning", "good evening")):
        return cfg.greeting or f"Namaste! I am {cfg.agent_name} from AdGrowGen support. How can I help you today?"

    if any(w in text for w in ("price", "plan", "cost", "pricing", "starter", "growth", "scale", "rupee", "₹")):
        plan_lines = [s for s in sentences if any(k in s.lower() for k in ("plan", "starter", "growth", "scale", "₹"))]
        if plan_lines:
            return f"{plan_lines[0]} Would you like me to connect you with our sales advisor to pick the right plan?"

    if any(w in text for w in ("meta", "facebook", "instagram", "sync", "whatsapp", "template", "ad")):
        fix_lines = [s for s in sentences if any(k in s.lower() for k in ("meta", "whatsapp", "sync", "template"))]
        if fix_lines:
            return f"{' '.join(fix_lines[:2])} Should I log a quick support ticket if the issue continues?"

    if any(w in text for w in ("refund", "invoice", "gst", "billing", "payment")):
        bill_lines = [s for s in sentences if any(k in s.lower() for k in ("refund", "gst", "invoice"))]
        if bill_lines:
            return f"{' '.join(bill_lines[:2])} Please share your registered email if you want me to raise a billing ticket."

    if any(w in text for w in ("hour", "time", "timing", "contact", "email", "human", "agent", "ticket", "transfer")):
        support_lines = [s for s in sentences if any(k in s.lower() for k in ("hour", "support@", "urgent", "mon"))]
        base = " ".join(support_lines[:2]) if support_lines else "Our support team is available Monday to Saturday, 9 AM to 8 PM IST."
        return f"{base} I can raise a priority ticket and transfer you to a human agent right away."

    # Generic keyword overlap against KB sentences
    tokens = {w for w in re.findall(r"[a-z0-9]+", text) if len(w) > 3}
    if tokens and sentences:
        scored = sorted(
            ((sum(1 for t in tokens if t in s.lower()), s) for s in sentences),
            key=lambda item: item[0],
            reverse=True,
        )
        if scored[0][0] > 0:
            return f"{scored[0][1]} Let me know if you'd like me to raise a support ticket or connect you to a specialist."

    return (
        f"I'm {cfg.agent_name} from AdGrowGen support. I can help with our ₹4,999 to ₹29,999 plans, "
        "Meta or WhatsApp syncing, and GST billing, or I can raise a support ticket and transfer you to a human agent."
    )


async def _stream_openai_compatible(
    api_key: str,
    system: str,
    history: list[dict],
    message: str,
) -> AsyncIterator[str]:
    base_url = os.environ.get("OPENAI_BASE_URL", "https://api.openai.com/v1").rstrip("/")
    model = os.environ.get("LLM_MODEL", "gpt-4o-mini")
    messages = [{"role": "system", "content": system}, *history, {"role": "user", "content": message}]

    async with httpx.AsyncClient(timeout=30.0) as http:
        async with http.stream(
            "POST",
            f"{base_url}/chat/completions",
            headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
            json={"model": model, "messages": messages, "stream": True, "temperature": 0.4},
        ) as resp:
            resp.raise_for_status()
            async for line in resp.aiter_lines():
                if not line.startswith("data: "):
                    continue
                payload = line[6:].strip()
                if payload == "[DONE]":
                    break
                chunk = json.loads(payload)
                delta = chunk.get("choices", [{}])[0].get("delta", {}).get("content")
                if delta:
                    yield delta


async def stream_reply(cfg: VoiceAgentSettings, session_id: str | None, message: str) -> AsyncIterator[str]:
    session_id = session_id or str(uuid.uuid4())
    history = await db.agent_chats.find({"session_id": session_id}, {"_id": 0, "role": 1, "content": 1}) \
        .sort("created_at", 1).to_list(40)
    await db.agent_chats.insert_one(
        {"session_id": session_id, "role": "user", "content": message, "created_at": utcnow()}
    )
    system = build_system_prompt(cfg)
    api_key = os.environ.get("OPENAI_API_KEY") or os.environ.get("LLM_API_KEY", "")

    reply: list[str] = []
    try:
        if api_key.strip():
            async for delta in _stream_openai_compatible(api_key.strip(), system, history, message):
                reply.append(delta)
                yield f"data: {json.dumps({'delta': delta})}\n\n"
        else:
            full_text = _kb_reply(cfg, message)
            words = full_text.split(" ")
            for idx, word in enumerate(words):
                delta = word if idx == 0 else f" {word}"
                reply.append(delta)
                yield f"data: {json.dumps({'delta': delta})}\n\n"
                await asyncio.sleep(0.015)

        await db.agent_chats.insert_one(
            {"session_id": session_id, "role": "assistant", "content": "".join(reply), "created_at": utcnow()}
        )
        await db.settings.update_one({"key": "voice_agent"}, {"$inc": {"calls_handled": 1}})
        yield f"data: {json.dumps({'done': True, 'session_id': session_id})}\n\n"
    except Exception as exc:
        logger.error("voice agent chat failed: %s", exc)
        yield f"data: {json.dumps({'error': 'The AI agent could not respond right now. Please try again.'})}\n\n"
