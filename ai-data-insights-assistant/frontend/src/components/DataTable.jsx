import React from 'react';

const DTYPE_LABELS = {
  numeric: 'numeric',
  categorical: 'categorical',
  datetime: 'datetime',
  boolean: 'boolean',
  text: 'text',
};

function renderValue(value) {
  if (value === null || value === undefined || value === '') {
    return (
      <span className="cell-missing" title="missing value">
        —
      </span>
    );
  }
  return String(value);
}

/**
 * Preview of the uploaded dataset: the first N rows the backend sent
 * (N is decided server-side, typically 50-100), with sticky headers,
 * color-coded data-type badges per column and horizontal scrolling.
 */
export default function DataTable({ columns, rows, totalRows }) {
  if (!Array.isArray(rows) || rows.length === 0) {
    return <p className="muted empty-note">No rows available to display.</p>;
  }

  const visibleColumns = (Array.isArray(columns) ? columns : []).filter(
    (column) => column && column.name
  );

  return (
    <div className="table-wrap">
      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              {visibleColumns.map((column) => (
                <th key={column.name}>
                  <div className="th-inner">
                    <span className="col-name" title={column.name}>
                      {column.name}
                    </span>
                    <span className={`dtype-badge dtype-${column.dtype}`}>
                      {DTYPE_LABELS[column.dtype] || column.dtype}
                    </span>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIndex) => (
              <tr key={rowIndex} className={rowIndex % 2 === 1 ? 'row-alt' : ''}>
                {visibleColumns.map((column) => {
                  const value = row[column.name];
                  return (
                    <td
                      key={column.name}
                      title={value === null || value === undefined ? undefined : String(value)}
                    >
                      {renderValue(value)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="table-note muted">
        Showing the first {rows.length.toLocaleString()} of{' '}
        {Number(totalRows || 0).toLocaleString()} rows.
      </p>
    </div>
  );
}