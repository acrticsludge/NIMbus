## 2026-06-01: Bug In-memory Map rate limiter resets on HMR + doesn't work on Vercel

**What happened:** Rate limiter used `new Map<string, RateLimitEntry>()` at module level. Every hot module reload in dev cleared the Map. On Vercel, each serverless instance has its own Map, making the limit trivially bypassable.

**Root cause:** In-memory-only state for something that needs to persist across requests, instances, and restarts.

**Fix:** Persist to `/tmp/nimbus-rate-limit.json`. On Vercel `/tmp` is writable per-instance (good enough for free-tier rate limiting). In dev it uses `os.tmpdir()` so it survives HMR. Also fixed `X-RateLimit-Remaining` header (was hardcoded to `'29'`).

**Prevention:** Any rate limiter or counter that spans requests must use persistent storage (file, database, or Redis). In-memory-only state in serverless functions only works for per-request caching.

## 2026-06-01: DX `conversation` in useCallback deps causes cascading OOM on streaming

**What happened:** Putting the full `conversation` object in `sendMessage`'s useCallback deps caused the callback to recreate on every streaming chunk, which cascaded through parent handlers (`handleSend`, `handleKeyDown`) causing a full re-render on each token.

**Root cause:** Every streaming chunk calls `setConversation` → new `conversation` → `sendMessage` recreated → all handlers recreated → all consumers re-render. Combined with localStorage writes on every chunk, this saturated the main thread.

**Fix:** Used `useRef` to hold latest conversation (`conversationRef`), removed `conversation` from `sendMessage` deps. Debounced `saveConversation` to 500ms. Verified: `sendMessage` now only depends on `[modelId, isStreaming, getApiKey]`.

**Prevention:** Any hook that returns callbacks consumed by other callbacks should use refs for frequently-changing state. Never put a large state object (or one updated at high frequency) in useCallback deps if the callback is used as a dep elsewhere.

## 2026-06-01: Process Verify model IDs against actual provider catalog before shipping

**What happened:** Stitch-generated models included `cosmos3-nano-reasoner` which doesn't exist on NVIDIA Build. Would have silently failed at runtime.

**Root cause:** Assumed model names from a visual design prompt were real API model IDs without verifying against the actual provider catalog.

**Fix:** Replaced with confirmed free-endpoint models verified from docs.api.nvidia.com (nemotron-mini-4b-instruct, nvidia/llama-3.3-nemotron-super-49b-v1, microsoft/phi-4-multimodal-instruct).

**Prevention:** Before shipping any model name, check the provider's API docs or catalog. For NVIDIA NIM, use docs.api.nvidia.com/nim/reference/llm-apis to get exact model IDs.

## 2026-06-01: Architecture Frontend owns all APIs — root is config-only

**What happened:** Root (Next.js 14) and frontend (Next.js 16) both had duplicate lib/ and app/api/ directories serving the same API routes. Maintenance burden and confusion.

**Root cause:** Initially moved UI to frontend/ while keeping API routes in root, then duplicated routes into frontend/ for self-containment.

**Fix:** Removed all Next.js project files from root (app/, lib/, package.json, etc.). Root is now just .opencode/, CLAUDE.md, docs/. Frontend is the single source of truth.

**Prevention:** Decide API ownership early. If frontend needs API routes, don't also serve them from the root project.

## 2026-06-01: Bug All three NVIDIA NIM free-tier models use the shared /v1/chat/completions endpoint

**What happened:** phi-4-multimodal-instruct returned errors because it was routed to a model-specific endpoint (`/v1/{model_id}`). The API reference on build.nvidia.com shows all three models use the shared `/v1/chat/completions` endpoint.

**Root cause:** Assumed vision/multimodal models use model-specific endpoints based on a pattern observed for some NVIDIA NIM models. Did not verify each model's actual API reference before implementing the routing logic.

**Fix:** Removed the model-specific endpoint routing entirely. All models now use the shared `/v1/chat/completions` endpoint. The `model` field in the request body differentiates which model to use.

**Prevention:** When adding endpoint routing logic, verify the actual endpoint URL from each model's API Reference tab on build.nvidia.com. Never assume routing patterns across model categories — some vision models use chat completions, some have dedicated endpoints.

## 2026-06-01: Bug NVIDIA NIM model IDs require org prefix on the API

**What happened:** `nemotron-mini-4b-instruct` (no prefix) returned 404 from `integrate.api.nvidia.com/v1/chat/completions`. The API requires `nvidia/nemotron-mini-4b-instruct`.

**Root cause:** The model ID on the build.nvidia.com playground page includes the org prefix (`nvidia/`), but it was copied without the prefix into the models list. Additionally, the chat page passed the URL param's model ID directly to the API without validating it against the known model list first, so stale URLs with the bare ID bypassed the default.

**Fix:** Changed model ID from `nemotron-mini-4b-instruct` to `nvidia/nemotron-mini-4b-instruct` in models.ts and the chat page default. Also added fallback logic: if the URL param doesn't match any known model, the default is used instead.

**Prevention:** Copy the model ID exactly as shown in the provider's API code samples (not from the URL). For NVIDIA NIM, the sample code in the API Reference tab shows the correct `model` field value. Always validate URL params against the known data set before passing them downstream.
