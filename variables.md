# Variables and Constants Reference

## 1. Introduction

This document provides a technical reference for the important variables, constants, configuration settings, limits, and numeric values used in the **AI Data Insights Assistant** project.

It documents the values used in the backend implementation, including CSV processing, API operations, data profiling, AI integration, and data-type inference.

**Scope:** This documentation is based on the current implementation of:

- `backend/main.py`
- `backend/csv_processor.py`
- `backend/ai_service.py`

This document is intended to help developers understand the purpose, data types, allowed ranges, and usage of important variables throughout the project.

---

## 2. CSV Processing Constants

**File:** `backend/csv_processor.py`

These constants control CSV processing, data profiling, chart generation, and data sampling.

| Variable / Constant | Data Type | Value | Description |
|---|---|---:|---|
| `MAX_CHARTS` | Integer | 6 | Maximum number of charts generated for the dashboard. |
| `MAX_SAMPLE_ROWS` | Integer | 5 | Maximum number of rows displayed in the CSV preview. |
| `TOP_CATEGORIES` | Integer | 8 | Maximum number of category values displayed in categorical bar charts. |
| `PIE_MAX_UNIQUE` | Integer | 6 | Maximum number of unique categories allowed for pie chart consideration. |
| `CATEGORICAL_MAX_UNIQUE` | Integer | 50 | Maximum number of unique values for a text column to be classified as categorical. |
| `HISTOGRAM_BINS` | Integer | 10 | Number of bins used in numeric histograms. |
| `SCATTER_MAX_POINTS` | Integer | 150 | Maximum number of data points displayed in scatter charts. |
| `DATETIME_MAX_POINTS` | Integer | 60 | Maximum number of grouped date points returned for time-series charts. |

### Additional Processing Values

| Value | Data Type | Value / Range | Purpose |
|---|---|---|---|
| Type inference threshold | Float | 0.9 (90%) | Determines whether a column can be converted into numeric or datetime data. |
| `head(5)` | Integer | 5 | Retains the five most frequent values in a column profile. |
| Minimum numeric values | Integer | 2 | Minimum number of valid values required to calculate standard deviation. |
| Minimum datetime rows | Integer | 2 | Minimum number of complete rows required to generate a datetime line chart. |
| Minimum scatter rows | Integer | 3 | Minimum number of complete rows required to generate a scatter chart. |
| `random_state` | Integer | 7 | Ensures reproducible random sampling for scatter charts. |
| JSON floating-point precision | Integer | 6 | Rounds floating-point values to six decimal places during JSON conversion. |
| Statistical precision | Integer | 4 | Rounds calculated chart and statistical values to four decimal places. |
| Missing percentage precision | Integer | 2 | Rounds missing-data percentages to two decimal places. |

---

## 3. Upload and API Configuration

**File:** `backend/main.py`

These variables manage file uploads, API configuration, and dataset identification.

| Variable | Data Type | Value / Range | Description |
|---|---|---|---|
| `MAX_UPLOAD_BYTES` | Integer | 26,214,400 bytes (25 MiB) | Maximum allowed CSV upload size. |
| `analysis_id` | String | 12 hexadecimal characters | Unique identifier assigned to each analysis. |
| `size_bytes` | Integer | 0 or greater | Size of the uploaded CSV file in bytes. |
| `row_count` | Integer | 1 or greater | Total number of non-empty data rows. |
| `column_count` | Integer | 1 or greater | Total number of columns in the dataset. |
| `missing_cells` | Integer | 0 to total cells | Total number of missing values in the dataset. |
| `missing_percent` | Float | 0–100% | Percentage of missing cells in the dataset. |
| `duplicate_rows` | Integer | 0 to row count | Number of duplicate rows in the dataset. |
| `total_cells` | Integer | Row count × Column count | Total number of cells in the dataset. |
| `CORS_ORIGINS` | String | Comma-separated URLs | Specifies the frontend origins allowed to access the backend API. |

### Important Notes

- `analysis_id` is generated using `uuid.uuid4().hex[:12]`.
- Dataset quantities depend on the uploaded CSV file.
- `CORS_ORIGINS` can be configured using an environment variable.
- Analysis results are stored in the in-memory `ANALYSES` dictionary.

---

## 4. Column Profiling Variables

**File:** `backend/csv_processor.py`

These variables describe the statistical and data-quality information calculated for individual CSV columns.

| Variable | Data Type | Range / Value | Description |
|---|---|---|---|
| `missing_count` | Integer | 0 to total rows | Number of missing values in a column. |
| `missing_percent` | Float | 0–100% | Percentage of missing values in a column. |
| `unique_count` | Integer | 0 to total rows | Number of distinct non-missing values. |
| `mean` | Float / Null | Data-dependent | Arithmetic average of numeric values. |
| `median` | Float / Null | Data-dependent | Middle value of numeric data. |
| `min` | Float / Null | Data-dependent | Minimum numeric value. |
| `max` | Float / Null | Data-dependent | Maximum numeric value. |
| `std` | Float / Null | Data-dependent | Sample standard deviation of numeric values. |
| `top_values[].count` | Integer | 1 or greater | Frequency of each retained category or value. |

### Frequency Analysis

The `top_values` field stores the most frequently occurring values in categorical and boolean columns.

- Maximum retained values: 5
- Calculation method: Pandas `value_counts()`
- Selection method: `.head(5)`

---

## 5. AI Service Configuration

**File:** `backend/ai_service.py`

These variables control the communication between the backend and the AI service.

| Variable | Data Type | Value | Description |
|---|---|---:|---|
| `DEFAULT_MODEL` | String | `nvidia/nemotron-3-ultra-550b-a55b:free` | Default AI model used through OpenRouter. |
| `REQUEST_TIMEOUT_SECONDS` | Float | 90 seconds | Maximum waiting time for an AI service response. |
| `MAX_PROFILE_COLUMNS` | Integer | 25 | Maximum number of column profiles sent to the AI model. |
| `MAX_FINDINGS` | Integer | 6 | Maximum number of AI-generated key findings retained. |
| `temperature` | Float | 0.3 | Controls randomness in AI-generated responses. |
| `max_tokens` | Integer | 900 | Maximum token limit for AI-generated responses. |
| `sample_rows` | List | Maximum 3 rows | Sample dataset rows provided to the AI model. |
| `generated_charts` | List of Strings | Maximum 6 charts | Contains chart titles used as AI context. |

### AI Model Configuration

The default AI model can be overridden using the `AI_MODEL` environment variable.

The AI service uses the dataset profile and selected sample rows to generate meaningful summaries and findings.

---

## 6. Data-Type Inference Rules

**File:** `backend/csv_processor.py`

The application automatically identifies the data type of each CSV column.

| Data Type | Condition | Description |
|---|---|---|
| `numeric` | At least 90% of non-missing values can be parsed as numbers, or the source is already numeric. | Used for numerical calculations and charts. |
| `datetime` | At least 90% of non-missing values can be parsed as dates, or the source is already datetime. | Used for date-based analysis and time-series charts. |
| `categorical` | Maximum 50 unique values after numeric and datetime inference. | Used for category-based analysis and charts. |
| `boolean` | Identified through Pandas boolean dtype. | Used for boolean data profiling. |
| `text` | When no other data-type condition is satisfied. | Used as the default classification for general text columns. |

### Type Inference Threshold

The application uses a threshold of **0.9 (90%)** when determining whether text values can be converted into numeric or datetime formats.

For example:

- If 90% or more of the non-missing values can be converted into numbers, the column is classified as numeric.
- If 90% or more can be converted into dates, the column is classified as datetime.

---

## 7. Environment Variables

The application uses environment variables for configuration and sensitive information.

| Environment Variable | Purpose |
|---|---|
| `AI_API_KEY` | Stores the API key used to authenticate with the AI service. |
| `AI_MODEL` | Allows overriding the default AI model. |
| `CORS_ORIGINS` | Configures the permitted frontend origins. |

### Example Configuration

```env
AI_API_KEY=your_api_key_here
AI_MODEL=your_model_name
CORS_ORIGINS=http://localhost:5173
```

**Security Note:** Never commit `.env` files, API keys, or other sensitive credentials to GitHub.

---

## 8. Important Technical Notes

1. **Data-dependent values:** Statistical values such as mean, median, minimum, and maximum depend on the uploaded CSV dataset.
2. **Type inference:** The 90% threshold is a data-conversion rule, not a statistical significance test.
3. **File upload limit:** The maximum upload size is 25 MiB (26,214,400 bytes).
4. **In-memory storage:** The `ANALYSES` dictionary stores analysis results temporarily and is cleared when the backend server restarts.
5. **Chart limits:** The application generates a maximum of six charts.
6. **AI request limits:** The AI service receives a maximum of 25 column profiles and retains up to six key findings.

---

## 9. Documentation Maintenance

This document should be updated whenever changes are made to:

- Backend constants and configuration values.
- CSV processing limits and thresholds.
- API upload restrictions.
- AI model settings and generation limits.
- Data profiling calculations.
- Data-type inference rules.
- Environment variable requirements.

Maintaining this documentation ensures that developers can easily understand the project's configuration and implementation details.

---

**Project:** AI Data Insights Assistant

**Document:** Variables and Constants Reference

**Location:** `docs/variables.md`