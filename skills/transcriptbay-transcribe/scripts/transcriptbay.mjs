#!/usr/bin/env node
/**
 * Zero-dependency Node.js 20+ CLI helper for the TranscriptBay Agent Skill.
 *
 * Usage:
 *   TRANSCRIPTBAY_API_KEY=tb_live_... node scripts/transcriptbay.mjs transcribe <url> [--lang en] [--speakers] [--confirm-audio] [--format markdown|text|srt|vtt|json] [--poll]
 *   TRANSCRIPTBAY_API_KEY=tb_live_... node scripts/transcriptbay.mjs status <jobId> [--format markdown|text|srt|vtt|json]
 *   TRANSCRIPTBAY_API_KEY=tb_live_... node scripts/transcriptbay.mjs recent [--limit 10]
 *   TRANSCRIPTBAY_API_KEY=tb_live_... node scripts/transcriptbay.mjs balance
 *   TRANSCRIPTBAY_API_KEY=tb_live_... node scripts/transcriptbay.mjs analyze --job <jobId> --kind summary|hook|rewrite|translate|ask [--lang Japanese] [--question "..."] [--niche "..."] [--tone "..."]
 *   TRANSCRIPTBAY_API_KEY=tb_live_... node scripts/transcriptbay.mjs mcp-ping
 */

const API_KEY = (process.env.TRANSCRIPTBAY_API_KEY || '').trim();

function redactSecret(text) {
  const str = String(text ?? '');
  if (!API_KEY) return str;
  return str.split(API_KEY).join('[REDACTED]');
}

function fail(message, code = 1) {
  process.stderr.write(`Error: ${redactSecret(message)}\n`);
  process.exit(code);
}

function validateBaseUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    fail(
      `Invalid TRANSCRIPTBAY_BASE_URL: "${rawUrl}". Use https://transcriptbay.com or http://localhost:<port>.`
    );
  }
  const host = parsed.hostname.toLowerCase();
  const isLoopback =
    host === 'localhost' || host === '127.0.0.1' || host === '::1';
  if (parsed.protocol === 'https:') {
    return parsed.origin;
  }
  if (parsed.protocol === 'http:' && isLoopback) {
    return parsed.origin;
  }
  fail(
    `Insecure TRANSCRIPTBAY_BASE_URL protocol/host (${parsed.protocol}//${host}). HTTPS is required for non-loopback endpoints to protect your API key.`
  );
}

const BASE_URL = validateBaseUrl(
  process.env.TRANSCRIPTBAY_BASE_URL || 'https://transcriptbay.com'
);

function requireApiKey() {
  if (!API_KEY) {
    fail(
      'Missing TRANSCRIPTBAY_API_KEY environment variable. Create a key at https://transcriptbay.com/settings/apikeys'
    );
  }
}

function parseFlags(argv) {
  const positionals = [];
  const flags = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith('--')) {
      positionals.push(token);
      continue;
    }
    const raw = token.slice(2);
    const eqIndex = raw.indexOf('=');
    if (eqIndex !== -1) {
      const key = raw.slice(0, eqIndex);
      const value = raw.slice(eqIndex + 1);
      flags[key] = value === '' ? true : value;
      continue;
    }
    const next = argv[i + 1];
    if (next !== undefined && !next.startsWith('--')) {
      flags[raw] = next;
      i += 1;
    } else {
      flags[raw] = true;
    }
  }
  return { positionals, flags };
}

function formatShortTs(sec) {
  const safe = Math.max(0, Math.floor(Number(sec) || 0));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

function formatSrtTs(sec) {
  const safeMs = Math.max(0, Math.round((Number(sec) || 0) * 1000));
  const h = Math.floor(safeMs / 3_600_000);
  const m = Math.floor((safeMs % 3_600_000) / 60_000);
  const s = Math.floor((safeMs % 60_000) / 1000);
  const ms = safeMs % 1000;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

function renderTranscript(
  format,
  { title, language, platform, segments, plainText, raw }
) {
  const list = Array.isArray(segments) ? segments : [];
  switch (format) {
    case 'json':
      return JSON.stringify(raw, null, 2);
    case 'srt':
      return list
        .map((seg, idx) => {
          const end = seg.endSec > seg.startSec ? seg.endSec : seg.startSec + 2;
          const prefix = seg.speaker ? `[${seg.speaker}] ` : '';
          return `${idx + 1}\n${formatSrtTs(seg.startSec)} --> ${formatSrtTs(end)}\n${prefix}${seg.text}`;
        })
        .join('\n\n');
    case 'vtt': {
      const cues = list
        .map((seg) => {
          const end = seg.endSec > seg.startSec ? seg.endSec : seg.startSec + 2;
          const text = seg.speaker ? `<v ${seg.speaker}>${seg.text}` : seg.text;
          return `${formatSrtTs(seg.startSec).replace(',', '.')} --> ${formatSrtTs(end).replace(',', '.')}\n${text}`;
        })
        .join('\n\n');
      return `WEBVTT\n\n${cues}`;
    }
    case 'text':
      if (list.length === 0) return plainText || '';
      return list
        .map((seg) => {
          const speaker = seg.speaker ? `${seg.speaker}: ` : '';
          return `[${formatShortTs(seg.startSec)}] ${speaker}${seg.text}`;
        })
        .join('\n');
    default: {
      const lines = [
        `# ${title || 'Transcript'}`,
        '',
        ...(platform ? [`- **Platform**: ${platform}`] : []),
        ...(language ? [`- **Language**: ${language}`] : []),
        '',
        '## Transcript',
        '',
        ...list.map((seg) => {
          const speaker = seg.speaker ? ` **${seg.speaker}:**` : '';
          return `- \`${formatShortTs(seg.startSec)}\`${speaker} ${seg.text}`;
        }),
      ];
      return lines.join('\n');
    }
  }
}

async function apiJson(path, init = {}) {
  requireApiKey();
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    signal: init.signal || AbortSignal.timeout(60_000),
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': API_KEY,
      ...(init.headers || {}),
    },
  });
  if (res.status === 204) {
    return null;
  }
  const text = await res.text();
  if (!text && res.status === 202) {
    return null;
  }
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { raw: text };
  }
  if (!res.ok) {
    const code = data?.code || data?.error?.data?.code || `HTTP_${res.status}`;
    const msg = data?.message || data?.error?.message || res.statusText;
    fail(`[${code}] (${res.status}) ${msg}`);
  }
  return data;
}

async function callMcp(method, params = {}) {
  const payload = await apiJson('/api/mcp', {
    method: 'POST',
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: Date.now(),
      method,
      params,
    }),
  });
  if (payload?.error) {
    fail(`[MCP ${payload.error.code}] ${payload.error.message}`);
  }
  return payload?.result;
}

async function sleep(ms) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function cmdTranscribe(positionals, flags) {
  const url = positionals[0];
  if (!url) {
    fail(
      'Usage: transcriptbay.mjs transcribe <url> [--lang en] [--speakers] [--confirm-audio] [--format markdown|text|srt|vtt|json] [--poll]'
    );
  }
  const format = typeof flags.format === 'string' ? flags.format : 'markdown';
  const body = {
    mode: 'url',
    url,
    ...(typeof flags.lang === 'string' ? { languageHint: flags.lang } : {}),
    ...(flags.speakers ? { requireDiarization: true } : {}),
    ...(flags['confirm-audio'] ? { confirmAudioFallback: true } : {}),
    ...(flags.sample ? { isSample: true } : {}),
  };

  const result = await apiJson('/api/transcript/submit', {
    method: 'POST',
    body: JSON.stringify(body),
  });

  if (result.status === 'completed') {
    process.stdout.write(
      `${renderTranscript(format, {
        title: result.title,
        language: result.language,
        platform: result.platform,
        segments: result.segments,
        plainText: result.plainText,
        raw: result,
      })}\n`
    );
    return;
  }

  if (result.status === 'confirmation_required') {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    return;
  }

  if (
    (result.status === 'queued' || result.status === 'transcribing') &&
    flags.poll
  ) {
    const jobId = result.jobId;
    const deadline = Date.now() + 15 * 60 * 1000;
    while (Date.now() < deadline) {
      await sleep(5000);
      const status = await apiJson(
        `/api/transcript/status/${encodeURIComponent(jobId)}`,
        {
          method: 'GET',
        }
      );
      if (status.status === 'completed' && status.record) {
        process.stdout.write(
          `${renderTranscript(format, {
            title: status.record.title,
            language: status.record.language,
            platform: status.platform,
            segments: status.record.segments,
            plainText: status.record.plainText,
            raw: status,
          })}\n`
        );
        return;
      }
      if (status.status === 'failed') {
        fail(
          `Job ${jobId} failed: ${status.errorMessage || status.errorCode || 'unknown error'}`
        );
      }
    }
    fail(`Timed out waiting for job ${jobId}`);
  }

  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
}

async function cmdStatus(positionals, flags) {
  const jobId = positionals[0];
  if (!jobId) {
    fail(
      'Usage: transcriptbay.mjs status <jobId> [--format markdown|text|srt|vtt|json]'
    );
  }
  const format = typeof flags.format === 'string' ? flags.format : 'markdown';
  const status = await apiJson(
    `/api/transcript/status/${encodeURIComponent(jobId)}`,
    {
      method: 'GET',
    }
  );
  if (status.status === 'completed' && status.record) {
    process.stdout.write(
      `${renderTranscript(format, {
        title: status.record.title,
        language: status.record.language,
        platform: status.platform,
        segments: status.record.segments,
        plainText: status.record.plainText,
        raw: status,
      })}\n`
    );
    return;
  }
  process.stdout.write(`${JSON.stringify(status, null, 2)}\n`);
}

async function cmdBalance() {
  const res = await callMcp('tools/call', {
    name: 'get_credit_balance',
    arguments: {},
  });
  process.stdout.write(
    `${res?.content?.[0]?.text || JSON.stringify(res, null, 2)}\n`
  );
}

async function cmdRecent(flags) {
  const limit = Number(flags.limit || 10);
  const res = await callMcp('tools/call', {
    name: 'list_recent_transcripts',
    arguments: { limit: Number.isFinite(limit) ? limit : 10 },
  });
  process.stdout.write(
    `${res?.content?.[0]?.text || JSON.stringify(res, null, 2)}\n`
  );
}

async function cmdAnalyze(flags) {
  const kind = typeof flags.kind === 'string' ? flags.kind : '';
  const jobId = typeof flags.job === 'string' ? flags.job : '';
  if (!kind || !jobId) {
    fail(
      'Usage: transcriptbay.mjs analyze --job <jobId> --kind <summary|hook|rewrite|translate|ask> [--lang Japanese] [--question "..."] [--niche "..."] [--tone "..."]'
    );
  }
  const args = {
    kind,
    jobId,
    ...(typeof flags.lang === 'string' ? { targetLanguage: flags.lang } : {}),
    ...(typeof flags.question === 'string' ? { question: flags.question } : {}),
    ...(typeof flags.niche === 'string' ? { niche: flags.niche } : {}),
    ...(typeof flags.tone === 'string' ? { tone: flags.tone } : {}),
  };
  const res = await callMcp('tools/call', {
    name: 'analyze_transcript',
    arguments: args,
  });
  process.stdout.write(
    `${res?.content?.[0]?.text || JSON.stringify(res, null, 2)}\n`
  );
}

async function cmdMcpPing() {
  const init = await callMcp('initialize', {
    protocolVersion: '2025-06-18',
    capabilities: {},
    clientInfo: { name: 'transcriptbay-skill-cli', version: '1.0.0' },
  });
  await apiJson('/api/mcp', {
    method: 'POST',
    body: JSON.stringify({
      jsonrpc: '2.0',
      method: 'notifications/initialized',
    }),
  });
  const [tools, resources, prompts] = await Promise.all([
    callMcp('tools/list', {}),
    callMcp('resources/list', {}),
    callMcp('prompts/list', {}),
  ]);
  process.stdout.write(
    `${JSON.stringify(
      {
        server: init?.serverInfo,
        protocolVersion: init?.protocolVersion,
        tools: (tools?.tools || []).map((t) => t.name),
        resources: (resources?.resources || []).map((r) => r.uri),
        prompts: (prompts?.prompts || []).map((p) => p.name),
      },
      null,
      2
    )}\n`
  );
}

async function main() {
  const [, , command, ...rest] = process.argv;
  const { positionals, flags } = parseFlags(rest);
  switch (command) {
    case 'transcribe':
      await cmdTranscribe(positionals, flags);
      break;
    case 'status':
      await cmdStatus(positionals, flags);
      break;
    case 'balance':
      await cmdBalance();
      break;
    case 'recent':
      await cmdRecent(flags);
      break;
    case 'analyze':
      await cmdAnalyze(flags);
      break;
    case 'mcp-ping':
      await cmdMcpPing();
      break;
    default:
      fail(
        'Unknown command. Use one of: transcribe, status, balance, recent, analyze, mcp-ping'
      );
  }
}

void main();
