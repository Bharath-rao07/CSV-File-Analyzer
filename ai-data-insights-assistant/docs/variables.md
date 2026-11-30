# PS4 · THE VARIABLE TABLE — THE SINGLE MOST USEFUL PAGE IN YOUR REPOSITORY
## Every quantity, named and typed

| Symbol | Meaning | Kind | Type & range | Where it comes from | Where it is used |
| :--- | :--- | :--- | :--- | :--- | :--- |
| $N$ | Number of observations / rows | Structural | integer $\ge 1$ | `len(df)` from uploaded CSV | Total size, sample limits, denominators in percentages |
| $M$ | Number of features / columns | Structural | integer $\ge 1$ | `len(df.columns)` | Column iteration, metadata cards, profiling loop |
| $T$ | Total data cells | Structural | integer $\ge 1$ | $N \times M$ (`df.size`) | Dataset health, missing cell proportion |
| $X_{ij}$ | Raw datum at row $i$, column $j$ | Input | string, numeric, date, or null | Cell in uploaded CSV | Data cleaning, type coercion, all downstream math |
| $F$ | Upload file size | Input | integer $\ge 0$ (bytes) | Raw request payload size | Dataset metadata, upload validation |
| $d_j$ | Inferred data type of column $j$ | Derived | string $\in \{\text{numeric}, \text{categorical}, \text{datetime}, \text{boolean}, \text{text}\}$ | Type sniffing rule ($\ge 90\%$ parseable) | Selects chart type and statistical metrics |
| $c_{\text{missing}, j}$ | Missing cell count in column $j$ | Derived | integer, $0 \dots N$ | `series.isna().sum()` | Column quality profile, AI data-hygiene evaluation |
| $p_{\text{missing}, j}$ | Missingness percentage in column $j$ | Derived | float, $0.0 \dots 100.0$ (%) | $100 \times c_{\text{missing}, j} / N$ | Profiling table, quality warnings |
| $C_{\text{missing}}$ | Total missing cells across dataset | Derived | integer, $0 \dots T$ | `df.isna().sum().sum()` | Dataset overview card, global health ratio |
| $P_{\text{missing}}$ | Overall missing cell percentage | Derived | float, $0.0 \dots 100.0$ (%) | $100 \times C_{\text{missing}} / T$ | Global quality score, AI summary context |
| $D$ | Duplicate row count | Derived | integer, $0 \dots N$ | `df.duplicated().sum()` | Quality indicator, data cleanliness finding |
| $u_j$ | Count of distinct unique values | Derived | integer, $1 \dots N$ | `series.nunique()` | Distinguishes categorical vs text; pie candidacy |
| $\mu_j$ | Sample mean of numeric column $j$ | Derived | float | $\frac{1}{n_j}\sum_{i=1}^{n_j} x_{ij}$ (`data.mean()`) | Central tendency baseline, AI narrative findings |
| $\tilde{x}_j$ | Sample median (50th percentile) | Derived | float | Middle value (`data.median()`) | Robust central tendency, skew detection with $\mu_j$ |
| $\min_j, \max_j$ | Minimum and maximum values | Derived | float | Extreme values of column $j$ | Data range, chart axis scaling, boundary checking |
| $\sigma_j$ | Sample standard deviation | Derived | float $\ge 0$ | $\sqrt{\frac{1}{n_j - 1}\sum (x_{ij} - \mu_j)^2}$ | Dispersion measure, outlier bounds, AI findings |
| $e_{j, b}$ | Bin boundary for histogram bin $b$ | Derived | float | $k$-equal divisions of $[\min_j, \max_j]$ | X-axis bin intervals in Recharts histogram |
| $h_{j, b}$ | Frequency count of bin $b$ | Derived | integer $\ge 0$ | Number of $x_{ij} \in [e_b, e_{b+1})$ | Height of histogram bars |
| $f_j(v)$ | Absolute frequency of category $v$ | Derived | integer $\ge 1$ | `series.value_counts()` | Height of categorical bar / slice of pie chart |
| $\bar{y}_t$ | Temporal group mean at timestamp/day $t$ | Derived | float | Grouped aggregation over time $t$ | Points in datetime trend line chart |
| $(x_{i, j_1}, x_{i, j_2})$ | Paired bivariate coordinates | Derived | tuple of floats | Paired row values of 2 numeric columns | Scatter plot distribution, correlation pattern |
| $k_{\text{bins}}$ | Number of histogram bins | Parameter | integer, 10 | Fixed system parameter (`HISTOGRAM_BINS`) | Defines granularity of continuous distributions |
| $K_{\text{top}}$ | Top category count for bar charts | Parameter | integer, 8 | Fixed system parameter (`TOP_CATEGORIES`) | Avoids chart clutter on high cardinality |
| $K_{\text{pie}}$ | Cardinality ceiling for pie charts | Parameter | integer, 6 | Fixed system parameter (`PIE_MAX_UNIQUE`) | Ensures readable pie chart slices |
| $\tau_{\text{type}}$ | Type inference consensus threshold | Parameter | float, 0.90 (90%) | Fixed heuristics ratio | Auto-casting string numbers/dates safely |
| $S_{\text{AI}}$ | AI narrative dataset summary | Output | text (2–4 paragraphs) | Generative LLM via statistical profile | Dashboard AI summary panel |
| $K_{\text{AI}}$ | AI key findings list | Output | array of 3–6 strings | Generative LLM via statistical profile | Key bullet takeaways on the dashboard |
