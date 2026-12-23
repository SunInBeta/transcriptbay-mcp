# TranscriptBay Remote MCP Server & Agent Skill

[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-suninbeta-transcriptbay-mcp-9130f328/badge.svg)](https://www.tensorblock.co/mcp/servers/github-suninbeta-transcriptbay-mcp-9130f328)

[![TranscriptBay MCP connector](https://glama.ai/mcp/connectors/com.transcriptbay/transcript-bay/badges/score.svg)](https://glama.ai/mcp/connectors/com.transcriptbay/transcript-bay)

Connect **Claude Code**, **Cursor**, **Claude Desktop**, **Codex**, or **Antigravity** to [TranscriptBay](https://transcriptbay.com) for timestamped video transcription, broadcast-ready subtitles (`SRT` / `VTT` / `Markdown` / `JSON`), AI Studio analysis, and bilingual subtitle translation.

- **Website**: [https://transcriptbay.com](https://transcriptbay.com)
- **Remote MCP Endpoint (Streamable HTTP)**: `https://transcriptbay.com/api/mcp`
- **Protocol Versions**: `2025-06-18`, `2025-03-26`, `2024-11-05`
- **Agent Skill Manifest**: [https://transcriptbay.com/skill.md](https://transcriptbay.com/skill.md)
- **API & MCP Docs**: [https://transcriptbay.com/api-docs](https://transcriptbay.com/api-docs)
- **`llms.txt`**: [https://transcriptbay.com/llms.txt](https://transcriptbay.com/llms.txt)
- **No Monthly Subscription Required**: Unlocks on any **Pay-Once Credit Pack** (starting at **$4.99 / 500 credits**, valid 12 months), Creator Pro (`$14.99/mo`), or Studio / Agency (`$39.99/mo`).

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

### Tools (5)

| Tool | Purpose | Key Parameters |
| --- | --- | --- |
| `transcribe_video_url` | Extract a timestamped transcript from public **YouTube**, **TikTok**, **Instagram Reels**, **X**, or **Facebook** URLs. Uses native captions first (`10 credits/link`, auto-refunded if unavailable) and quotes cloud audio fallback unless `confirmAudioFallback=true`. | `url` (required), `languageHint`, `requireDiarization`, `confirmAudioFallback`, `format` (`markdown` \| `text` \| `srt` \| `vtt` \| `json`) |
| `get_transcript_job` | Poll an async transcription job (`>30 min`) and retrieve the formatted transcript once completed. | `jobId` (required), `format` |
| `list_recent_transcripts` | List recently completed transcripts saved in the authenticated workspace. | `limit` (1–20, default `10`) |
| `get_credit_balance` | Inspect plan tier, remaining cloud credits, active API keys, and per-minute API/MCP rate limits. | *(none)* |
| `analyze_transcript` | Run AI Studio analysis (`summary`, `hook`, `rewrite`, `ask`) or bilingual translation (`translate`). Cached results cost `0` credits. | `kind` (required), `jobId` or `segments`, `niche`, `tone`, `targetLanguage`, `question` |

### Resources (2 + 1 Template)

| URI | MIME Type | Description |
| --- | --- | --- |
| `transcriptbay://skill` | `text/markdown` | Canonical Agent Skill playbook |
| `transcriptbay://account/overview` | `application/json` | Current plan tier, credit balance, active API keys, and rate limits |
| `transcriptbay://transcripts/{jobId}` | `text/markdown` | Completed transcript by Job ID formatted as Markdown |

### Prompts (2)

| Prompt | Arguments | Description |
| --- | --- | --- |
| `transcribe_and_summarize` | `url` (required), `language` (optional) | Transcribe a video link and produce a structured summary with key timestamps |
| `extract_subtitles` | `url` (required), `format` (`srt` \| `vtt`, default `srt`) | Extract clean broadcast-ready SRT or WebVTT subtitles |

---

## Agent Skill & Zero-Dependency CLI

This repository also ships the installable Agent Skill (`skills/transcriptbay-transcribe/SKILL.md`) and a zero-dependency Node.js 20+ helper (`skills/transcriptbay-transcribe/scripts/transcriptbay.mjs`):

```bash
export TRANSCRIPTBAY_API_KEY="tb_live_your_api_key_here"

# Transcribe a video URL to Markdown (auto-polls async jobs with --poll)
node skills/transcriptbay-transcribe/scripts/transcriptbay.mjs transcribe "https://www.youtube.com/watch?v=dQw4w9WgXcQ" --format markdown --poll

# Check remaining credits & rate limits via MCP
node skills/transcriptbay-transcribe/scripts/transcriptbay.mjs balance

# Verify MCP handshake & tool list
node skills/transcriptbay-transcribe/scripts/transcriptbay.mjs mcp-ping
```

---

## Pricing & Privacy

- **Free Forever On-Device Web App**: Local MP4/MOV/WebM/MKV/MP3/M4A/WAV/OGG/Opus files (`≤300 MB` desktop / `≤120 MB` mobile) run 100% inside the browser with **0 bytes uploaded** and no sign-up required.
- **Large Mobile & Cloud Files**: Upload up to **1 GB / 3 hours** (great for 500 MB+ iPhone `.mp4`/`.mov` videos). Temporary uploads are actively deleted after transcription (60-minute hard purge) and never used to train AI models.
- **Public Link Native Captions**: `10 credits / link` flat (auto-refunded if unavailable).
- **Cloud Audio Fallback (Fast Cloud)**: `2 credits / min` (`3-minute` minimum floor).
- **Speaker Diarization (Deepgram Nova-3)**: `6 credits / min` (`3-minute` minimum floor).
- **One-Time Credit Packs**: Starter `$4.99 / 500 credits`, Value `$9.99 / 1,200 credits` (valid 12 months, zero auto-renewal).

## Links

- Web App: [https://transcriptbay.com](https://transcriptbay.com)
- Security & Privacy: [https://transcriptbay.com/security](https://transcriptbay.com/security)
- Support: `support@transcriptbay.com`
- X: [@SunInBeta](https://x.com/SunInBeta)
- YouTube: [@SunInBeta](https://www.youtube.com/@SunInBeta)

## License

MIT © 2026 [SunInBeta](https://github.com/SunInBeta) / [TranscriptBay](https://transcriptbay.com)
