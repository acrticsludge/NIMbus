# NIMbus

A dark-mode, keyboard-first chat interface for NVIDIA NIM models. Talk to free NVIDIA-hosted LLMs (Nemotron, Llama, Phi-4) with multi-conversation history, image support, and your own API key.

## Stack

- **Framework:** Next.js 16.2.6 (App Router)
- **Language:** TypeScript (strict)
- **UI:** Tailwind CSS v4, Radix UI, Material Symbols
- **Validation:** Zod
- **AI Models:** NVIDIA NIM (free tier — Llama 3.3 Nemotron Super 49B, Nemotron Mini 4B, Phi-4 Multimodal)
- **Design:** Google Stitch taste — editorial layout, NVIDIA green (#76B900) accent, no bubbles, no emojis

## Getting Started

```bash
cd frontend
cp ../.env.example .env.local   # fill in NVAPI_KEY
npm install
npm run dev
```

The app runs on `http://localhost:3000`. Press `Ctrl+K` to switch models, `Ctrl+N` for a new chat.

## Project Structure

```
frontend/
├── app/
│   ├── page.tsx              — Landing page
│   ├── chat/page.tsx         — Chat interface (sidebar + messages)
│   ├── api/chat/route.ts     — SSE streaming proxy to NVIDIA NIM
│   ├── api/models/route.ts   — Model list endpoint
│   ├── layout.tsx            — Root layout (fonts, favicon)
│   └── globals.css           — Tailwind v4 CSS with custom theme
├── components/
│   ├── byok-panel.tsx        — Bring-your-own-key panel
│   ├── command-palette.tsx   — Model switcher (Ctrl+K)
│   ├── conversation-row.tsx  — Sidebar conversation item
│   └── markdown-content.tsx  — Lightweight markdown renderer
├── hooks/
│   └── use-chat.ts           — SSE streaming + conversation management
├── lib/
│   ├── chat.ts               — Multi-conversation localStorage storage
│   ├── models.ts             — 3 verified NVIDIA NIM model definitions
│   ├── nvidia.ts             — NVIDIA NIM API client (streaming)
│   └── rate-limit.ts         — File-backed per-IP rate limiter (30/day)
├── public/
│   └── favicon.svg           — Custom NVIDIA-green N-icon
├── package.json
└── .env.example              — Env template (copy to .env.local)
```

## Features

- **Multi-conversation history** — up to 50 conversations saved locally with auto-title from first message
- **Conversation search** — filter sidebar by title
- **Image upload** — attach up to 2 images (PNG/JPEG/WebP) for vision models (Phi-4)
- **BYOK** — bring your own `nvapi-` key for unlimited access
- **Keyboard-first** — Ctrl+K (models), Ctrl+N (new chat), Enter to send
- **Markdown rendering** — bold, italic, inline code, code blocks
- **Rate limiting** — 30 free messages/day per IP without a key (file-backed, survives dev hot-reloads)
- **SSE streaming** — real-time token-by-token streaming from NVIDIA

## Models

All use the shared `POST /v1/chat/completions` NVIDIA NIM endpoint:

| ID | Name | Supports Vision |
|---|---|---|
| `nvidia/llama-3.3-nemotron-super-49b-v1` | Llama 3.3 Nemotron Super 49B | No |
| `nvidia/nemotron-mini-4b-instruct` | Nemotron Mini 4B | No |
| `microsoft/phi-4-multimodal-instruct` | Phi-4 Multimodal | Yes (2 images) |

## Environment

Key variables in `.env.local`:

- `NVAPI_KEY` — your NVIDIA NIM API key (free at build.nvidia.com)
- `NODE_ENV` — defaults to `development`

See `.env.example` for the full template.

## Deployment

```bash
cd frontend
npm run build    # outputs .next/
```

Designed for Vercel — connect the `frontend/` directory as a monorepo subdirectory.

## License

Private — all rights reserved.
