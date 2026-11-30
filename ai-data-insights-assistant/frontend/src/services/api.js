/**
 * api.js - all communication with the FastAPI backend lives here.
 *
 * Base URL resolution:
 *   - In development (npm run dev) the Vite proxy forwards /api/* to the
 *     FastAPI server on port 8000, so relative URLs simply work.
 *   - For a production build you can set VITE_API_URL (for example
 *     VITE_API_URL=https://my-server.com) and every request goes there.
 *
 * Backend contract this frontend expects:
 *
 *   POST /api/upload        multipart/form-data, field name "file"
 *     -> {
 *         "analysis_id": "string",
 *         "dataset": {
 *           "filename": "sales.csv",
 *           "size_bytes": 24576,
 *           "row_count": 1000,
 *           "column_count": 8,
 *           "missing_cells": 42,
 *           "missing_percent": 0.525,
 *           "duplicate_rows": 5
 *         },
 *         "columns": [
 *           {
 *             "name": "price",
 *             "dtype": "numeric",            // numeric | categorical | datetime | boolean | text
 *             "missing_count": 2,
 *             "missing_percent": 0.2,
 *             "unique_count": 950,
 *             "stats": { "mean": 51.2, "median": 48, "min": 1, "max": 99, "std": 12.4 },
 *             "top_values": [{ "value": "A", "count": 120 }]   // categorical columns only
 *           }
 *         ],
 *         "charts": [
 *           {
 *             "id": "price_histogram",
 *             "title": "Distribution of price",
 *             "chart_type": "bar",           // bar | pie | line | scatter
 *             "x_key": "bin",
 *             "y_key": "count",
 *             "x_label": "Price",
 *             "y_label": "Frequency",
 *             "span": "half",                // optional: "full" makes the card span the grid
 *             "data": [{ "bin": "0-10", "count": 42 }]
 *           }
 *         ],
 *         "sample_rows": [{ "price": 51.2, "category": "A" }]
 *       }
 *
 *   POST /api/ai-summary   JSON body { "analysis_id": "string" }
 *     -> { "summary": "multi-line plain text", "key_findings": ["...", "..."] }
 */

const API_BASE = import.meta.env.VITE_API_URL || '';

async function request(url, options) {
  let response;
  try {
    response = await fetch(`${API_BASE}${url}`, options);
  } catch (networkError) {
    throw new Error('Cannot reach the analysis server. Is the FastAPI backend running?');
  }

  let body = null;
  try {
    body = await response.json();
  } catch (parseError) {
    // Response was not JSON (for example a plain-text proxy error page).
  }

  if (!response.ok) {
    const detail = body && (body.detail || body.message);
    let message =
      typeof detail === 'string' && detail
        ? detail
        : detail
          ? JSON.stringify(detail)
          : `Request failed with status ${response.status}`;
    // A 5xx with no readable detail is almost always the dev proxy
    // failing to reach the FastAPI server - say so in plain words.
    if (!detail && response.status >= 500) {
      message += ' - is the FastAPI backend running on port 8000?';
    }
    throw new Error(message);
  }
  return body;
}

/** Upload a CSV file and receive the full statistical analysis (charts + stats, no AI text yet). */
export function uploadCSV(file) {
  const formData = new FormData();
  formData.append('file', file);
  return request('/api/upload', {
    method: 'POST',
    body: formData,
  });
}

/** Ask the backend to send the dataset profile to the AI and return its explanation. */
export function fetchAISummary(analysisId) {
  return request('/api/ai-summary', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ analysis_id: analysisId }),
  });
}