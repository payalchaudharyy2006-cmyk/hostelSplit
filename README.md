# HostelSplit

Initial project setup for **HostelSplit** with a React + Vite frontend and a Node.js + Express backend.

> Note: This repository currently contains only the base scaffolding and a backend health-check API. Application features (authentication, expense splitting, database, etc.) are not implemented yet.

## Project Structure

```text
hostelsplit/
├── frontend/               # React.js + Vite client
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── App.jsx
│       ├── index.css
│       └── main.jsx
├── backend/                # Node.js + Express server
│   ├── .env.example
│   ├── package.json
│   └── src/
│       └── server.js
├── .gitignore
└── README.md
```

## Prerequisites

- [Node.js](https://nodejs.org/) (v18+ recommended; project initialized with Node `v24.12.0`)
- npm (bundled with Node.js)

## Getting Started

### 1. Backend (Express)

```bash
cd backend
npm install
npm run dev
```

- Default URL: `http://localhost:5000`
- Production start: `npm start`
- Optional configuration: copy `backend/.env.example` to `backend/.env` to override `PORT`.

#### Health Check Endpoint

- **Method:** `GET`
- **URL:** `http://localhost:5000/api/health`
- **Example Response:**

```json
{
  "status": "ok",
  "service": "hostelsplit-backend",
  "timestamp": "2026-12-22T15:30:00.000Z"
}
```

### 2. Frontend (React + Vite)

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

- Default URL: `http://localhost:5173`
- Build for production: `npm run build`
- Preview production build: `npm run preview`
