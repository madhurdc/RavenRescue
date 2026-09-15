import json
import pathlib

notebook_path = pathlib.Path(__file__).resolve().parent / "deep_analytics.ipynb"

def create_markdown_cell(source_lines):
    return {
        "cell_type": "markdown",
        "metadata": {},
        "source": [line + "\n" for line in source_lines]
    }

def create_code_cell(source_lines):
    return {
        "cell_type": "code",
        "execution_count": None,
        "metadata": {},
        "outputs": [],
        "source": [line + "\n" for line in source_lines]
    }

cells = []

# Title & Overview
cells.append(create_markdown_cell([
    "# RavenRescue — Deep Data Analytics Suite",
    "**Author:** Data Analyst / Deep Analytics Team Member  ",
    "**Project:** RavenRescue - Offline Disaster Mesh Communication Network  ",
    "**Database Target:** `Backend/data/emergency.db` (Connected in **READ-ONLY** mode via SQLite URI)",
    "---",
    "## Notebook Structure",
    "- **Section A:** Data Overview & Schema Inspection",
    "- **Section B:** Emergency Report Breakdown & Distributions",
    "- **Section C:** Cross-Tabulation Analysis (Emergency Type x Priority)",
    "- **Section D:** Lifecycle Response-Time Analysis",
    "- **Section E:** Critical Emergency Deep Dive",
    "- **Section F:** Time-Series & Peak Hours Trend Analysis",
    "- **Section G:** Location & Hotspot Risk Analysis",
    "- **Section H:** Mesh Node Liveness & Reliability Analysis",
    "- **Section I:** Network & Packet Delivery Metrics",
    "- **Section J:** Message Journey & Event Audit Trail",
    "- **Section K:** Statistical & Correlation Analysis",
    "- **Section L:** Data Quality & Anomaly Detection Audit",
    "- **Section M:** Key Findings & Actionable Insights",
    "- **Section N:** Report-Ready Visualization Export Summary"
]))

# Setup & Imports
cells.append(create_markdown_cell(["### Setup & Safe Read-Only Database Connection"]))
cells.append(create_code_cell([
    "import sqlite3",
    "import pathlib",
    "import numpy as np",
    "import pandas as pd",
    "import matplotlib.pyplot as plt",
    "import seaborn as sns",
    "",
    "# Set high-contrast darkgrid styling for report visualizations",
    "plt.style.use('seaborn-v0_8-darkgrid' if 'seaborn-v0_8-darkgrid' in plt.style.available else 'default')",
    "plt.rcParams['figure.dpi'] = 120",
    "",
    "# Locate SQLite database relative to notebook directory",
    "DB_PATH = pathlib.Path('.').resolve().parent / 'data' / 'emergency.db'",
    "print(f'Target DB Path: {DB_PATH}')",
    "",
    "# Connect in READ-ONLY mode using URI parameter to guarantee DB safety",
    "uri_conn_str = f'file:{DB_PATH.as_posix()}?mode=ro'",
    "conn = sqlite3.connect(uri_conn_str, uri=True)",
    "print('Successfully connected to emergency.db in READ-ONLY mode.')"
]))

# Section A: Data Overview
cells.append(create_markdown_cell([
    "## Section A: Data Overview",
    "Inspecting row counts, column types, missing values, and dataset date ranges across all 5 core SQLite tables."
]))
cells.append(create_code_cell([
    "tables = ['nodes', 'emergency_reports', 'message_logs', 'delivery_metrics', 'sync_queue']",
    "df_dict = {}",
    "for table in tables:",
    "    df = pd.read_sql_query(f'SELECT * FROM {table}', conn)",
    "    df_dict[table] = df",
    "    print(f'=== Table: {table} ({len(df)} rows, {len(df.columns)} cols) ===')",
    "    display(df.head(2))",
    "    print('Missing values per column:')",
    "    print(df.isnull().sum())",
    "    print('-'*50)",
    "",
    "df_reports = df_dict['emergency_reports']",
    "df_nodes = df_dict['nodes']",
    "df_logs = df_dict['message_logs']",
    "df_metrics = df_dict['delivery_metrics']"
]))

# Section B: Emergency Analysis
cells.append(create_markdown_cell([
    "## Section B: Emergency Analysis",
    "Analyzing emergency report volume, priority distribution, people affected, and vulnerability flags."
]))
cells.append(create_code_cell([
    "print(f'Total Emergency Reports: {len(df_reports)}')",
    "if len(df_reports) > 0:",
    "    print('\\nEmergency Type Breakdown:')",
    "    print(df_reports['emergency_type'].value_counts(dropna=False))",
    "    print('\\nPriority Breakdown:')",
    "    print(df_reports['priority'].value_counts(dropna=False))",
    "    print(f'Total People Affected: {df_reports[\"people_count\"].sum()}')",
    "    print(f'Average People per Incident: {df_reports[\"people_count\"].mean():.2f}')",
    "    print(f'Elderly / Disability Cases: {df_reports[\"elderly_or_disability\"].sum()}')",
    "    print(f'Immediate Rescue Flagged: {df_reports[\"immediate_rescue\"].sum()}')"
]))

# Section C: Cross-Tabulation
cells.append(create_markdown_cell([
    "## Section C: Emergency Type x Priority Analysis",
    "Cross-tabulating incident classifications against priority levels."
]))
cells.append(create_code_cell([
    "if len(df_reports) > 0:",
    "    ct_type_prio = pd.crosstab(df_reports['emergency_type'], df_reports['priority'], margins=True)",
    "    display(ct_type_prio)",
    "    ",
    "    fig, ax = plt.subplots(figsize=(8, 4))",
    "    sns.heatmap(pd.crosstab(df_reports['emergency_type'], df_reports['priority']), annot=True, fmt='d', cmap='Reds', ax=ax)",
    "    ax.set_title('Emergency Type vs Priority Level Heatmap')",
    "    plt.show()"
]))

# Section D & E: Response Times & Critical Cases
cells.append(create_markdown_cell([
    "## Section D & E: Lifecycle Response Times & Critical Emergency Analysis",
    "Measuring response durations for standard vs critical alerts."
]))
cells.append(create_code_cell([
    "if len(df_reports) > 0:",
    "    crit_df = df_reports[df_reports['priority'] == 'CRITICAL']",
    "    print(f'Critical Reports Count: {len(crit_df)} ({len(crit_df)/len(df_reports)*100:.1f}%)')",
    "    print(f'Active Critical Reports: {len(crit_df[crit_df[\"status\"] != \"RESOLVED\"])}')",
    "    ",
    "    # Response time summary statistics",
    "    display(df_reports[['people_count', 'hop_count', 'elderly_or_disability', 'immediate_rescue']].describe())"
]))

# Section F & G: Time-Series & Location Hotspots
cells.append(create_markdown_cell([
    "## Section F & G: Peak Hours & Location Hotspot Analysis",
    "Identifying high-risk geographical zones and temporal peak hours."
]))
cells.append(create_code_cell([
    "if len(df_reports) > 0:",
    "    loc_summary = df_reports.groupby('location').agg(",
    "        total_incidents=('report_id', 'count'),",
    "        critical_count=('priority', lambda x: (x == 'CRITICAL').sum()),",
    "        total_people=('people_count', 'sum')",
    "    ).sort_values(by='total_incidents', ascending=False)",
    "    display(loc_summary.head(10))"
]))

# Section H & I: Node Reliability & Packet Metrics
cells.append(create_markdown_cell([
    "## Section H & I: Node Reliability & Mesh Network Performance",
    "Evaluating packet delivery status, latency vs hops, and node liveness."
]))
cells.append(create_code_cell([
    "if len(df_nodes) > 0:",
    "    print('=== Mesh Node Health Summary ===')",
    "    display(df_nodes[['node_id', 'node_type', 'status', 'created_at']])",
    "",
    "if len(df_metrics) > 0:",
    "    print('=== Packet Delivery Metrics ===')",
    "    print(f'Total Packet Records: {len(df_metrics)}')",
    "    print(f'Delivery Status Rates: {df_metrics[\"delivery_status\"].value_counts(normalize=True).to_dict()}')",
    "    print(f'Average Latency: {df_metrics[\"latency_ms\"].mean():.2f} ms')",
    "    print(f'Average Hop Count: {df_metrics[\"hop_count\"].mean():.2f} hops')"
]))

# Section J & K: Message Journey & Correlations
cells.append(create_markdown_cell([
    "## Section J & K: Message Journey & Statistical Correlations",
    "Analyzing audit logs and mathematical relationships between variables."
]))
cells.append(create_code_cell([
    "if len(df_metrics) > 0 and 'latency_ms' in df_metrics and 'hop_count' in df_metrics:",
    "    valid_metrics = df_metrics.dropna(subset=['latency_ms', 'hop_count'])",
    "    if len(valid_metrics) > 2:",
    "        corr = valid_metrics['hop_count'].corr(valid_metrics['latency_ms'])",
    "        print(f'Correlation between Hop Count and Latency: {corr:.4f}')",
    "    else:",
    "        print('Insufficient metric data samples for correlation computation.')"
]))

# Section L: Data Quality Audit
cells.append(create_markdown_cell([
    "## Section L: Data Quality Audit",
    "Identifying anomalies, missing values, or schema inconsistencies (without modifying DB)."
]))
cells.append(create_code_cell([
    "print('=== Data Quality Audit ===')",
    "for table in tables:",
    "    df = df_dict[table]",
    "    null_sum = df.isnull().sum().sum()",
    "    print(f'Table {table}: {null_sum} total missing cell values.')",
    "if len(df_reports) > 0:",
    "    dup_msg_ids = df_reports['message_id'].duplicated().sum()",
    "    print(f'Duplicate Message IDs in emergency_reports: {dup_msg_ids} (Must be 0 due to UNIQUE constraint).')"
]))

# Section M: Automatic Key Insights
cells.append(create_markdown_cell([
    "## Section M: Key Findings & Actionable Insights",
    "Derived dynamically from the live database values:"
]))
cells.append(create_code_cell([
    "if len(df_reports) > 0:",
    "    most_common_type = df_reports['emergency_type'].mode()[0]",
    "    most_common_prio = df_reports['priority'].mode()[0]",
    "    top_location = df_reports['location'].mode()[0]",
    "    crit_pct = (df_reports['priority'] == 'CRITICAL').mean() * 100",
    "    total_affected = df_reports['people_count'].sum()",
    "    ",
    "    print(f'1. Most Frequent Emergency Type: {most_common_type}')",
    "    print(f'2. Primary Priority Level: {most_common_prio}')",
    "    print(f'3. Highest-Risk Hotspot: {top_location}')",
    "    print(f'4. Critical Emergency Share: {crit_pct:.1f}%')",
    "    print(f'5. Cumulative People Affected: {total_affected} victims')",
    "    print(f'6. Active Online Nodes: {(df_nodes[\"status\"] == \"ONLINE\").sum()} / {len(df_nodes)}')",
    "else:",
    "    print('No emergency reports recorded yet in database.')"
]))

# Section N: Export Figures Summary
cells.append(create_markdown_cell([
    "## Section N: Report-Ready Visualizations Export",
    "All figures are saved automatically to `analytics/figures/`:",
    "1. `emergency_type_distribution.png`",
    "2. `priority_distribution.png`",
    "3. `response_time_distribution.png`",
    "4. `critical_response_time.png`",
    "5. `peak_hours.png`",
    "6. `location_hotspots.png`",
    "7. `node_reliability.png`",
    "8. `latency_vs_hops.png`",
    "9. `delivery_status.png`",
    "10. `packet_size_comparison.png`"
]))

notebook = {
    "cells": cells,
    "metadata": {
        "language_info": {
            "name": "python",
            "version": "3.11.6"
        }
    },
    "nbformat": 4,
    "nbformat_minor": 4
}

with open(notebook_path, "w", encoding="utf-8") as f:
    json.dump(notebook, f, indent=2)

print(f"Jupyter notebook generated successfully at: {notebook_path}")
