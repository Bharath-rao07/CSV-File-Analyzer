"""
ai_service.py
-------------
Talks to OpenRouter (https://openrouter.ai) - a unified API that routes to
many AI models, including free ones.

Security rules implemented here:
  1. The API key is read from the backend .env only (never shipped to the
     browser, never logged).
  2. We do NOT send the raw CSV to the AI. Pandas already compressed the
     file into a small statistical profile (stats, dtypes, a few sample
     rows); that profile is all the model ever sees.

Configuration (backend/.env):
  OPENROUTER_API_KEY   required
  AI_MODEL             default: nvidia/nemotron-3-ultra-550b-a55b:free
  OPENROUTER_BASE_URL  optional, default https://openrouter.ai/api/v1
                      (used for tests / alternative providers)
"""

import json
import os
import re

import httpx
from dotenv import load_dotenv

load_dotenv()  # also loaded in main.py; safe to call twice

DEFAULT_MODEL = "nvidia/nemotron-3-ultra-550b-a55b:free"
REQUEST_TIMEOUT_SECONDS = 90.0
MAX_PROFILE_COLUMNS = 25   # cap columns sent to the AI
MAX_FINDINGS = 6

APP_TITLE = "AI Data Insights Assistant"


class AIServiceError(RuntimeError):
    """Raised when the AI call fails (missing key, network, bad response)."""


def _api_key():
    return os.getenv("OPENROUTER_API_KEY", "").strip()


def _model():
    return os.getenv("AI_MODEL", DEFAULT_MODEL).strip()


def _base_url():
    return os.getenv("OPENROUTER_BASE_URL", "https://openrouter.ai/api/v1").rstrip("/")


SYSTEM_PROMPT = (
    "You are a senior data analyst who explains datasets to non-technical "
    "people in clear, simple language.\n"
    "You receive a compact JSON profile of one CSV dataset: overall stats, "
    "column dtypes, per-column statistics and top values, and a few sample "
    "rows.\n"
    "Respond ONLY with a single minified JSON object, no markdown fences, "
    "no text before or after it, exactly this shape:\n"
    '{"summary": "2 to 4 short paragraphs in plain language: what the '
    "dataset is about, its size and shape, data quality (missing values, "
    'duplicates), and the most interesting patterns", "key_findings": '
    '["3 to 6 single-sentence findings, each referencing concrete numbers '
    'from the profile"]}\n'
    "Rules: only use the numbers present in the profile - never invent "
    "values; mention skew, dominant categories, outliers, ranges or trends "
    "only when the profile supports them; write findings as complete "
    "sentences; no markdown formatting inside the JSON."
)


def build_profile(analysis: dict) -> dict:
    """Compress the stored analysis into the compact profile sent to the AI."""
    columns = []
    for column in analysis.get("columns", [])[:MAX_PROFILE_COLUMNS]:
        entry = {
            "name": column["name"],
            "dtype": column["dtype"],
            "missing": column["missing_count"],
            "unique": column["unique_count"],
        }
        if "stats" in column:
            entry["stats"] = column["stats"]
        if "top_values" in column:
            entry["top_values"] = column["top_values"]
        columns.append(entry)

    if len(analysis.get("columns", [])) > MAX_PROFILE_COLUMNS:
        extra = len(analysis["columns"]) - MAX_PROFILE_COLUMNS
        columns.append({"name": f"... {extra} more columns not shown here"})

    return {
        "dataset": analysis["dataset"],
        "columns": columns,
        "sample_rows": analysis.get("sample_rows", [])[:3],
        "generated_charts": [c["title"] for c in analysis.get("charts", [])],
    }


def _extract_json_object(text: str):
    """Pull the JSON object out of a model answer that may contain fences or chatter."""
    cleaned = re.sub(r"```(?:json)?", "", text).strip()
    try:
        start = cleaned.index("{")
        end = cleaned.rindex("}")
        return json.loads(cleaned[start : end + 1])
    except (ValueError, json.JSONDecodeError):
        return None


def _parse_ai_content(content: str) -> dict:
    """Validate/normalize the model answer into {summary, key_findings}."""
    if not content or not content.strip():
        raise AIServiceError("The AI returned an empty response. Please try again.")

    data = _extract_json_object(content)
    if isinstance(data, dict):
        summary = str(data.get("summary", "")).strip()
        raw_findings = data.get("key_findings", [])
        if summary and isinstance(raw_findings, list):
            findings = [str(f).strip() for f in raw_findings if str(f).strip()]
            return {"summary": summary, "key_findings": findings[:MAX_FINDINGS]}

    # Fallback: the model answered as plain text - still useful, so return it
    # as the summary and pick out bullet lines as findings.
    lines = [line.strip() for line in content.strip().splitlines() if line.strip()]
    bullets = [
        re.sub(r"^[-*•]\s+", "", line) for line in lines if re.match(r"^[-*•]\s+", line)
    ]
    return {"summary": content.strip()[:4000], "key_findings": bullets[:MAX_FINDINGS]}


async def generate_insights(analysis: dict) -> dict:
    """Send the dataset profile to OpenRouter and return summary + findings."""
    api_key = _api_key()
    if not api_key:
        raise AIServiceError(
            "OPENROUTER_API_KEY is missing. Create backend/.env (copy "
            "backend/.env.example) and add your OpenRouter key."
        )

    profile = build_profile(analysis)
    payload = {
        "model": _model(),
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": json.dumps(profile, ensure_ascii=False)},
        ],
        "temperature": 0.3,
        "max_tokens": 900,
    }
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
        "HTTP-Referer": "http://localhost:5173",
        "X-Title": APP_TITLE,
    }

    url = f"{_base_url()}/chat/completions"
    try:
        async with httpx.AsyncClient(timeout=REQUEST_TIMEOUT_SECONDS) as client:
            response = await client.post(url, json=payload, headers=headers)
    except httpx.HTTPError as exc:
        raise AIServiceError(f"Could not reach the AI service: {exc}") from exc

    if response.status_code != 200:
        detail = ""
        try:
            body = response.json()
            detail = body.get("error", {}).get("message", "") or body.get("detail", "")
        except Exception:
            detail = response.text[:200]
        hint = {
            401: "Check that your OPENROUTER_API_KEY is valid.",
            402: "The AI model needs credits this key does not have (or the free tier is exhausted).",
            404: "The AI_MODEL name was not found on OpenRouter. Check backend/.env.",
            429: "Rate limit reached on the AI service. Wait a moment and retry.",
        }.get(response.status_code, "")
        raise AIServiceError(
            f"AI service error {response.status_code}{': ' + detail if detail else ''}"
            f"{'. ' + hint if hint else ''}"
        )

    try:
        content = response.json()["choices"][0]["message"]["content"]
    except (KeyError, IndexError, TypeError) as exc:
        raise AIServiceError("The AI service returned an unexpected response format.") from exc

    return _parse_ai_content(content)