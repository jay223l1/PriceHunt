# PriceHunt — Smart Product Price Comparison & Tracking Platform

PriceHunt is a full-stack MERN application (`MongoDB`, `Express.js`, `React`, `Node.js`) that collects live product listings from **Amazon.in** and **Flipkart.com** via **Playwright**, filters irrelevant accessories and outliers, matches exact hardware specifications across stores, tracks 7-day and 30-day price history charts, detects price-graph deals, and dispatches **JWT-authenticated** email price alerts.

## Project Structure

- `client/` — React 19 + Vite frontend (`App.jsx`, `ProductDetailPage.jsx`, `PriceHistoryChart.jsx`, `DealsPage.jsx`, `AuthModal.jsx`, `ProfileModal.jsx`, `SetAlertModal.jsx`, `specMatcher.js`).
- `server/` — Express 5 + Node.js backend, Playwright scrapers (`amazonScraper.js`, `flipkartScraper.js`), `filterEngine.js`, Mongoose models (`models/`), REST routes (`routes/`), JWT auth middleware (`middleware/auth.js`), and utilities (`dealAnalyzer.js`, `alertChecker.js`, `emailService.js`).
- `report/` — Project report documents, architecture/UML/DFD/ER diagrams PDF, and UI screenshots.
- `scratch/` — Supporting diagram/report generation scripts and scraper verification utilities.

## Setup & Local Development

### Prerequisites
- Node.js (v18+)
- MongoDB running locally on `mongodb://127.0.0.1:27017`
- Playwright Chromium browser (`npx playwright install chromium` inside `server/`)

### 1. Backend (`server/`)
```bash
cd server
npm install
cp .env.example .env
# Edit .env with your MongoDB URI, JWT_SECRET, and optional SMTP credentials
npm run dev
```

### 2. Frontend (`client/`)
```bash
cd client
npm install
npm run dev
```

The React UI runs on `http://localhost:5173` and communicates with the Express API on `http://localhost:5000`.
