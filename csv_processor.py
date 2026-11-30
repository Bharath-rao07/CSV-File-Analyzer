"""
csv_processor.py
----------------
Turns raw CSV bytes into the full JSON analysis the frontend needs:

  - dataset-level stats (rows, columns, missing cells, duplicates)
  - per-column profiles (dtype, missing, unique, numeric stats / top values)
  - chart-ready, aggregated data for Recharts (bar / pie / line / scatter)
  - a few sample rows

Everything produced here is plain JSON (no NaN / numpy types), so FastAPI
can serialize it directly, and it is exactly what gets sent to the AI
(instead of the whole raw file).
"""

import io
import math
import uuid

import numpy as np
import pandas as pd

# ------------------------------------------------------------------ limits

MAX_CHARTS = 6            # charts sent to the dashboard
MAX_SAMPLE_ROWS = 5       # rows shown in the preview table
TOP_CATEGORIES = 8        # bars in a categorical bar chart
PIE_MAX_UNIQUE = 6        # max distinct values for a pie chart to make sense
CATEGORICAL_MAX_UNIQUE = 50
HISTOGRAM_BINS = 10
SCATTER_MAX_POINTS = 150
DATETIME_MAX_POINTS = 60


class CSVAnalysisError(ValueError):
    """Raised when the file cannot be parsed as a usable CSV."""


# ------------------------------------------------------------- CSV reading

def _read_csv(content: bytes) -> pd.DataFrame:
    """Read CSV bytes into a DataFrame, with fallbacks for encodings/separators."""
    try:
        return pd.read_csv(io.BytesIO(content))
    except pd.errors.EmptyDataError:
        raise CSVAnalysisError("The CSV file contains no readable data.")
    except pd.errors.ParserError:
        pass  # fall through: maybe a different separator, let pandas sniff it
    except UnicodeDecodeError:
        pass

    for encoding in ("utf-8", "latin-1"):
        try:
            return pd.read_csv(io.BytesIO(content), encoding=encoding, sep=None, engine="python")
        except pd.errors.EmptyDataError:
            raise CSVAnalysisError("The CSV file contains no readable data.")
        except Exception:
            continue

    raise CSVAnalysisError("Could not parse this file as a CSV.")


# ------------------------------------------------------- type inference

def _clean_column(series: pd.Series):
    """Coerce a column to its real dtype. Returns (series, dtype_string)."""
    if pd.api.types.is_bool_dtype(series):
        return series, "boolean"

    if pd.api.types.is_numeric_dtype(series):
        return series, "numeric"

    if pd.api.types.is_datetime64_any_dtype(series):
        return series, "datetime"

    if series.notna().sum() == 0:
        return series, "text"

    if pd.api.types.is_object_dtype(series) or pd.api.types.is_string_dtype(series):
        non_missing = max(series.notna().sum(), 1)

        # numbers stored as text (e.g. "19.90", "1,000") -> numeric
        numeric = pd.to_numeric(series, errors="coerce")
        if numeric.notna().sum() / non_missing >= 0.9:
            return numeric, "numeric"

        # dates stored as text (e.g. 2024-01-15, 15/03/2024) -> datetime
        try:
            dates = pd.to_datetime(series, errors="coerce")
            if dates.notna().sum() / non_missing >= 0.9:
                return dates, "datetime"
        except (ValueError, TypeError):
            pass

        if series.nunique() <= CATEGORICAL_MAX_UNIQUE:
            return series, "categorical"
        return series, "text"

    return series, "text"


# ----------------------------------------------------- JSON-safe helpers

def _jsonify_value(value):
    """Convert one pandas/numpy cell into a JSON-serializable Python value."""
    if value is None:
        return None
    if isinstance(value, float) and math.isnan(value):
        return None
    try:
        if pd.isna(value):
            return None
    except (TypeError, ValueError):
        pass
    if isinstance(value, (bool, np.bool_)):
        return bool(value)
    if isinstance(value, (int, np.integer)):
        return int(value)
    if isinstance(value, (float, np.floating)):
        return round(float(value), 6)
    if isinstance(value, pd.Timestamp):
        return value.isoformat()
    if isinstance(value, str):
        return value
    return str(value)


def _round_or_none(value):
    if value is None or (isinstance(value, float) and math.isnan(value)):
        return None
    return round(float(value), 4)


# ------------------------------------------------------------ chart specs

def _histogram(series: pd.Series, column_name: str):
    data = series.dropna()
    if len(data) == 0:
        return None
    counts, edges = np.histogram(data, bins=HISTOGRAM_BINS)
    points = [
        {"label": f"{edges[i]:g}-{edges[i + 1]:g}", "value": int(counts[i])}
        for i in range(len(counts))
        if counts[i] > 0
    ]
    if not points:
        return None
    return {
        "id": f"hist_{column_name}",
        "title": f"Distribution of {column_name}",
        "chart_type": "bar",
        "x_key": "label",
        "y_key": "value",
        "x_label": column_name,
        "y_label": "Frequency",
        "data": points,
    }


def _categorical_bar(series: pd.Series, column_name: str):
    counts = series.value_counts().head(TOP_CATEGORIES)
    if len(counts) < 2:
        return None
    return {
        "id": f"bar_{column_name}",
        "title": f"Most frequent values in {column_name}",
        "chart_type": "bar",
        "x_key": "label",
        "y_key": "value",
        "x_label": column_name,
        "y_label": "Count",
        "data": [{"label": str(v), "value": int(c)} for v, c in counts.items()],
    }


def _categorical_pie(series: pd.Series, column_name: str):
    counts = series.value_counts().head(PIE_MAX_UNIQUE)
    if len(counts) < 2:
        return None
    return {
        "id": f"pie_{column_name}",
        "title": f"Share of {column_name}",
        "chart_type": "pie",
        "x_key": "label",
        "y_key": "value",
        "x_label": column_name,
        "y_label": "Count",
        "data": [{"label": str(v), "value": int(c)} for v, c in counts.items()],
    }


def _datetime_line(df: pd.DataFrame, date_column: str, numeric_column: str):
    frame = df[[date_column, numeric_column]].dropna()
    if len(frame) < 2:
        return None
    frame = frame.assign(day=frame[date_column].dt.date)
    grouped = frame.groupby("day")[numeric_column].mean().sort_index().head(DATETIME_MAX_POINTS)
    return {
        "id": f"line_{numeric_column}_by_{date_column}",
        "title": f"Average {numeric_column} over {date_column}",
        "chart_type": "line",
        "x_key": "label",
        "y_key": "value",
        "x_label": date_column,
        "y_label": numeric_column,
        "span": "full",
        "data": [
            {"label": str(day), "value": _round_or_none(value)}
            for day, value in grouped.items()
        ],
    }


def _scatter(df: pd.DataFrame, x_column: str, y_column: str):
    frame = df[[x_column, y_column]].dropna()
    if len(frame) < 3:
        return None
    if len(frame) > SCATTER_MAX_POINTS:
        frame = frame.sample(SCATTER_MAX_POINTS, random_state=7)
    return {
        "id": f"scatter_{x_column}_vs_{y_column}",
        "title": f"{x_column} vs {y_column}",
        "chart_type": "scatter",
        "x_key": "x",
        "y_key": "y",
        "x_label": x_column,
        "y_label": y_column,
        "data": [
            {"x": _round_or_none(x), "y": _round_or_none(y)}
            for x, y in zip(frame[x_column], frame[y_column])
        ],
    }


# ------------------------------------------------------ column profiling

def _profile_column(series: pd.Series, dtype: str):
    total = len(series)
    missing = int(series.isna().sum())
    profile = {
        "name": series.name,
        "dtype": dtype,
        "missing_count": missing,
        "missing_percent": round(100.0 * missing / total, 2) if total else 0.0,
        "unique_count": int(series.nunique()),
    }

    if dtype == "numeric":
        data = series.dropna()
        if len(data):
            std = float(data.std()) if len(data) > 1 else None
            profile["stats"] = {
                "mean": _round_or_none(data.mean()),
                "median": _round_or_none(data.median()),
                "min": _round_or_none(data.min()),
                "max": _round_or_none(data.max()),
                "std": _round_or_none(std),
            }

    if dtype in ("categorical", "boolean"):
        counts = series.value_counts().head(5)
        profile["top_values"] = [
            {"value": _jsonify_value(v), "count": int(c)} for v, c in counts.items()
        ]

    return profile


# ------------------------------------------------------------- main entry

def analyze(content: bytes, filename: str) -> dict:
    """Analyze raw CSV bytes and build the full analysis response."""
    if not content or not content.strip():
        raise CSVAnalysisError("The uploaded file is empty.")

    df = _read_csv(content)

    # Normalize column names (strip stray spaces from headers)
    df.columns = [str(c).strip() for c in df.columns]
    if len(df.columns) == 0 or df.empty:
        raise CSVAnalysisError("No columns or rows were found in this CSV file.")

    # Make duplicate header names unique: price, price -> price, price_2
    seen = {}
    names = []
    for name in df.columns:
        if name in seen or name == "":
            seen[name] = seen.get(name, 0) + 1
            fallback = name if name else "column"
            names.append(f"{fallback}_{seen[name]}")
        else:
            seen[name] = 0
            names.append(name)
    if names != list(df.columns):
        df.columns = names

    df = df.dropna(how="all")  # drop fully-empty rows
    if df.empty:
        raise CSVAnalysisError("All rows in this CSV file are empty.")

    # Infer and convert real dtypes
    dtypes = {}
    for name in df.columns:
        df[name], dtype = _clean_column(df[name])
        dtypes[name] = dtype

    numeric_columns = [c for c in df.columns if dtypes[c] == "numeric"]
    categorical_columns = [c for c in df.columns if dtypes[c] == "categorical"]
    datetime_columns = [c for c in df.columns if dtypes[c] == "datetime"]

    total_cells = int(df.size)
    missing_cells = int(df.isna().sum().sum())

    columns = [_profile_column(df[name], dtypes[name]) for name in df.columns]

    # ---------------- charts ----------------
    # Priority order maximizes chart-type diversity on the dashboard:
    # histogram -> categorical bar -> pie -> time line -> scatter, then any
    # second histogram / categorical bar if there is room left.
    charts = []

    def add(chart):
        if chart:
            charts.append(chart)

    add(_histogram(df[numeric_columns[0]], numeric_columns[0]) if numeric_columns else None)
    add(_categorical_bar(df[categorical_columns[0]], categorical_columns[0]) if categorical_columns else None)

    pie_done = False
    for column in categorical_columns:
        if df[column].nunique() <= PIE_MAX_UNIQUE:
            add(_categorical_pie(df[column], column))
            pie_done = True
            break

    if datetime_columns and numeric_columns:
        add(_datetime_line(df, datetime_columns[0], numeric_columns[0]))

    if len(numeric_columns) >= 2:
        add(_scatter(df, numeric_columns[0], numeric_columns[1]))

    if len(charts) < MAX_CHARTS and len(numeric_columns) > 1:
        add(_histogram(df[numeric_columns[1]], numeric_columns[1]))
    if len(charts) < MAX_CHARTS and len(categorical_columns) > 1:
        add(_categorical_bar(df[categorical_columns[1]], categorical_columns[1]))

    charts = charts[:MAX_CHARTS]

    # ---------------- sample rows ----------------
    sample_rows = []
    for record in df.head(MAX_SAMPLE_ROWS).to_dict("records"):
        sample_rows.append({key: _jsonify_value(value) for key, value in record.items()})

    return {
        "analysis_id": uuid.uuid4().hex[:12],
        "dataset": {
            "filename": filename,
            "size_bytes": len(content),
            "row_count": int(len(df)),
            "column_count": int(len(df.columns)),
            "missing_cells": missing_cells,
            "missing_percent": round(100.0 * missing_cells / total_cells, 2) if total_cells else 0.0,
            "duplicate_rows": int(df.duplicated().sum()),
        },
        "columns": columns,
        "charts": charts,
        "sample_rows": sample_rows,
    }