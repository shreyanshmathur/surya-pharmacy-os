# General Healthcare Pharmacy Forecasting Cockpit

**A proof-of-concept executive-ready pharmacy inventory forecasting application for General Healthcare.**

> ⚠️ This application uses **mock, anonymized data only**. No real patient data is used.

## Quick Start

```bash
npm install
cp .env.example .env   # Add your VITE_GROQ_API_KEY
npm run dev            # Open http://localhost:5173
```

## What It Does

- Forecasts medicine demand for 7/14/30/60 days
- Recommends reorders with explainable logic
- Tracks expiry risk by batch
- Detects prescription-to-sale leakage
- Classifies medicines using ABC, XYZ, and movement algorithms
- Generates AI executive summaries via Groq

## Key Algorithms

**ABC**: Annualized Consumption Value → A=top 70%, B=next 20%, C=bottom 10%  
**XYZ**: Coefficient of Variation → X=CV≤0.5, Y=CV 0.5-1.0, Z=CV>1.0  
**Movement**: Based on avg daily sales, 30-day trend, and sales frequency  
**Forecast**: Weighted composite of sales, prescriptions, trend, seasonality, OPD proxy

## AI Setup

Set `VITE_GROQ_API_KEY` in `.env` to enable AI executive summaries (Groq, free tier available).

If the key is missing, the app shows a clear error — it does NOT fake the summary.

## Tech Stack

React 18 + TypeScript + Vite + Tailwind CSS + Recharts + Groq API
