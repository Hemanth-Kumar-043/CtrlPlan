# [PROJECT_NAME] — Team ZEROTH (HackBites 4.0)

**Theme:** Connectivity — Citizen-to-Government & Public Service Delivery  
**Core Concept:** State-Aware Civic Dependency Orchestrator (Interactive DAG + Live Blocker Re-Routing + Zero-Storage Vision Pre-Flight Auditor)

---

## Quick Start

1. **Install dependencies:**
   ```bash
   npm install
   ```
   *(Tip on macOS venue Wi-Fi if npm hangs on IPv6: `NODE_OPTIONS="--dns-result-order=ipv4first" npm install`)*

2. **Configure environment variables:**
   Copy `.env.local.example` to `.env.local` and fill in your keys:
   ```bash
   cp .env.local.example .env.local
   ```
   - `GEMINI_API_KEY` (server-side only)
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`

3. **Run the Supabase SQL migration:**
   Paste [`supabase/schema.sql`](./supabase/schema.sql) into your Supabase SQL Editor and run it to create `workflows`, `graph_nodes`, and `graph_edges`.

4. **Start the dev server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

---

## Swap Project Name in One Place
Edit `PROJECT_NAME` inside [`src/lib/constants.ts`](./src/lib/constants.ts) — it automatically updates the landing navbar, workspace header, HTML `<title>` metadata, and pre-drafted institutional letters.

---

## Shared Foundation Contract
- [`src/types/graph.ts`](./src/types/graph.ts): Locked `GraphNode`, `GraphEdge`, `AuditResult`, and API request/response interfaces.
- [`public/demo-docs/`](./public/demo-docs/): Bundled realistic test ID PNGs (`Rohan Kumar` Aadhaar vs `Rohan K.` unstamped Hospital Discharge Summary) loadable in 1 click inside the Node Action Drawer.
- **Stage Resilience:** Toggle **Cached Demo / Live AI** in the header anytime for zero-latency stage demos immune to venue Wi-Fi drops.
