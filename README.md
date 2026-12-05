# CtrlPlan

**CtrlPlan** turns complex paperwork, healthcare reimbursements, and relocation checklists into clear, interactive step-by-step action plans with built-in document checking and instant backup steps whenever you hit a roadblock.

---

## Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure environment variables:**
   Copy `.env.local.example` to `.env.local` and add:
   - `GEMINI_API_KEY`
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
3. **Run the database schema in Supabase:**
   Paste [`supabase/schema.sql`](./supabase/schema.sql) into the Supabase SQL Editor and click **Run**.
4. **Start locally:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).
