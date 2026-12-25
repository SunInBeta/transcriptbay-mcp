# TranscriptBay Remote MCP Server & Agent Skill

[![TranscriptBay MCP connector](https://glama.ai/mcp/connectors/com.transcriptbay/transcript-bay/badges/score.svg)](https://glama.ai/mcp/connectors/com.transcriptbay/transcript-bay)
[![Listed on AllMCPs](https://allmcps.com/api/badge/transcriptbay-mcp)](https://allmcps.com/mcp/transcriptbay-mcp)

Connect **Claude Code**, **Cursor**, **Claude Desktop**, **Codex**, or **Antigravity** to [TranscriptBay](https://transcriptbay.com) for timestamped video transcription, broadcast-ready subtitles (`SRT` / `VTT` / `Markdown` / `JSON`), creator batch Hook breakdowns, AI Studio analysis, and bilingual subtitle translation.

- **Website**: [https://transcriptbay.com](https://transcriptbay.com)
- **Remote MCP Endpoint (Streamable HTTP)**: `https://transcriptbay.com/api/mcp`
- **Protocol Versions**: `2025-06-18`, `2025-03-26`, `2024-11-05`
- **Agent Skill Manifest**: [https://transcriptbay.com/skill.md](https://transcriptbay.com/skill.md)
- **API & MCP Docs**: [https://transcriptbay.com/api-docs](https://transcriptbay.com/api-docs)
- **`llms.txt`**: [https://transcriptbay.com/llms.txt](https://transcriptbay.com/llms.txt)
- **Access & Plan**: REST API, Remote MCP, and Agent Skill are included exclusively with **Studio & API** (`$39.99/mo` or `$359.88/yr` — `$29.99/mo` billed yearly), including up to 20 API keys, `50 hrs/mo` API cloud ASR, and `1,000` API link extractions/mo.

---

## Quick Setup

Generate an API key (`tb_live_...`) at [https://transcriptbay.com/settings/apikeys](https://transcriptbay.com/settings/apikeys). Authentication accepts either `x-api-key: tb_live_...` or `Authorization: Bearer tb_live_...`.

### Cursor / Claude Desktop / Antigravity (`mcp.json`)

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

### Claude Code

```bash
claude mcp add --transport http transcriptbay https://transcriptbay.com/api/mcp \
  --header "x-api-key: tb_live_your_api_key_here"
```

### Endpoint Discovery (No Key Required)

```bash
curl -sS https://transcriptbay.com/api/mcp | jq .
```

---

## Capabilities

### Tools (6)

| Tool | Purpose | Key Parameters |
| --- | --- | --- |
| `transcribe_video_url` | Extract a timestamped transcript from public **YouTube**, **TikTok**, **Instagram Reels**, **X**, or **Facebook** URLs. Uses native captions first and offers two-step cloud audio fallback (`confirmAudioFallback=true`) when captions are unavailable. | `url` (required), `languageHint`, `requireDiarization`, `confirmAudioFallback`, `format` (`markdown` \| `text` \| `srt` \| `vtt` \| `json`) |
| `batch_extract_transcripts` | Batch-extract transcripts and 0–5s opening hooks from up to 10 public short-form video URLs (Reels, TikTok, Shorts). | `urls` (required, array up to 10), `format` |
| `get_transcript_job` | Poll an async transcription job (`>30 min`) and retrieve the formatted transcript once completed. | `jobId` (required), `format` |
| `list_recent_transcripts` | List recently completed transcripts saved in the authenticated workspace. | `limit` (1–20, default `10`) |
| `get_credit_balance` | Inspect plan tier, remaining cloud allowances, active API keys, and per-minute API/MCP rate limits. | *(none)* |
| `analyze_transcript` | Run AI Studio analysis (`summary`, `hook`, `rewrite`, `mind_map`, `ask`) or bilingual translation (`translate`). Cached results reopen free. | `kind` (required), `jobId` or `segments`, `niche`, `tone`, `targetLanguage`, `question` |

### Resources (2 + 1 Template)

| URI | MIME Type | Description |
| --- | --- | --- |
| `transcriptbay://skill` | `text/markdown` | Canonical Agent Skill playbook |
| `transcriptbay://account/overview` | `application/json` | Current plan tier, allowance summary, active API keys, and rate limits |
| `transcriptbay://transcripts/{jobId}` | `text/markdown` | Completed transcript by Job ID formatted as Markdown |

### Prompts (3)

| Prompt | Arguments | Description |
| --- | --- | --- |
| `transcribe_and_summarize` | `url` (required), `language` (optional) | Transcribe a video link and produce a structured summary with key timestamps |
| `extract_subtitles` | `url` (required), `format` (`srt` \| `vtt`, default `srt`) | Extract clean broadcast-ready SRT or WebVTT subtitles |
| `batch_analyze_creator_hooks` | `urls` (required), `niche` (optional) | Batch-extract short-form video links and compare 0–5s opening hooks |

---

## Agent Skill & Zero-Dependency CLI

This repository also ships the installable Agent Skill (`skills/transcriptbay-transcribe/SKILL.md`) and a zero-dependency Node.js 20+ helper (`skills/transcriptbay-transcribe/scripts/transcriptbay.mjs`):

```bash
export TRANSCRIPTBAY_API_KEY="tb_live_your_api_key_here"

# Transcribe a video URL to Markdown (auto-polls async jobs with --poll)
node skills/transcriptbay-transcribe/scripts/transcriptbay.mjs transcribe "https://www.youtube.com/watch?v=dQw4w9WgXcQ" --format markdown --poll

# Check remaining allowances & rate limits via MCP
node skills/transcriptbay-transcribe/scripts/transcriptbay.mjs balance

# Verify MCP handshake & tool list
node skills/transcriptbay-transcribe/scripts/transcriptbay.mjs mcp-ping
```

---

## Pricing & Privacy (v4.0)

- **Free Forever On-Device Web App (`$0`)**: Local MP4/MOV/WebM/MKV/MP3/M4A/WAV/OGG/Opus files (`≤300 MB` desktop / `≤120 MB` mobile) run 100% inside the browser with **0 bytes uploaded** and no sign-up required, plus **2 free new public video links/day** (cached links free & unlimited) and 12 free export formats.
- **7-Day Welcome Pass (Verified Sign-Up)**: `30 min` Fast Cloud + `10 min` Deepgram Speaker Labels + `3` AI Studio / Bilingual `.SRT` runs free.
- **10-Hour Pack (`$9.99` one-time, valid 12 months)**: `10 hrs` Fast Cloud (or `100` public links at `6 min/link`) + `2 hrs` Label Speakers + AI Studio & Bilingual `.SRT`. Web only, zero auto-renewal.
- **Unlimited (`$19.99/mo` or `$119.88/yr` — `$9.99/mo`, save 50%)**: Unlimited Web Fast Cloud (`≤3 hrs / 1 GB`), unlimited public links, unlimited AI Studio & Bilingual `.SRT`, plus `10 hrs/mo` Label Speakers. Web only.
- **Studio & API (`$39.99/mo` or `$359.88/yr` — `$29.99/mo`, save 25%)**: Everything in Unlimited (Web) + `30 hrs/mo` Label Speakers + **REST API, Remote MCP (`/api/mcp`) & Agent Skill** (`50 hrs/mo` API ASR + `1,000` API link extractions/mo).
- **Zero AI Training & Auto-Purge**: Temporary cloud uploads are deleted immediately after processing (hard 60-minute Cloudflare R2 purge) and never used to train AI models.

## Links

- Web App: [https://transcriptbay.com](https://transcriptbay.com)
- Pricing: [https://transcriptbay.com/pricing](https://transcriptbay.com/pricing)
- Security & Privacy: [https://transcriptbay.com/security](https://transcriptbay.com/security)
- Support: `support@transcriptbay.com`
- X: [@SunInBeta](https://x.com/SunInBeta)
- YouTube: [@SunInBeta](https://www.youtube.com/@SunInBeta)

## License

MIT © 2026 [SunInBeta](https://github.com/SunInBeta) / [TranscriptBay](https://transcriptbay.com)