# Voxdeskk — AI Voice Agent Studio & Calling Platform

Voxdeskk is a Next.js full-stack platform for building, testing, and running real-time AI voice agents, live embeddable previews, outbound/batch calling campaigns, session transcripts, and analytics.

## Key Features & Routes

- **Home & Scenario Library (`/`, `/library`, `/library/[slug]`, `/collections/[slug]`):** Browse, filter, remix, and launch voice AI scenarios.
- **Scenario Studio (`/studio`, `/library/edit/[id]`):** Configure scenario prompts, persona details, `Form` / `YAML` / `Preview` modes, voice presets, spoken & transcription languages (including English and Hindi), and live interactive preview via `MinimalEmbedPreview`.
- **AI Scenario Agent (`/api/scenario-agent/stream`):** Paste a campaign script or describe a topic to auto-draft and sync studio fields.
- **Realtime Voice Preview (`/embed/minimal/[id]`, `/api/realtime/session`):** Hands-free voice capture (`AudioWorklet`), barge-in interruption, streaming AI replies (Gemini 2.5 Flash, OpenAI GPT-4o / WebRTC Realtime, or local Ollama fallback), and live self-learning corrections (`/api/learning`).
- **Batch Calling & Channels (`/batch-calls`, `/channels`, `/api/v1/sip/batch`):** Configure and dispatch batch outbound phone campaigns.
- **Sessions, Analytics & Copilot (`/sessions`, `/analytics`, `/copilot`, `/workspace`, `/settings`):** Review call logs, evaluations (`/api/sessions/[id]/evaluate`), real-time metrics (`/api/v1/analytics`), and workspace provider settings (`/api/settings/providers`).

## Tech Stack

- **Frontend / Backend:** Next.js `16.5.3` (App Router, Turbopack), React `19.3.1`, TypeScript `5`, Tailwind CSS `4.3.3`, `lucide-react`
- **Local Python Speech Workers:** `scripts/stt_worker.py` (Faster-Whisper STT) & `scripts/tts_worker.py` (Edge Neural TTS)
- **Persistence:** Local JSON store auto-seeded on first run at `data/voxdeskk-store.json` (excluded from Git via `.gitignore` so API keys and session records stay private)

## Getting Started

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Run in development mode:**
   ```bash
   npm run dev
   ```
   Or build and run the production server:
   ```bash
   npm run build
   npm run start
   ```

3. **Open in browser:**
   Navigate to `http://localhost:3000`.

4. **Configure AI & Voice Providers (`/settings` or environment variables):**
   You can configure keys in the UI at `/settings` (`Preferred AI Brain Mode`) or via `.env.local`:
   - `GEMINI_API_KEY` — Google Gemini (`gemini-2.5-flash`)
   - `OPENAI_API_KEY` — OpenAI GPT-4o / Realtime WebRTC / Whisper / TTS
   - `DEEPGRAM_API_KEY` — Deepgram Nova-2 STT
   - `CARTESIA_API_KEY` / `CARTESIA_VOICE_ID` — Cartesia Sonic TTS
   - `ELEVENLABS_API_KEY` / `ELEVENLABS_VOICE_ID` — ElevenLabs TTS

## Scripts

- `npm run dev` — Start Next.js development server
- `npm run build` — Create production build
- `npm run start` — Start production server
- `npm run lint` — Run ESLint
