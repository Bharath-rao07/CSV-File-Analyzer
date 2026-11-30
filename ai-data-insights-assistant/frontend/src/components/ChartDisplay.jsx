import React from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
  LineChart,
  Line,
  ScatterChart,
  Scatter,
} from 'recharts';

const PALETTE = [
  '#4f46e5',
  '#7c3aed',
  '#0ea5e9',
  '#14b8a6',
  '#10b981',
  '#f59e0b',
  '#f97316',
  '#ef4444',
  '#ec4899',
  '#8b5cf6',
];

const AXIS_TICK = { fontSize: 11, fill: '#6b7280' };

/** Compact number formatting for axis ticks: 1500 -> 1.5k, 2500000 -> 2.5M. */
function compactNumber(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return value;
  const abs = Math.abs(value);
  if (abs >= 1e6) return `${+(value / 1e6).toFixed(1)}M`;
  if (abs >= 1e3) return `${+(value / 1e3).toFixed(1)}k`;
  return value.toString();
}

/** Shorten long category names on axis ticks. */
function truncateLabel(value, maxLength = 14) {
  const text = value === null || value === undefined ? '' : String(value);
  return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text;
}

function renderBar(chart) {
  const tilted = chart.data.length > 6;
  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={chart.data} margin={{ top: 12, right: 16, left: 0, bottom: 4 }}>
        <CartesianGrid stroke="#e5e7eb" strokeDasharray="3 3" vertical={false} />
        <XAxis
          dataKey={chart.x_key}
          tick={AXIS_TICK}
          interval={chart.data.length > 12 ? 'preserveEnd' : 0}
          angle={tilted ? -25 : 0}
          textAnchor={tilted ? 'end' : 'middle'}
          height={tilted ? 58 : 30}
          tickFormatter={(value) => truncateLabel(value)}
        />
        <YAxis tick={AXIS_TICK} width={46} tickFormatter={compactNumber} allowDecimals={false} />
        <Tooltip cursor={{ fill: 'rgba(79, 70, 229, 0.06)' }} />
        <Bar dataKey={chart.y_key} fill={PALETTE[0]} radius={[6, 6, 0, 0]} maxBarSize={52} />
      </BarChart>
    </ResponsiveContainer>
  );
}

function renderPie(chart) {
  return (
    <ResponsiveContainer width="100%" height={300}>
      <PieChart margin={{ top: 8, right: 8, bottom: 8, left: 8 }}>
        <Pie
          data={chart.data}
          dataKey={chart.y_key}
          nameKey={chart.x_key}
          cx="50%"
          cy="47%"
          innerRadius={55}
          outerRadius={90}
          paddingAngle={2}
          minAngle={2}
        >
          {chart.data.map((entry, index) => (
            <Cell key={`cell-${index}`} fill={PALETTE[index % PALETTE.length]} />
          ))}
        </Pie>
        <Tooltip />
        <Legend
          verticalAlign="bottom"
          height={36}
          formatter={(value) => truncateLabel(value, 18)}
          wrapperStyle={{ fontSize: 12, color: '#4b5563' }}
        />
      </PieChart>
    </ResponsiveContainer>
  );
}

function renderLine(chart) {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <LineChart data={chart.data} margin={{ top: 12, right: 16, left: 0, bottom: 4 }}>
        <CartesianGrid stroke="#e5e7eb" strokeDasharray="3 3" vertical={false} />
        <XAxis
          dataKey={chart.x_key}
          tick={AXIS_TICK}
          minTickGap={24}
          tickFormatter={(value) => truncateLabel(value, 10)}
        />
        <YAxis tick={AXIS_TICK} width={46} tickFormatter={compactNumber} />
        <Tooltip />
        <Line
          type="monotone"
          dataKey={chart.y_key}
          stroke={PALETTE[0]}
          strokeWidth={2}
          dot={false}
          activeDot={{ r: 4 }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

function renderScatter(chart) {
  return (
    <ResponsiveContainer width="100%" height={300}>
      <ScatterChart margin={{ top: 16, right: 16, left: 0, bottom: 12 }}>
        <CartesianGrid stroke="#e5e7eb" strokeDasharray="3 3" />
        <XAxis
          type="number"
          dataKey={chart.x_key}
          name={chart.x_label || chart.x_key}
          tick={AXIS_TICK}
          tickFormatter={compactNumber}
          label={{
            value: chart.x_label || chart.x_key,
            position: 'insideBottom',
            offset: -6,
            fontSize: 11,
            fill: '#6b7280',
          }}
        />
        <YAxis
          type="number"
          dataKey={chart.y_key}
          name={chart.y_label || chart.y_key}
          tick={AXIS_TICK}
          width={46}
          tickFormatter={compactNumber}
          label={{
            value: chart.y_label || chart.y_key,
            angle: -90,
            position: 'insideLeft',
            fontSize: 11,
            fill: '#6b7280',
          }}
        />
        <Tooltip cursor={{ strokeDasharray: '3 3' }} />
        <Scatter data={chart.data} fill={PALETTE[0]} fillOpacity={0.6} />
      </ScatterChart>
    </ResponsiveContainer>
  );
}

const RENDERERS = {
  bar: renderBar,
  pie: renderPie,
  line: renderLine,
  scatter: renderScatter,
};

/**
 * Renders one chart card. The backend (Pandas) already decided which chart
 * type fits each column and sends fully aggregated, chart-ready data,
 * so this component only draws what it receives.
 */
export default function ChartDisplay({ chart }) {
  if (!chart || !Array.isArray(chart.data) || chart.data.length === 0) return null;

  const renderer = RENDERERS[chart.chart_type];
  if (!renderer) return null;

  return (
    <article
      className="chart-card"
      style={chart.span === 'full' ? { gridColumn: '1 / -1' } : undefined}
    >
      <h3 className="chart-title">{chart.title}</h3>
      {renderer(chart)}
    </article>
  );
}