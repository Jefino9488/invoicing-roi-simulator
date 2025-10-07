# Invoicing ROI Simulator

A lightweight ROI calculator to visualize cost savings and payback when switching from manual to automated invoicing. Includes a React SPA frontend and an Express + SQLite backend with Prisma.

## Quick Start

### Prerequisites
- Node.js 18+

### Install
```bash
npm install --prefix server
npm install --prefix client
```

### Configure DB
Create `server/.env`:
```bash
DATABASE_URL="file:./dev.db"
PORT=4000
```
Then push schema:
```bash
npm run db:push
```

### Run (two terminals)
```bash
npm run dev:server
```
```bash
npm run dev:client
```

Open the app at http://localhost:5173

## API
- POST `/simulate` → compute results
- POST `/scenarios` → save scenario
- GET `/scenarios` → list scenarios
- GET `/scenarios/:id` → get scenario
- DELETE `/scenarios/:id` → delete
- POST `/report/generate` → returns HTML report (requires `email`)

## Inputs
- scenario_name (string)
- monthly_invoice_volume (int)
- num_ap_staff (int)
- avg_hours_per_invoice (number)
- hourly_wage (number)
- error_rate_manual (percent as number, e.g. 0.5)
- error_cost (number)
- time_horizon_months (int)
- one_time_implementation_cost (number, optional)

## Notes
- Internal constants live on the server and bias results in favor of automation.
- Report is currently returned as HTML (previewable and printable to PDF in browser). You can switch to server-side PDF later.
