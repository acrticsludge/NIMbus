# NIMbus — Design Spec

**Date:** 2026-06-01
**Status:** Approved, pre-implementation

---

## 1. Product Identity

NIMbus is a keyboard-first, minimalist chat interface for NVIDIA's best first-party language models. It is the fastest way to try Llama-3.1-Nemotron, Nemotron Mini, and Cosmos Nano Reasoner without signing up or configuring API infrastructure.

**Philosophy: Developer On-Ramp**
NIMbus operates in two concentric circles:
- **Drive-by users** — Click, chat, explore with NIMbus's backend API key. Rate-limited to ~30 messages/day per IP.
- **Graduated users** — Paste their own NVIDIA API key (nvapi-...) and get unlimited access. NIMbus becomes their daily NVIDIA model client.

The BYOK flow is not a punishment — it's a subtle upgrade path. Every part of the UI that says "powered by NIMbus" also shows "try with your own key."

**What NIMbus is not:** A general model hub, a clone of build.nvidia.com, a place you're stuck using someone else's API key.

---

## 2. Models (v1)

Three models, all first-party NVIDIA NIMs:

| Model ID | Name | Category | Vision |
|----------|------|----------|--------|
| `llama-3.1-nemotron-70b-instruct` | Llama 3.1 Nemotron | Chat / Code / Reasoning | No |
| `nemotron-mini-4b-instruct` | Nemotron Mini | Chat / Fast | No |
| `cosmos3-nano-reasoner` | Cosmos Nano Reasoner | Vision / Reasoning | Yes |

Model metadata is served from `GET /api/models` so the catalog can change without frontend deploys.

---

## 3. Architecture

```
Browser (NIMbus SPA)
  ├── localStorage: conversation history, nvapi key
  │
  └── POST /api/chat ──> Next.js API Route (Vercel)
                            ├── Zod validation
                            ├── IP rate limiter (in-memory)
                            ├── Route to correct NIM endpoint
                            └── SSE stream back
```

**Key decisions:**
- No database for v1. Conversations in `localStorage`, rate limits in-memory on the server (Map<ip, {count, resetAt}>).
- Streaming via SSE (server-sent events). No WebSockets, no worker.
- Rate limits reset on Vercel cold start — acceptable for v1.
- User's BYOK key stored in `localStorage` as `nimbus_nvapi_key`.

---

## 4. Pages

### Landing / Model Picker
- Full-screen grid of 3 model cards (large, clickable, keyboard-navigable)
- Each card: model name, one-line tagline, category badge
- Minimal header: NIMbus logo left, gear icon right (BYOK settings)
- Subtle quota counter: "30 free messages today"

### Chat
- Model info bar at top (name, tagline, "change model" button)
- Message list with markdown rendering and code block support
- Input bar: ⌘K hints, file upload (shown only for vision-capable models), Enter to send, Shift+Enter newline
- BYOK nudge banner appearing at 5, 10, 15, 20, and 25 messages from auto-key (dismissable per-session)

**Navigation:** Click model card → chat. "Change model" → back to grid. ⌘K → quick switcher overlay.

---

## 5. API

### `POST /api/chat`

**Request:**
```json
{
  "model": "llama-3.1-nemotron-70b-instruct",
  "messages": [{ "role": "user", "content": "Hello" }],
  "images": ["data:image/..."],
  "apiKey": "nvapi-..." | null
}
```

**Response:** SSE stream of token chunks.

**Server logic:** Validate (Zod) → resolve API key → check rate limit (skip if BYOK) → call NIM with streaming → stream back.

**Rate limited (429):** `{ "error": "Daily limit reached. Add your own NVIDIA API key for unlimited access.", "code": "RATE_LIMITED" }`

### `GET /api/models`

**Response:**
```json
{
  "data": [
    {
      "id": "llama-3.1-nemotron-70b-instruct",
      "name": "Llama 3.1 Nemotron",
      "tagline": "Best for complex reasoning and code",
      "category": "chat",
      "supportsVision": false,
      "nvidiaUrl": "https://build.nvidia.com/nvidia/<model-id>"
    }
  ]
}
```

---

## 6. Rate Limiting

- **Window:** 24 hours per IP (relative to first request, not clock-aligned)
- **Limit:** 30 messages/day
- **What counts as a message:** Each streaming request containing a user message. One user turn = one message, regardless of response length. Errors are not counted.
- **Counter scope:** IP-wide, across all models. Switching models does not reset the counter.
- **BYOK users:** Exempt from rate limiting entirely.
- **Headers returned:** `X-RateLimit-Remaining: N`
- **Storage:** In-memory Map on the server (resets on cold start — acceptable for v1)

---

## 7. BYOK Flow (Developer On-Ramp)

| State | Input bar | Banner |
|-------|-----------|--------|
| No key, has quota | Normal input | Subtle counter in corner |
| No key, 5+ messages | Normal input | "Bring your own key" inline (dismissable) |
| No key, hit limit | Replaced with upgrade CTA + "Add your key" button | — |
| Has valid key | Normal input | Small checkmark + "Using your key" |

**Key validation:** Client makes a lightweight test call on submission. 200 = valid, 401 = show inline error.

---

## 8. Error Handling

- **NVIDIA API down:** Show "NVIDIA NIM is temporarily unavailable. Try again in a few minutes." Don't crash the UI.
- **Invalid user key:** Inline error in settings panel: "That key didn't work — make sure it starts with nvapi-."
- **Network error mid-stream:** Show partial response + "Connection lost — response may be incomplete." Retry button.
- **Rate limit exceeded:** Replace input bar with upgrade CTA + BYOK settings link.

---

## 9. Future Considerations (explicitly v1.1+)

- Supabase for persistent conversations and proper rate limit storage
- "Get code" export (curl/Python/JS snippet for current model)
- Model comparison view (side-by-side responses)
- Conversation search / history browsing
- Email-based waitlist / alerts when new models drop
