import React, { useCallback, useEffect, useState } from 'react';
import ChartDisplay from './ChartDisplay.jsx';
import AISummary from './AISummary.jsx';
import DataTable from './DataTable.jsx';
import { fetchAISummary } from '../services/api.js';
// Dashboard-specific styles (the upload screen only needs global.css).
import '../styles/dashboard.css';

function formatBytes(bytes) {
  if (!Number.isFinite(bytes)) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Screen 2 of the app: the results dashboard.
 *
 * The upload request already returned statistics, column profiles,
 * chart data and sample rows, so those render immediately.
 * The AI summary is requested separately (Step 3B) and streams in a
 * few seconds later - the AI panel shows a skeleton until it arrives.
 */
export default function Dashboard({ analysis, onReset }) {
  const { dataset, columns, charts, sample_rows: sampleRows } = analysis;
  const [ai, setAi] = useState({ status: 'loading', data: null, error: '' });

  const loadAISummary = useCallback(async () => {
    setAi({ status: 'loading', data: null, error: '' });
    try {
      const data = await fetchAISummary(analysis.analysis_id);
      setAi({ status: 'done', data, error: '' });
    } catch (error) {
      setAi({
        status: 'error',
        data: null,
        error: error.message || 'The AI summary could not be generated.',
      });
    }
  }, [analysis.analysis_id]);

  useEffect(() => {
    loadAISummary();
  }, [loadAISummary]);

  const stats = [
    { label: 'Rows', value: Number(dataset.row_count || 0).toLocaleString() },
    { label: 'Columns', value: Number(dataset.column_count || 0).toLocaleString() },
    {
      label: 'Missing cells',
      value: Number(dataset.missing_cells || 0).toLocaleString(),
      hint: `${Number(dataset.missing_percent || 0).toFixed(2)}% of all values`,
    },
    {
      label: 'Duplicate rows',
      value: Number(dataset.duplicate_rows || 0).toLocaleString(),
    },
  ];

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <div className="dashboard-title">
          <h1>Dataset Dashboard</h1>
          <p className="muted">
            {dataset.filename} · {formatBytes(dataset.size_bytes)}
          </p>
        </div>
        <button className="btn btn-ghost" onClick={onReset}>
          Analyze another file
        </button>
      </header>

      <section className="stats-grid" aria-label="Dataset statistics">
        {stats.map((stat) => (
          <div className="stat-card" key={stat.label}>
            <p className="stat-label">{stat.label}</p>
            <p className="stat-value">{stat.value}</p>
            {stat.hint && <p className="stat-hint">{stat.hint}</p>}
          </div>
        ))}
      </section>

      <AISummary status={ai.status} data={ai.data} error={ai.error} onRetry={loadAISummary} />

      <section className="charts-section" aria-label="Visualizations">
        <h2>Visualizations</h2>
        <p className="muted section-subtitle">
          Chart types are selected automatically from each column's data type.
        </p>
        {charts && charts.length > 0 ? (
          <div className="charts-grid">
            {charts.map((chart) => (
              <ChartDisplay key={chart.id} chart={chart} />
            ))}
          </div>
        ) : (
          <p className="muted empty-note">
            No charts could be generated for this dataset.
          </p>
        )}
      </section>

      <section className="table-section" aria-label="Dataset preview">
        <h2>Dataset Preview</h2>
        <DataTable columns={columns} rows={sampleRows} totalRows={dataset.row_count} />
      </section>
    </div>
  );
}