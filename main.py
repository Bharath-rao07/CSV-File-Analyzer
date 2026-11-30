"""
main.py
-------
FastAPI server for the AI Data Insights Assistant.

Endpoints (matching what the React frontend expects in services/api.js):

  GET  /api/health     -> {"status": "ok"}
  POST /api/upload     -> multipart field "file"; returns the full analysis
                          JSON (dataset stats, column profiles, charts,
                          sample rows) and caches it under analysis_id
  POST /api/ai-summary -> {"analysis_id": "..."}; builds a compact profile,
                          calls the AI through ai_service.py and returns
                          {"summary": "...", "key_findings": [...]}

Run from the backend folder:
    uvicorn main:app --reload --port 8000

Interactive API docs: http://localhost:8000/docs
"""

import os

import uvicorn  # noqa: F401  (also lets `python main.py` work)
from dotenv import load_dotenv
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

import ai_service
import csv_processor

load_dotenv()

MAX_UPLOAD_BYTES = 25 * 1024 * 1024  # keep in sync with the frontend limit

app = FastAPI(
    title="AI Data Insights Assistant API",
    version="1.0.0",
    description=(
        "Upload a CSV, receive statistics, auto-generated charts and an "
        "AI-generated natural-language explanation."
    ),
)

# During development the Vite dev server already proxies /api/* here, so
# CORS is only needed if you serve the built frontend from another origin.
_default_origins = "http://localhost:5173,http://127.0.0.1:5173"
_origins = [o.strip() for o in os.getenv("CORS_ORIGINS", _default_origins).split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=_origins,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

# In-memory cache of uploaded analyses (analysis_id -> analysis dict).
# Cleared when the server restarts - fine for the MVP, no database needed.
ANALYSES: dict = {}


class AISummaryRequest(BaseModel):
    analysis_id: str


@app.get("/api/health")
async def health():
    return {"status": "ok"}


@app.post("/api/upload")
async def upload_csv(file: UploadFile = File(...)):
    filename = file.filename or "upload.csv"

    if not filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Only .csv files are supported in this version.")

    content = await file.read()

    if not content or not content.strip():
        raise HTTPException(status_code=400, detail="The uploaded file is empty.")
    if len(content) > MAX_UPLOAD_BYTES:
        max_mb = MAX_UPLOAD_BYTES // (1024 * 1024)
        raise HTTPException(status_code=413, detail=f"File too large. Maximum is {max_mb} MB.")

    try:
        analysis = csv_processor.analyze(content, filename)
    except csv_processor.CSVAnalysisError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    ANALYSES[analysis["analysis_id"]] = analysis
    return analysis


@app.post("/api/ai-summary")
async def ai_summary(request: AISummaryRequest):
    analysis = ANALYSES.get(request.analysis_id)
    if analysis is None:
        raise HTTPException(
            status_code=404,
            detail="Analysis not found - the server may have restarted. Upload the CSV again.",
        )

    try:
        result = await ai_service.generate_insights(analysis)
    except ai_service.AIServiceError as exc:
        raise HTTPException(status_code=502, detail=str(exc))

    return result


if __name__ == "__main__":
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)