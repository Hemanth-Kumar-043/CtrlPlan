# CtrlPlan v2: Handover

Build status: `tsc --noEmit` clean, `next build` passes, API routes smoke-tested with curl.
**Not yet verified in a real browser** (GSAP docking animation, visual polish, camera permission flow). See "First things to test".

---

## 1. What changed

### New files
| File | Purpose |
|---|---|
| `src/components/landing/IntroVideoHero.tsx` | Fullscreen intro video, Skip button, 5 s fallback, GSAP shrink + dock into hero slot, Replay/Mute, floating badges |
| `src/components/landing/LandingSections.tsx` | `CapabilitiesSection` (#capabilities), `PrivacySection` (#privacy), `ClosingCTA`; includes interactive node-unlock preview, document-mismatch graphic, step cards |
| `src/components/layout/Navbar.tsx` | Persistent top nav (hidden on `/workspace/*`) |
| `src/components/dashboard/UserDashboard.tsx` | Logged-in home: quick planner, starter pills, stats strip, My Active Plans grid |
| `src/components/home/HomeSwitcher.tsx` | Client switcher on `/`: guest → `LandingClient`, signed-in → `UserDashboard` |
| `src/lib/dashboard/plans.ts` | Plan listing (Supabase `workflows` + `graph_nodes` merged with a localStorage index), audit counter |
| `src/lib/validation/prompt.ts` | Deterministic "silly input" gate used by the generate route |
| `src/components/chat/WorkflowChatbot.tsx` + `src/app/api/chat/route.ts` | Plan assistant in `/workspace/[id]` (Gemini, with offline fallback) |
| `src/components/audit/CameraCapture.tsx` | Live camera capture modal |
| `public/intro.mp4` | **Placeholder** 5 s branded clip. Replace with your video (same filename) |

### Modified files
| File | Change |
|---|---|
| `src/app/layout.tsx` | Mounts `<Navbar />` |
| `src/app/page.tsx` | Renders `HomeSwitcher` |
| `src/components/landing/LandingClient.tsx` | Old inline header removed. Hero is now two columns with `#hero-video-slot`. Added Capabilities, Privacy, Closing CTA. Live/Sample mode toggle moved into the planner form. `GetStarted` no longer used here |
| `src/components/landing/IntroReveal.tsx` | Added `id="top-hero"` (the dock animation scrolls to the end of this section) |
| `src/components/providers/SmoothScrollProvider.tsx` | Exposes `window.__lenis` so the intro can drive the scroll |
| `src/components/layout/ThemeAndAuthControls.tsx` | Now: Light/Dark toggle + **Log In** + **Sign Up** (or profile pill + **Sign Out**). Shared by Navbar and WorkspaceHeader |
| `src/app/api/graph/generate/route.ts` | Silly-input `400`; Gemini `isValidRequest=false` → `400`; saves `userId` as owner |
| `src/lib/gemini/schemas.ts` | Added `isValidRequest`, `rejectionReason` to the generate schema |
| `src/lib/supabase/client.ts` | `saveWorkflowToSupabase(workflow, ownerId?)` writes `user_id` |
| `src/types/graph.ts` | `GenerateGraphRequest.userId?` |
| `src/components/audit/DocumentAuditorPanel.tsx` | "Use Camera" button, audit counter increment |
| `src/components/workspace/WorkspaceClient.tsx` | Mounts `WorkflowChatbot` |
| `src/app/globals.css` | Autofill / `-webkit-text-fill-color` contrast rules, badge float animation |
| `supabase/schema.sql` | `alter table workflows add column user_id text` + index |

---

## 2. Things the uploaded ZIP did NOT contain (so I added them)

Your spec said "preserve" these, but they were not in `ctrlplan_scroll_reveal.zip`:

- **`-webkit-text-fill-color` autofill fix**: absent from `globals.css`. Added.
- **Silly-input `400` rejection**: absent from the generate route. Added (heuristic + Gemini `isValidRequest`).
- **Live camera capture** in `DocumentAuditorPanel`: absent (upload + samples only). Added.
- **`WorkflowChatbot`**: did not exist. Built from scratch.

If you have a newer version of any of these in another branch, **merge theirs and discard mine**.

Kept as-is: `data-lenis-prevent` on drawer and canvas (also added on the chatbot message list), live `gemini-2.5-flash` generation, `AuthModal.tsx` (untouched).

---

## 3. Setup steps

1. **Intro video**: already replaced with the real clip (`public/intro.mp4`).
2. **Run the SQL migration** (Supabase SQL editor), otherwise "My Active Plans" can't filter by user:
   ```sql
   alter table public.workflows add column if not exists user_id text;
   create index if not exists idx_workflows_user_id on public.workflows(user_id);
   ```
3. `npm install` then `npm run dev`. `.env.local` needs `GEMINI_API_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

---

## 4. How the intro video works (read before changing it)

- One imperative DOM `host` div is rendered into via a React **portal**. Docking = re-parenting that div from `<body>` into `#hero-video-slot`, so the `<video>` never remounts.
- Flow: first visit → fullscreen → `onEnded` / Skip / 5 s fallback → GSAP tweens the host's rect toward the slot's *live* `getBoundingClientRect()` while Lenis scrolls to the end of `#top-hero` → re-parent → loop muted, show Replay/Mute + badges.
- Fallback timer is cancelled once the video fires `playing`; a safety timer (duration + 2.5 s) covers stalls.
- Gate: `sessionStorage["ctrlplan_intro_seen"]`. To re-test: clear it in DevTools.
- Respects `prefers-reduced-motion` (instant dock).

---

## 5. Known limitations / decisions

- **Plan ownership is client-trusted.** RLS policies are still `using (true)` (hackathon setting) and `user_id` comes from the request body. Before real users: tighten RLS to `auth.uid()::text = user_id` and read the user from the server session.
- Without Supabase configured, "My Active Plans" comes from a localStorage index. Preset/demo plans share a fixed id (`demo-hospital-recovery`, …), so creating the same preset twice shows **one** card.
- "Document audits run" is a local counter (audits are deliberately never stored).
- On small phones the two-column hero (text + video) may exceed one screen height inside the sticky reveal. Worth a visual check.
- `GetStarted.tsx` is now unused (replaced by `ClosingCTA`). Safe to delete.
- ESLint has no config file in the project (pre-existing), so `npm run lint` fails regardless of these changes.
- The Navbar is hidden on `/workspace/*`; the workspace keeps its own header.

---

## 6. First things to test (in a browser)

1. Fresh tab on `/` signed out: fullscreen video → Skip → does it fly smoothly into the right-hand hero slot and show badges?
2. Reload: video should already be docked, no intro.
3. Navbar anchors scroll (How It Works / Live Capabilities / Privacy & Security); Log In / Sign Up open the right modal tab.
4. Sign in → `/` becomes the dashboard. Create a plan from the box (Enter) and from each pill; check "Continue Plan →".
5. Type `asdfgh` in the planner → red inline error (HTTP 400).
6. Workspace: chatbot opens; Document Auditor → "Use Camera" prompts for permission and adds a JPG.
7. Both themes (Light/Dark), including browser autofill on the auth form.

---

## 7. v2.1 changes (this round)

| Request | What was done |
|---|---|
| White text on white cell | Root cause: inputs used `focus:bg-white` with no dark counterpart, so in dark mode a focused field turned white while the global rule keeps text light. Added `dark:focus:bg-slate-900` in `LandingClient`, `UserDashboard`, `BlockerModal`; `AuthModal` inputs rewritten with explicit light/dark colours |
| Forgot password | `AuthModal` now has Sign In / Create Account / **Forgot password** / **Set new password** views. `AuthProvider` gained `resetPassword()` (Supabase `resetPasswordForEmail`) and `updatePassword()`; the `PASSWORD_RECOVERY` event opens the "new password" view automatically. Without Supabase keys it shows a "demo mode, no email sent" notice |
| Remove Google sign-in | Removed from the modal and provider; deleted `GoogleIcon.tsx` and the unused `GetStarted.tsx` |
| Chatbot to the right | `WorkflowChatbot` button and panel anchored bottom-right |
| Show/hide password | Eye toggle on every password field |
| Interactive things | New `SceneCard` (`landing/SceneCard.tsx`): illustrated SVG background (`public/scenes/*.svg`), 3D tilt, parallax scene, cursor glow; the frosted overlay lifts on hover so more art shows. Used on step cards, node-unlock preview, document check, privacy cards, preset cards and the How-It-Works visuals. Node preview flashes "Unlocked!" on newly opened steps and shows a completion message. Document check is interactive: **Fix** each mismatch and the risk score counts down to 0 |
| Colourful light mode | `bg-aurora` pastel gradient backdrop; slate-50/100/200 re-tinted lavender in `globals.css` (`@theme`); coloured section bands; translucent glass cards |
| Dark mode | Stays dark with the same layout, plus a subtle coloured aurora (sky / violet / teal / pink). To revert, remove the `.dark .bg-aurora` block in `globals.css` |

Supabase: for the reset email to land back in the app, add your site URL under Authentication > URL Configuration > Redirect URLs.
Verified: `tsc --noEmit` clean, `next build` passes, headless-browser checks of dark-mode input contrast, password toggle, forgot flow, and light/dark screenshots. Not tested: a real Supabase reset email.

**Intro video:** `public/intro.mp4` is now your clip. The original was 4K HEVC (36 MB); it was converted to 1080p H.264 (5.5 MB) so it plays in every browser. Keep the filename if you swap it again.

**Fix: "permission denied for table workflows"** (Supabase 42501). The API roles lacked table privileges. Run the `grant ...` block at the end of `supabase/schema.sql` once in the Supabase SQL editor. The dashboard now logs this as a warning and falls back to locally saved plans instead of showing the error overlay.

**Replay button:** now replays the whole intro (fullscreen with sound, then docks back into the hero slot). Before, it only jumped the looping hero clip back to 0:00, which looked like nothing happened. The hero loop re-mutes itself after docking, and the intro has its own mute button next to Skip.
