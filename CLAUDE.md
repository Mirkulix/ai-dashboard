# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

AI Dashboard (SWARM OS) — a full-stack web application for managing AI agent swarms and monitoring multi-provider LLM usage. Visual node-based workflow builder for orchestrating AI agents across providers (OpenAI, Google Gemini, ZAI/GLM, MiniMax, Moonshot).

## Architecture

**Monorepo with two workspaces:**

- `frontend/` — React 19 + TypeScript SPA built with Vite 7. Uses ReactFlow (`@xyflow/react`) for DAG-based visual workflow editor and Recharts for analytics dashboards. Glass morphism dark UI theme.
- `backend/` — Express 5 (CommonJS) server with SQLite database. Handles multi-provider LLM calls, browser automation (Playwright), Telegram approval workflows, knowledge ingestion (PDF/text), and a Python bridge to Cognee AI memory system.

**Data flow:** Frontend (port 5173) → REST API → Backend (port 4444) → LLM providers / SQLite / Telegram

**Database tables:** workspaces, shared_memory, analytics, knowledge (all in `backend/swarm_os.db`)

## Development Commands

### Frontend (`cd frontend`)
```bash
npm run dev       # Vite dev server on port 5173
npm run build     # TypeScript check + Vite production build
npm run lint      # ESLint 9 (flat config)
npm run preview   # Preview production build
```

### Backend (`cd backend`)
```bash
node server.js    # Express server on 127.0.0.1:4444
```

### E2E Test (from root)
```bash
node test.js      # Puppeteer test — requires frontend running on port 5173
```

No unit test framework is configured. Backend package.json has no test script.

## Key Frontend Files

- `src/App.tsx` — Main dashboard with dual-tab interface (Dashboard / Flow Builder)
- `src/FlowBuilder.tsx` — ReactFlow-based node editor, defines flow logic and execution
- `src/AgentNode.tsx` — AI Agent node component
- `src/ExtraNodes.tsx` — All other node types (Tool, Condition, Terminal, Browser, Search, Memory, Cognee, Consensus, Human, Architect)

**Node types** have status tracking: idle → thinking → done / error. Each node uses ReactFlow Handle components for input/output connections.

## Key Backend Files

- `server.js` — Single-file Express app with all routes and logic
- `cognee_bridge.py` — Python bridge to Cognee AI memory system

## API Endpoints

- `/api/workspaces` — CRUD for workspaces (save/load flow configurations)
- `/api/models/list` — List available models per provider
- `/api/swarm/execute_agent` — Run LLM agent on a provider
- `/api/swarm/execute_browser` — Playwright browser automation
- `/api/swarm/execute_terminal` — Execute code in terminal
- `/api/swarm/execute_search` — Web search via scraping
- `/api/swarm/execute_consensus` — Multi-provider consensus voting
- `/api/swarm/pause` — Pause for Telegram approval
- `/api/knowledge/ingest` — File upload + ingestion (Multer + pdf-parse)
- `/api/analytics/stats` — Usage/cost statistics

## Conventions

- Frontend: functional React components with hooks, inline CSS style objects, PascalCase components, camelCase variables
- Backend: CommonJS (`require`/`module.exports`), async/await, JSON request/response
- CSS variables defined in `App.css` root (--primary, --success, --warning, --danger, --bg-base: #0f172a)
- Provider cost tracking via COST_MAP in server.js (input/output token prices per model)
- Environment config: API keys loaded from `~/.openclaw/.env` via dotenv
