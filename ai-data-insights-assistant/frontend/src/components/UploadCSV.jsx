import React, { useRef, useState } from 'react';
import Papa from 'papaparse';
import { uploadCSV } from '../services/api.js';

const MAX_FILE_SIZE_MB = 25;
const PREVIEW_ROWS = 5;

function formatBytes(bytes) {
  if (!Number.isFinite(bytes)) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Screen 1 of the app.
 *   1. The user picks (or drags) a CSV file.
 *   2. PapaParse instantly reads the header + first rows for a local preview
 *      and basic validation - this catches empty or malformed files early.
 *   3. On "Generate Insights" the whole file is sent to the FastAPI backend,
 *      where Pandas computes the real statistics and charts.
 */
export default function UploadCSV({ onUploaded }) {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [parseError, setParseError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const inputRef = useRef(null);

  function resetSelection() {
    setFile(null);
    setPreview(null);
    setParseError('');
    setUploadError('');
    if (inputRef.current) inputRef.current.value = '';
  }

  function validateFile(selected) {
    if (!selected.name.toLowerCase().endsWith('.csv')) {
      return 'Only .csv files are supported in this version.';
    }
    if (selected.size === 0) {
      return 'This file is empty.';
    }
    if (selected.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
      return `File is larger than ${MAX_FILE_SIZE_MB} MB. Please use a smaller file.`;
    }
    return '';
  }

  function handleFile(selected) {
    if (!selected) return;
    resetSelection();

    const error = validateFile(selected);
    if (error) {
      setParseError(error);
      return;
    }
    setFile(selected);

    // Instant client-side preview: read only the first few rows to confirm
    // the file is a valid CSV and show which columns it contains.
    Papa.parse(selected, {
      header: true,
      preview: PREVIEW_ROWS,
      skipEmptyLines: true,
      complete: (results) => {
        const fields = results.meta.fields || [];
        if (!results.data || results.data.length === 0 || fields.length === 0) {
          setFile(null);
          setParseError('No readable rows or column headers were found in this CSV file.');
          return;
        }
        setPreview({
          columns: fields,
          rows: results.data.slice(0, PREVIEW_ROWS),
        });
      },
      error: () => {
        setFile(null);
        setParseError('Could not read this file as CSV.');
      },
    });
  }

  async function handleAnalyze() {
    if (!file) return;
    setUploading(true);
    setUploadError('');
    try {
      const analysis = await uploadCSV(file);
      onUploaded(analysis);
    } catch (error) {
      setUploadError(error.message || 'Upload failed. Please try again.');
      setUploading(false);
    }
  }

  return (
    <section className="upload-screen">
      <div className="hero">
        <h1>
          AI Data Insights <span className="accent">Assistant</span>
        </h1>
        <p>
          Upload any CSV file and get automatic charts, key statistics and a
          plain-language AI explanation of your data.
        </p>
      </div>

      <div
        className={`dropzone${dragActive ? ' drag-active' : ''}`}
        role="button"
        tabIndex={0}
        aria-label="Upload a CSV file"
        onClick={() => inputRef.current && inputRef.current.click()}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            if (inputRef.current) inputRef.current.click();
          }
        }}
        onDragOver={(event) => {
          event.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragActive(false);
          const dropped = event.dataTransfer.files && event.dataTransfer.files[0];
          if (dropped) handleFile(dropped);
        }}
      >
        <svg
          width="44"
          height="44"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="17 8 12 3 7 8" />
          <line x1="12" y1="3" x2="12" y2="15" />
        </svg>
        <p className="dropzone-title">
          {dragActive ? 'Drop your CSV file' : 'Drag and drop your CSV file here'}
        </p>
        <p className="dropzone-hint">or click to browse · up to {MAX_FILE_SIZE_MB} MB</p>
        <input
          ref={inputRef}
          type="file"
          accept=".csv,text/csv"
          hidden
          onChange={(event) => {
            const selected = event.target.files && event.target.files[0];
            if (selected) handleFile(selected);
          }}
        />
      </div>

      {parseError && <div className="error-banner">{parseError}</div>}

      {uploadError && (
        <div className="error-banner">
          <span>{uploadError}</span>
          <button className="btn btn-ghost" onClick={resetSelection}>
            Choose another file
          </button>
        </div>
      )}

      {file && (
        <div className="file-preview card">
          <div className="file-preview-header">
            <div>
              <p className="file-name">{file.name}</p>
              <p className="file-meta">
                {formatBytes(file.size)}
                {preview && preview.columns.length > 0
                  ? ` · ${preview.columns.length} column${preview.columns.length === 1 ? '' : 's'} detected`
                  : ''}
              </p>
            </div>
            <button className="btn btn-ghost" onClick={resetSelection} disabled={uploading}>
              Choose different file
            </button>
          </div>

          {preview && (
            <div className="preview-table-wrap">
              <table className="preview-table">
                <thead>
                  <tr>
                    {preview.columns.map((column) => (
                      <th key={column}>{column}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {preview.rows.map((row, rowIndex) => (
                    <tr key={rowIndex}>
                      {preview.columns.map((column) => (
                        <td key={column}>
                          {row[column] === undefined || row[column] === null || row[column] === ''
                            ? '—'
                            : String(row[column])}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="preview-note muted">
                First {preview.rows.length} rows · local preview, full analysis happens on the server
              </p>
            </div>
          )}

          <div className="file-preview-actions">
            <button
              className="btn btn-primary"
              onClick={handleAnalyze}
              disabled={uploading || !preview}
            >
              {uploading ? (
                <>
                  <span className="spinner" />
                  Analyzing dataset…
                </>
              ) : (
                'Generate Insights'
              )}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}