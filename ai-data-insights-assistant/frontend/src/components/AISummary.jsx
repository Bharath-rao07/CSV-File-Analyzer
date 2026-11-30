import React from 'react';

function SparkIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3l1.7 4.6 4.6 1.7-4.6 1.7L12 15.6l-1.7-4.6L5.7 9.3l4.6-1.7L12 3z" />
      <path d="M19 14.5l.6 1.6 1.6.6-1.6.6-.6 1.6-.6-1.6-1.6-.6 1.6-.6.6-1.6z" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      className="finding-check"
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

/**
 * The AI explanation panel. It shows a skeleton while the backend is
 * talking to the AI, an error card with a retry button on failure,
 * and the summary + key findings once the answer arrives.
 */
export default function AISummary({ status, data, error, onRetry }) {
  return (
    <section className="ai-panel" aria-label="AI insights">
      <div className="ai-panel-header">
        <span className="ai-badge">
          <SparkIcon />
          AI Insights
        </span>
        <p className="muted">
          Generated from your dataset statistics and column profiles, not the raw rows.
        </p>
      </div>

      {status === 'loading' && (
        <div className="ai-skeleton" aria-live="polite">
          <span className="skeleton-line" style={{ width: '94%' }} />
          <span className="skeleton-line" style={{ width: '100%' }} />
          <span className="skeleton-line" style={{ width: '71%' }} />
          <span className="skeleton-line" style={{ width: '88%' }} />
          <p className="muted skeleton-note">The AI is reading your dataset profile…</p>
        </div>
      )}

      {status === 'error' && (
        <div className="error-banner ai-error">
          <span>{error || 'The AI summary could not be generated.'}</span>
          <button className="btn btn-ghost" onClick={onRetry}>
            Try again
          </button>
        </div>
      )}

      {status === 'done' && data && (
        <div className="ai-content">
          <div className="ai-summary-text">
            {String(data.summary || '')
              .split(/\n+/)
              .filter((line) => line.trim() !== '')
              .map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
          </div>

          {Array.isArray(data.key_findings) && data.key_findings.length > 0 && (
            <div className="findings">
              <h3>Key findings</h3>
              <ul>
                {data.key_findings.map((finding, index) => (
                  <li key={index}>
                    <CheckIcon />
                    <span>{finding}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {status === 'done' && !data && (
        <p className="muted empty-note">No AI summary was returned for this dataset.</p>
      )}
    </section>
  );
}