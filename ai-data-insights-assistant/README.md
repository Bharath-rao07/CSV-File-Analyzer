AI Data Insights Assistant
Upload any CSV file, see it visualized in automatic charts, get key statistics,
and read a plain-language AI explanation of the dataset.

Architecture
text
React (Vite) frontend            FastAPI backend                    OpenRouter AI
+-------------------------+      +----------------------+      +------------------+
| UploadCSV  -> Dashboard | ---> | /api/upload          | ---> | (never called     |
| Recharts charts, table, |      |   csv_processor.py   |      |  with the raw    |
| AI panel                | <--- |   Pandas statistics  | <--- |  CSV - only a    |
|                         |      | /api/ai-summary      |      |  compact profile)|
+-------------------------+      |   ai_service.py      |      +------------------+
                                 +----------------------+
Frontend (React + Vite + Recharts + PapaParse): upload, dashboard, charts, table.
PapaParse only builds a small local preview; the real analysis happens in Python.
Backend (FastAPI + Pandas): parses the CSV, detects column types, computes
statistics and chart-ready data.
AI (OpenRouter): receives the statistical profile (stats, dtypes, a few
sample rows) - not the raw file - and returns a summary plus key findings.
Project structure
text
ai-data-insights-assistant/
  frontend/                 React app
    src/
      components/           UploadCSV, Dashboard, ChartDisplay, AISummary, DataTable
      services/api.js      all backend calls + documented API contract
      styles/               global.css, dashboard.css
  backend/                  FastAPI app
    main.py                server + endpoints
    csv_processor.py       Pandas analysis (stats, dtypes, charts)
    ai_service.py          OpenRouter integration
    requirements.txt
    .env.example            copy to .env and add your key
Setup
1. Backend (Python 3.10+)
bash
cd backend
python -m venv venv
# Windows:  venv\Scripts\activate     macOS/Linux:  source venv/bin/activate
pip install -r requirements.txt

copy .env.example .env        # macOS/Linux:  cp .env.example .env
# -> edit .env and put your real OPENROUTER_API_KEY in it

uvicorn main:app --reload --port 8000
API docs (auto-generated): http://localhost:8000/docs

2. Frontend (Node 18+)
bash
cd frontend
npm install
npm run dev          # opens http://localhost:5173
The Vite dev server proxies every /api/* request to the backend on port
8000, so no CORS setup is needed during development.

3. Use it
Open http://localhost:5173, drop a CSV file, click Generate Insights.

API contract
Endpoint
Input
Output
POST /api/upload	multipart form, field file	analysis_id, dataset stats, columns[] profiles, charts[] (chart-ready data for Recharts), sample_rows[]
POST /api/ai-summary	{"analysis_id": "..."}	{"summary": "text", "key_findings": ["...", ...]}
GET /api/health	-	{"status": "ok"}

Security notes
The OpenRouter API key lives only in backend/.env (git-ignored). It is
never sent to the browser.
The raw CSV is never sent to the AI. Pandas first reduces it to a compact
statistical profile (overall stats, per-column stats, 3 sample rows); that is
all the model sees.
Uploads are capped at 25 MB in both the frontend and the backend.
Good to know
Analyses are cached in memory: restarting the backend clears them, and an
old analysis_id then returns 404 ("Upload the CSV again"). No database
needed for the MVP.
uvicorn main:app must run from inside the backend/ folder.
Free OpenRouter models can be rate-limited; a 429 message from the app means
just that - wait a moment and click "Try again".
Roadmap ideas
Download the analysis report as PDF/HTML
Multi-file comparison
User accounts and saved analyses (database)