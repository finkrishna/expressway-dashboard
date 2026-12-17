# Mumbai-Pune Expressway — Accident Intelligence Dashboard

Interactive accident analysis dashboard for India's first expressway (Yashwantrao Chavan Expressway, 94.5 km).

🔴 **[Live Dashboard →](https://finkrishna.github.io/expressway-dashboard)**

## What This Is

A data-driven exploration of accident patterns on the Mumbai-Pune Expressway, built with real geography and statistically-modeled incident data calibrated against Highway Police statistics (2021-2025).

### Features

- **Corridor Heatmap** — Click any kilometer to drill into accident density, with elevation profile and danger zone overlays
- **Temporal Analytics** — Hour × Day-of-week heatmaps, monthly seasonality (monsoon/fog spikes), night vs day severity
- **Hotspot Intelligence** — Borghat ghat section (KM 35-50) analysis, Adoshi Tunnel danger zone, NH48 merge bottleneck
- **Multi-dimensional Filtering** — By year, severity, vehicle type, cause, and direction
- **850 Simulated Records** — Sortable, paginated log of modelled incidents (clearly labelled in the app as not real crashes)
- **Notable Real Incidents** — Six major accidents (2012–2026), each checked against and linked to a news report

### Data Approach

**Hybrid model**: Real expressway geography (interchanges, tunnels, toll plazas, elevation) combined with synthetic accident data that follows patterns from actual statistics:
- ~187 accidents/year, ~68 fatalities (2024-2025 Highway Police data)
- 45% of accidents concentrated in the 15km ghat section
- Night hours (midnight-6am) have highest fatality rate
- Monsoon months (Jun-Sep) see ~40% more incidents
- Brake failure dominates in ghat section; speeding dominates on flat stretches

### Sources

- Maharashtra Highway Police provisional data (2024, 2025)
- Maharashtra State Road Development Corporation (MSRDC)
- National Crime Record Bureau (NCRB)
- SaveLIFE Foundation road safety survey
- News reports (Free Press Journal, Deccan Chronicle, ORF, Business Standard)

## Setup

```bash
npm install
npm run dev        # Local development at http://localhost:5173
npm run build      # Production build (output in dist/)
```

Deployment is automatic: every push to `main` builds the site and publishes it to GitHub Pages (`.github/workflows/deploy.yml`).

```text
src/App.jsx        # the whole dashboard (data model, charts, UI)
src/main.jsx       # React entry point
index.html         # page shell and metadata
vite.config.js     # base path /expressway-dashboard/
```

## Tech Stack

React + Vite + Recharts. No backend — runs entirely in the browser.

## License

MIT — use freely, credit appreciated. If you use this for road safety advocacy, even better.
