---
name: transcriptbay-transcribe
description: Extract timestamped transcripts, SRT/VTT subtitles, AI summaries/hooks/translations, and speaker-labeled text from public YouTube, TikTok, Instagram Reels, X, and Facebook URLs using the TranscriptBay Remote MCP Server or REST API. Use whenever the user asks to transcribe a video URL, fetch captions, convert a video link into Markdown/SRT/VTT, analyze a transcript with AI, or check TranscriptBay credit balance and recent transcripts.
---

# TranscriptBay Video Transcription Skill

Extract timestamped transcripts, AI Studio insights, and broadcast-ready subtitles (Markdown, plain text, SRT, VTT, JSON) from public **YouTube**, **TikTok**, **Instagram Reels**, **X**, and **Facebook** URLs via **TranscriptBay**.

## Prerequisites

1. An active **Credit Pack** (from $4.99 one-time), **Creator Pro** ($14.99/mo), or **Studio / Agency** ($39.99/mo) plan on TranscriptBay.
2. An API key generated at `https://transcriptbay.com/settings/apikeys` (prefix: `tb_live_...`).
3. Set the key in your environment (and optionally override the base URL for staging/local testing):

```bash
export TRANSCRIPTBAY_API_KEY="tb_live_your_api_key_here"
# Optional:
# export TRANSCRIPTBAY_BASE_URL="https://transcriptbay.com"
```

Never hardcode or commit `tb_live_...` keys into git repositories.

---

## Option A: Connect via Remote MCP Server (Recommended)

TranscriptBay hosts a stateless **Streamable HTTP MCP Server** (protocol versions `2025-06-18`, `2025-03-26`, and `2024-11-05`) at:

```text
https://transcriptbay.com/api/mcp
```

### Client Configuration (Cursor / Claude Desktop / Claude Code / Antigravity)

```json
{
  "mcpServers": {
    "transcriptbay": {
      "url": "https://transcriptbay.com/api/mcp",
      "headers": {
        "x-api-key": "tb_live_your_api_key_here"
      }
    }
  }
}
```

### Available MCP Tools

| Tool | Purpose | Key Parameters |
| --- | --- | --- |
| `transcribe_video_url` | Transcribe a public YouTube, TikTok, Instagram Reels, X, or Facebook URL | `url` (required), `languageHint`, `requireDiarization`, `confirmAudioFallback`, `format` (`markdown` \| `text` \| `srt` \| `vtt` \| `json`) |
| `get_transcript_job` | Poll an async job (videos >30 min) and retrieve formatted transcript | `jobId` (required), `format` |
| `list_recent_transcripts` | List saved transcripts in the user's workspace | `limit` (1–20, default 10) |
| `get_credit_balance` | Check plan tier, remaining cloud credits, and per-minute rate limits | *(none)* |
| `analyze_transcript` | Run AI Studio analysis (`summary`, `hook`, `rewrite`, `ask`) or bilingual translation (`translate`) | `kind` (required), `jobId` or `segments`, `niche`, `tone`, `targetLanguage`, `question` |

### Available MCP Resources

| URI | MIME Type | Description |
| --- | --- | --- |
| `transcriptbay://skill` | `text/markdown` | Canonical Agent Skill playbook |
| `transcriptbay://account/overview` | `application/json` | Current plan tier, credit balance, active API keys, and rate limits |
| `transcriptbay://transcripts/{jobId}` | `text/markdown` | Completed transcript for a workspace job formatted as Markdown |

### Available MCP Prompts

| Prompt | Arguments | Description |
| --- | --- | --- |
| `transcribe_and_summarize` | `url` (required), `language` (optional) | Transcribe a video link and produce a structured summary with timestamps |
| `extract_subtitles` | `url` (required), `format` (`srt` \| `vtt`, default `srt`) | Extract clean SRT or WebVTT subtitles without modifying timestamps |

---

## Option B: REST API / CLI Workflow

If your agent environment does not attach MCP servers, call the REST API directly (or run `scripts/transcriptbay.mjs`).

Authentication accepts either `x-api-key: tb_live_...` or `Authorization: Bearer tb_live_...`.

### 1. Submit a Video URL

```bash
curl -sS -X POST "https://transcriptbay.com/api/transcript/submit" \
  -H "Content-Type: application/json" \
  -H "x-api-key: $TRANSCRIPTBAY_API_KEY" \
  -d '{
    "mode": "url",
    "url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    "languageHint": "en",
    "requireDiarization": false
  }'
```

Handle the 3 possible responses:

1. **HTTP 200 `status: "completed"`** — Transcript is immediately available in `segments` and `plainText`, along with `jobId`, `recordId`, `title`, `language`, `durationSec`, and `billedMinutes`.
2. **HTTP 200 `status: "confirmation_required"`** — Native captions were unavailable (or `requireDiarization: true` was requested). The 10-credit caption fee is refunded automatically and the payload includes `standardCredits`, `speakerCredits`, and `billedMinutes`. Confirm the credit cost with the user (or proceed if pre-approved) and re-submit with `"confirmAudioFallback": true`.
3. **HTTP 202 `status: "queued" | "transcribing"`** — Long videos (>30 min) run asynchronously. Poll `GET https://transcriptbay.com/api/transcript/status/<jobId>` every 5–10 seconds until `status === "completed"` or `"failed"`.

### 2. Poll Job Status or Fetch Formatted Subtitles

```bash
# JSON payload (nested `record` object when completed)
curl -sS "https://transcriptbay.com/api/transcript/status/<jobId>" \
  -H "x-api-key: $TRANSCRIPTBAY_API_KEY"

# Direct formatted output (markdown | text | srt | vtt | json)
curl -sS "https://transcriptbay.com/api/transcript/status/<jobId>?format=srt" \
  -H "x-api-key: $TRANSCRIPTBAY_API_KEY"
```

When reading the JSON response with `status === "completed"`, read transcript content from the nested `record` object:
- `record.recordId`
- `record.title`
- `record.language`
- `record.wordCount`
- `record.segments` (`Array<{ startSec, endSec, text, speaker? }>`)
- `record.plainText`

### 3. List Recent Workspace Transcripts & Check Account Balance

```bash
# List recent saved transcripts (limit 1–50, default 10)
curl -sS "https://transcriptbay.com/api/transcript/list?limit=10" \
  -H "x-api-key: $TRANSCRIPTBAY_API_KEY"

# Check plan tier, credit balance, active API keys, and rate limits
curl -sS "https://transcriptbay.com/api/settings/api-access" \
  -H "x-api-key: $TRANSCRIPTBAY_API_KEY"
```

### 4. Run AI Studio Analysis or Bilingual Translation

```bash
curl -sS -X POST "https://transcriptbay.com/api/transcript/analyze" \
  -H "Content-Type: application/json" \
  -H "x-api-key: $TRANSCRIPTBAY_API_KEY" \
  -d '{
    "kind": "summary",
    "recordId": "<recordId>",
    "title": "Sample Video",
    "segments": [
      { "startSec": 0, "endSec": 5, "text": "Welcome back everyone." }
    ]
  }'
```

---

## Helper CLI Script (Optional)

If you installed the full skill directory (`skills/transcriptbay-transcribe/`), you can invoke the zero-dependency Node.js 20+ helper (respects `TRANSCRIPTBAY_API_KEY` and optional `TRANSCRIPTBAY_BASE_URL`):

```bash
# Transcribe a URL to Markdown (auto-polls async jobs with --poll)
node scripts/transcriptbay.mjs transcribe "https://www.youtube.com/watch?v=dQw4w9WgXcQ" --format=markdown --poll

# Approve cloud audio fallback & speaker labels up front
node scripts/transcriptbay.mjs transcribe "https://www.youtube.com/watch?v=..." --speakers --confirm-audio --format=srt --poll

# Check an existing job in any format (markdown | text | srt | vtt | json)
node scripts/transcriptbay.mjs status <jobId> --format=vtt

# List recent transcripts saved in your workspace
node scripts/transcriptbay.mjs recent --limit=5

# Run AI analysis or translation on a saved job via MCP
node scripts/transcriptbay.mjs analyze --job=<jobId> --kind=summary

# Inspect remaining credits & rate limits via MCP
node scripts/transcriptbay.mjs balance

# Verify Remote MCP handshake, tools, resources, and prompts
node scripts/transcriptbay.mjs mcp-ping
```

---

## Credit Pricing & Rate Limits

- **Public Link Native Captions**: **10 credits / link** flat (refunded automatically if captions do not exist).
- **Cloud Audio Fallback (Fast Cloud)**: **2 credits / min** (3-minute minimum floor = 6 credits).
- **Speaker Diarization (Label Speakers / Deepgram Nova-3)**: **6 credits / min** (3-minute minimum floor = 18 credits).
- **AI Studio Analysis (`summary`, `hook`, `rewrite`, `ask`)**: **5 credits per 15,000 chars** (max 40 credits; cached results free).
- **AI Bilingual Translation (`translate`)**: **5 credits per 2,000 chars** (cached results free).
- **Rate Limits**:
  - **Credit Pack (from $4.99)**: 15 submit/min · 60 status/min · 30 MCP/min · 15 AI/min (up to 2 active keys).
  - **Creator Pro**: 30 submit/min · 120 status/min · 60 MCP/min · 30 AI/min (up to 5 active keys).
  - **Studio / Agency**: 120 submit/min · 300 status/min · 180 MCP/min · 90 AI/min (up to 20 active keys).

## Error Handling Guide for Agents

- **401 `INVALID_API_KEY`**: API key is missing, malformed, revoked, or expired. Ask the user to verify `TRANSCRIPTBAY_API_KEY` or generate a new key at `https://transcriptbay.com/settings/apikeys`.
- **402 `INSUFFICIENT_CREDITS`**: Cloud credit balance is too low. Report `details.requiredMinutes` and `details.availableMinutes` and direct the user to `https://transcriptbay.com/pricing`.
- **403 `API_PLAN_REQUIRED`**: Account is on Free with no active Credit Pack. API/MCP access requires a Credit Pack (from $4.99), Creator Pro, or Studio / Agency (`https://transcriptbay.com/pricing`).
- **429 `RATE_LIMITED`**: Wait `Retry-After` seconds before retrying.
