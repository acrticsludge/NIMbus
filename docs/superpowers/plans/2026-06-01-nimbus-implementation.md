# NIMbus Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship a working NIMbus backend + infrastructure so the Stitch-generated UI has everything it needs to function.

**Architecture:** Next.js App Router monolith with two API routes (`/api/models`, `/api/chat`), in-memory IP rate limiter, and NVIDIA NIM streaming proxy. No database. No auth. UI is generated separately via Google Stitch.

**Tech Stack:** Next.js 14+, TypeScript strict, Zod, Sentry, Vercel

---

## File Structure

```
nimbus/
├── app/
│   ├── layout.tsx              → Root layout (minimal, fonts, Sentry)
│   ├── page.tsx                → Placeholder landing (Stitch replaces)
│   ├── chat/
│   │   └── page.tsx            → Placeholder chat (Stitch replaces)
│   ├── api/
│   │   ├── chat/
│   │   │   └── route.ts        → POST /api/chat
│   │   └── models/
│   │       └── route.ts        → GET /api/models
│   ├── error.tsx               → Global error boundary
│   └── chat/
│       └── error.tsx           → Chat-specific error boundary
├── lib/
│   ├── models.ts               → Model metadata type + list
│   ├── rate-limit.ts           → In-memory IP rate limiter
│   ├── nvidia.ts               → NVIDIA NIM API call + streaming
│   └── chat.ts                 → Chat message types + localStorage helpers
├── hooks/
│   └── use-chat.ts             → React hook for chat state + streaming
├── app/
│   ├── globals.css             → Tailwind imports
│   ├── sentry.client.config.ts → Sentry client config
│   └── sentry.edge.config.ts   → Sentry edge config
├── next.config.js              → Security headers, body size limit, Sentry
├── sentry.server.config.ts     → Sentry server config
├── tsconfig.json               → Strict mode
├── package.json                → Dependencies
├── .env.local                  → NVAPI_KEY + SENTRY_DSN
├── .env.example                → Template
├── jsconfig.json               → (if needed)
├── postcss.config.js           → Tailwind
├── tailwind.config.ts          → Tailwind config
└── public/
    └── favicon.ico
```

---

### Task 1: Scaffold Next.js Project

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `next.config.js`
- Create: `tailwind.config.ts`
- Create: `postcss.config.js`
- Create: `app/globals.css`
- Modify: `.gitignore` (already exists, verify)
- Create: `.env.example`

- [ ] **Step 1: Create package.json**

```json
{
  "name": "nimbus",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "next lint"
  },
  "dependencies": {
    "next": "^14.2.0",
    "react": "^18.3.0",
    "react-dom": "^18.3.0",
    "zod": "^3.23.0",
    "@sentry/nextjs": "^8.0.0"
  },
  "devDependencies": {
    "typescript": "^5.4.0",
    "@types/node": "^20.0.0",
    "@types/react": "^18.3.0",
    "@types/react-dom": "^18.3.0",
    "tailwindcss": "^3.4.0",
    "postcss": "^8.4.0",
    "autoprefixer": "^10.4.0",
    "eslint": "^8.57.0",
    "eslint-config-next": "^14.2.0"
  }
}
```

- [ ] **Step 2: Create tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ES2017",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": true,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": { "@/*": ["./*"] }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```

- [ ] **Step 3: Create next.config.js with security headers**

```js
/** @type {import('next').NextConfig} */
const nextConfig = {
  // Body size limit for API routes (256KB)
  experimental: {
    serverActions: {
      bodySizeLimit: '256kb',
    },
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=31536000; includeSubDomains',
          },
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              "script-src 'self'",
              "style-src 'self' 'unsafe-inline'",
              "img-src 'self' data:",
              "connect-src 'self' https://api.build.nvidia.com",
              "font-src 'self'",
            ].join('; '),
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
```

- [ ] **Step 4: Create Tailwind configs**

```js
// tailwind.config.ts
import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        nvidia: {
          green: '#76B900',
          'green-dim': '#4A7A00',
        },
        surface: {
          DEFAULT: '#141416',
          hover: '#1C1C1F',
          border: '#242428',
        },
      },
    },
  },
  plugins: [],
};
export default config;
```

```js
// postcss.config.js
module.exports = {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
};
```

```css
/* app/globals.css */
@tailwind base;
@tailwind components;
@tailwind utilities;

:root {
  --background: #0A0A0B;
  --foreground: #E8E8ED;
}

body {
  background: var(--background);
  color: var(--foreground);
}
```

- [ ] **Step 5: Create .env.example**

```
# NVIDIA NIM API — get your key at https://build.nvidia.com
NVAPI_KEY=nvapi-your_key_here

# Sentry (optional for dev — leave blank to disable)
SENTRY_DSN=
SENTRY_ORG=
SENTRY_PROJECT=

# App
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

- [ ] **Step 6: Verify .gitignore has node_modules, .env, .next**

Check existing `.gitignore` — it should already exclude `.env`, `node_modules`, `.next`. If missing any, add them.

- [ ] **Step 7: Install dependencies**

```bash
cd nimbus
npm install
```

- [ ] **Step 8: Verify dev server starts**

Run: `npm run dev`
Expected: Next.js compiles successfully, serves on port 3000

- [ ] **Step 9: Commit**

```bash
git add -A
git commit -m "chore: scaffold Next.js project with Tailwind, Sentry, security headers"
```

---

### Task 2: Model Metadata Definition

**Files:**
- Create: `lib/models.ts`

- [ ] **Step 1: Create model types and catalog**

```ts
// lib/models.ts

export type ModelCategory = 'chat' | 'reasoning' | 'vision';

export interface Model {
  id: string;
  name: string;
  tagline: string;
  category: ModelCategory;
  supportsVision: boolean;
  nvidiaUrl: string;
}

export const MODELS: Model[] = [
  {
    id: 'llama-3.1-nemotron-70b-instruct',
    name: 'Llama 3.1 Nemotron',
    tagline: 'Best for complex reasoning and code',
    category: 'reasoning',
    supportsVision: false,
    nvidiaUrl:
      'https://build.nvidia.com/nvidia/llama-3.1-nemotron-70b-instruct',
  },
  {
    id: 'nemotron-mini-4b-instruct',
    name: 'Nemotron Mini',
    tagline: 'Fast responses, small footprint',
    category: 'chat',
    supportsVision: false,
    nvidiaUrl: 'https://build.nvidia.com/nvidia/nemotron-mini-4b-instruct',
  },
  {
    id: 'cosmos3-nano-reasoner',
    name: 'Cosmos Nano Reasoner',
    tagline: 'Vision + language understanding',
    category: 'vision',
    supportsVision: true,
    nvidiaUrl: 'https://build.nvidia.com/nvidia/cosmos3-nano-reasoner',
  },
];

export function getModelById(id: string): Model | undefined {
  return MODELS.find((m) => m.id === id);
}
```

- [ ] **Step 2: Verify**

Run: `npx tsc --noEmit`
Expected: No type errors

- [ ] **Step 3: Commit**

```bash
git add lib/models.ts
git commit -m "feat: add model metadata definitions"
```

---

### Task 3: IP Rate Limiter

**Files:**
- Create: `lib/rate-limit.ts`

- [ ] **Step 1: Create in-memory rate limiter**

```ts
// lib/rate-limit.ts

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const store = new Map<string, RateLimitEntry>();

const DAILY_LIMIT = 30;
const WINDOW_MS = 24 * 60 * 60 * 1000;

export function checkRateLimit(ip: string): RateLimitResult {
  const now = Date.now();
  const entry = store.get(ip);

  if (!entry || now > entry.resetAt) {
    // New window
    store.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return { allowed: true, remaining: DAILY_LIMIT - 1, resetAt: now + WINDOW_MS };
  }

  if (entry.count >= DAILY_LIMIT) {
    return { allowed: false, remaining: 0, resetAt: entry.resetAt };
  }

  entry.count++;
  return {
    allowed: true,
    remaining: DAILY_LIMIT - entry.count,
    resetAt: entry.resetAt,
  };
}

export function getRateLimitStatus(ip: string): RateLimitResult {
  const now = Date.now();
  const entry = store.get(ip);

  if (!entry || now > entry.resetAt) {
    return { allowed: true, remaining: DAILY_LIMIT, resetAt: now + WINDOW_MS };
  }

  return {
    allowed: entry.count < DAILY_LIMIT,
    remaining: Math.max(0, DAILY_LIMIT - entry.count),
    resetAt: entry.resetAt,
  };
}
```

- [ ] **Step 2: Verify**

Run: `npx tsc --noEmit`
Expected: No type errors

- [ ] **Step 3: Commit**

```bash
git add lib/rate-limit.ts
git commit -m "feat: add in-memory IP rate limiter"
```

---

### Task 4: NVIDIA NIM API Client

**Files:**
- Create: `lib/nvidia.ts`

- [ ] **Step 1: Create NIM API client with streaming support**

```ts
// lib/nvidia.ts

const NIM_BASE_URL = 'https://api.build.nvidia.com/v1';

export interface NIMChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface NIMChatRequest {
  model: string;
  messages: NIMChatMessage[];
  stream?: boolean;
  max_tokens?: number;
}

export interface NIMChatChunk {
  content: string;
  done: boolean;
}

class NIMError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string
  ) {
    super(message);
    this.name = 'NIMError';
  }
}

/**
 * Stream a chat completion from NVIDIA NIM.
 * Yields { content, done } chunks as they arrive.
 */
export async function* streamChat(
  request: NIMChatRequest,
  apiKey: string
): AsyncGenerator<NIMChatChunk> {
  const response = await fetch(`${NIM_BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ ...request, stream: true }),
  });

  if (!response.ok) {
    let errorBody: string | undefined;
    try {
      errorBody = await response.text();
    } catch {
      // ignore parse errors
    }
    throw new NIMError(
      errorBody || `NVIDIA NIM returned ${response.status}`,
      response.status
    );
  }

  const reader = response.body?.getReader();
  if (!reader) {
    throw new NIMError('No response body from NVIDIA NIM', 500);
  }

  const decoder = new TextDecoder();
  let buffer = '';

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || !trimmed.startsWith('data: ')) continue;

        const data = trimmed.slice(6);
        if (data === '[DONE]') {
          yield { content: '', done: true };
          return;
        }

        try {
          const parsed = JSON.parse(data);
          const content = parsed.choices?.[0]?.delta?.content || '';
          if (content) {
            yield { content, done: false };
          }
        } catch {
          // Skip malformed chunks
        }
      }
    }
  } finally {
    reader.releaseLock();
  }

  yield { content: '', done: true };
}

/**
 * Non-streaming chat completion (used for BYOK key validation).
 */
export async function simpleChat(
  request: NIMChatRequest,
  apiKey: string
): Promise<string> {
  const response = await fetch(`${NIM_BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ ...request, stream: false, max_tokens: 50 }),
  });

  if (!response.ok) {
    throw new NIMError(`NVIDIA NIM returned ${response.status}`, response.status);
  }

  const json = await response.json();
  return json.choices?.[0]?.message?.content || '';
}
```

- [ ] **Step 2: Verify**

Run: `npx tsc --noEmit`
Expected: No type errors

- [ ] **Step 3: Commit**

```bash
git add lib/nvidia.ts
git commit -m "feat: add NVIDIA NIM streaming API client"
```

---

### Task 5: Chat Types + localStorage Helpers

**Files:**
- Create: `lib/chat.ts`

- [ ] **Step 1: Create chat types and storage helpers**

```ts
// lib/chat.ts

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  images?: string[]; // data URLs, only for user messages with vision models
  createdAt: number;
}

export interface Conversation {
  id: string;
  modelId: string;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
}

const STORAGE_KEY = 'nimbus_conversation';

export function generateId(): string {
  return crypto.randomUUID();
}

export function saveConversation(conv: Conversation): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(conv));
  } catch {
    // localStorage full or unavailable — silently fail
  }
}

export function loadConversation(): Conversation | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as Conversation;
  } catch {
    return null;
  }
}

export function clearConversation(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function createConversation(modelId: string): Conversation {
  const now = Date.now();
  return {
    id: generateId(),
    modelId,
    messages: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function addMessage(
  conv: Conversation,
  msg: Omit<ChatMessage, 'id' | 'createdAt'>
): Conversation {
  return {
    ...conv,
    messages: [
      ...conv.messages,
      { ...msg, id: generateId(), createdAt: Date.now() },
    ],
    updatedAt: Date.now(),
  };
}
```

- [ ] **Step 2: Verify**

Run: `npx tsc --noEmit`
Expected: No type errors

- [ ] **Step 3: Commit**

```bash
git add lib/chat.ts
git commit -m "feat: add chat types and localStorage helpers"
```

---

### Task 6: GET /api/models Route

**Files:**
- Create: `app/api/models/route.ts`

- [ ] **Step 1: Create models API route**

```ts
// app/api/models/route.ts
import { MODELS } from '@/lib/models';
import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json({ data: MODELS });
}
```

- [ ] **Step 2: Verify route compiles**

Run: `npx tsc --noEmit`
Expected: No type errors

- [ ] **Step 3: Commit**

```bash
git add app/api/models/route.ts
git commit -m "feat: add GET /api/models endpoint"
```

---

### Task 7: POST /api/chat Route

**Files:**
- Create: `app/api/chat/route.ts`

- [ ] **Step 1: Create the chat API route with full server logic**

```ts
// app/api/chat/route.ts

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getModelById } from '@/lib/models';
import { checkRateLimit } from '@/lib/rate-limit';
import { streamChat, NIMChatMessage } from '@/lib/nvidia';

const IMAGE_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

const chatRequestSchema = z.object({
  model: z.string().min(1, 'model is required'),
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant', 'system']),
        content: z.string(),
      })
    )
    .min(1, 'at least one message is required'),
  images: z
    .array(
      z.string().refine(
        (str) => {
          // Validate basic data URL format
          const match = str.match(/^data:(image\/\w+);base64,(.+)$/);
          if (!match) return false;
          const mime = match[1];
          const base64 = match[2];
          // Size check: base64 length * 0.75 ≈ byte size
          if (base64.length * 0.75 > 10 * 1024 * 1024) return false; // 10MB
          if (!IMAGE_MIME_TYPES.includes(mime)) return false;
          return true;
        },
        { message: 'Invalid image — must be PNG, JPEG, or WebP under 10MB' }
      )
    )
    .max(2, 'max 2 images per request')
    .optional(),
  apiKey: z.string().nullable().optional(),
});

function getClientIp(request: NextRequest): string {
  return (
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    '127.0.0.1'
  );
}

export async function POST(request: NextRequest) {
  try {
    // 1. Body size check is handled by next.config.js
    // 2. Parse + validate
    const body = await request.json();
    const parsed = chatRequestSchema.safeParse(body);

    if (!parsed.success) {
      const errors = parsed.error.flatten().fieldErrors;
      return NextResponse.json({ error: 'Validation failed', errors }, { status: 400 });
    }

    const { model, messages, images, apiKey } = parsed.data;

    // 3. Validate model exists
    const modelDef = getModelById(model);
    if (!modelDef) {
      return NextResponse.json(
        { error: `Unknown model: ${model}` },
        { status: 400 }
      );
    }

    // 4. Validate vision requirement
    if (images && images.length > 0 && !modelDef.supportsVision) {
      return NextResponse.json(
        { error: `${modelDef.name} does not support image inputs` },
        { status: 400 }
      );
    }

    if (modelDef.supportsVision && (!images || images.length === 0)) {
      return NextResponse.json(
        { error: `${modelDef.name} expects an image. Upload one or switch to a text model.` },
        { status: 400 }
      );
    }

    // 5. Determine which API key to use
    const userKey = apiKey || null;
    const effectiveKey = userKey || process.env.NVAPI_KEY;

    if (!effectiveKey) {
      return NextResponse.json(
        { error: 'Server misconfigured — no API key available' },
        { status: 500 }
      );
    }

    // 6. Rate limit check (skip if user brought their own key)
    if (!userKey) {
      const ip = getClientIp(request);
      const result = checkRateLimit(ip);

      if (!result.allowed) {
        const retryAfter = Math.ceil((result.resetAt - Date.now()) / 1000);
        return NextResponse.json(
          {
            error:
              'Daily limit reached. Add your own NVIDIA API key for unlimited access.',
            code: 'RATE_LIMITED',
          },
          {
            status: 429,
            headers: {
              'X-RateLimit-Remaining': '0',
              'Retry-After': String(retryAfter),
            },
          }
        );
      }
    }

    // 7. Build NIM request — include image as content if present
    const nimMessages: NIMChatMessage[] = messages.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    // For vision models, prepend image as a user message with image_url content
    if (images && images.length > 0) {
      // NVIDIA NIM vision API expects content as array of content parts
      // We'll send the image alongside the text in a single user message
      const lastUserMsg = nimMessages[nimMessages.length - 1];
      if (lastUserMsg && lastUserMsg.role === 'user') {
        // Format: content parts as JSON string
        // NVIDIA NIM vision API uses a specific format
        // This is a simplified approach — adjust based on actual NIM vision API docs
        const imageParts = images.map((img) => ({
          type: 'image_url',
          image_url: { url: img },
        }));
        lastUserMsg.content = JSON.stringify([
          { type: 'text', text: lastUserMsg.content },
          ...imageParts,
        ]);
      }
    }

    // 8. Stream response
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of streamChat(
            { model, messages: nimMessages, stream: true },
            effectiveKey
          )) {
            const data = JSON.stringify(chunk);
            controller.enqueue(encoder.encode(`data: ${data}\n\n`));
          }
        } catch (err) {
          const message =
            err instanceof Error ? err.message : 'Stream failed';
          const errorData = JSON.stringify({ error: message, done: true });
          controller.enqueue(encoder.encode(`data: ${errorData}\n\n`));
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
        ...(!userKey
          ? { 'X-RateLimit-Remaining': String(29) }
          : {}),
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
```

- [ ] **Step 2: Verify**

Run: `npx tsc --noEmit`
Expected: No type errors

- [ ] **Step 3: Commit**

```bash
git add app/api/chat/route.ts
git commit -m "feat: add POST /api/chat endpoint with streaming"
```

---

### Task 8: useChat React Hook

**Files:**
- Create: `hooks/use-chat.ts`

This hook is what the Stitch-generated UI will import and call. It manages conversation state, sends messages, and handles SSE streaming.

- [ ] **Step 1: Create the useChat hook**

```ts
// hooks/use-chat.ts
'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import {
  Conversation,
  ChatMessage,
  createConversation,
  addMessage,
  saveConversation,
  loadConversation,
  clearConversation,
  generateId,
} from '@/lib/chat';

const BYOK_KEY = 'nimbus_nvapi_key';

export interface UseChatOptions {
  modelId: string;
}

export function useChat({ modelId }: UseChatOptions) {
  const [conversation, setConversation] = useState<Conversation>(() => {
    return createConversation(modelId);
  });
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const streamContentRef = useRef('');

  // Load saved conversation on mount
  useEffect(() => {
    const saved = loadConversation();
    if (saved) {
      setConversation(saved);
    }
  }, []);

  // Save conversation on change
  useEffect(() => {
    saveConversation(conversation);
  }, [conversation]);

  const getApiKey = useCallback((): string | null => {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(BYOK_KEY);
  }, []);

  const sendMessage = useCallback(
    async (content: string, images?: string[]) => {
      if (isStreaming) return;

      setError(null);
      setIsStreaming(true);

      // Add user message to conversation
      const userMsg: ChatMessage = {
        id: generateId(),
        role: 'user',
        content,
        images,
        createdAt: Date.now(),
      };

      setConversation((prev) => ({
        ...prev,
        messages: [...prev.messages, userMsg],
        updatedAt: Date.now(),
      }));

      // Prepare assistant message placeholder
      const assistantId = generateId();
      const assistantMsg: ChatMessage = {
        id: assistantId,
        role: 'assistant',
        content: '',
        createdAt: Date.now(),
      };

      setConversation((prev) => ({
        ...prev,
        messages: [...prev.messages, assistantMsg],
        updatedAt: Date.now(),
      }));

      streamContentRef.current = '';

      try {
        const apiKey = getApiKey();
        const abortController = new AbortController();
        abortRef.current = abortController;

        const response = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: modelId,
            messages: [
              ...conversation.messages.map((m) => ({
                role: m.role,
                content: m.content,
              })),
              { role: 'user', content },
            ],
            images,
            apiKey,
          }),
          signal: abortController.signal,
        });

        if (!response.ok) {
          const err = await response.json().catch(() => ({ error: 'Request failed' }));
          throw new Error(err.error || `HTTP ${response.status}`);
        }

        const reader = response.body?.getReader();
        if (!reader) throw new Error('No response stream');

        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed || !trimmed.startsWith('data: ')) continue;

            const data = trimmed.slice(6);
            try {
              const parsed = JSON.parse(data);

              if (parsed.error) {
                setError(parsed.error);
                setIsStreaming(false);
                return;
              }

              if (parsed.done) break;

              if (parsed.content) {
                streamContentRef.current += parsed.content;
                // Update the assistant message content
                setConversation((prev) => ({
                  ...prev,
                  messages: prev.messages.map((m) =>
                    m.id === assistantId
                      ? { ...m, content: streamContentRef.current }
                      : m
                  ),
                }));
              }
            } catch {
              // skip malformed chunks
            }
          }
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          // User cancelled
          return;
        }
        const message =
          err instanceof Error ? err.message : 'Connection lost — response may be incomplete.';
        setError(message);
      } finally {
        setIsStreaming(false);
        abortRef.current = null;
      }
    },
    [modelId, isStreaming, conversation, getApiKey]
  );

  const cancelStream = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);
  }, []);

  const switchModel = useCallback(
    (newModelId: string) => {
      setConversation(createConversation(newModelId));
      setError(null);
      setIsStreaming(false);
    },
    []
  );

  const resetConversation = useCallback(() => {
    setConversation(createConversation(modelId));
    setError(null);
    clearConversation();
  }, [modelId]);

  const messageCount = conversation.messages.filter(
    (m) => m.role === 'user'
  ).length;

  return {
    conversation,
    isStreaming,
    error,
    messageCount,
    sendMessage,
    cancelStream,
    switchModel,
    resetConversation,
  };
}
```

- [ ] **Step 2: Verify**

Run: `npx tsc --noEmit`
Expected: No type errors

- [ ] **Step 3: Commit**

```bash
git add hooks/use-chat.ts
git commit -m "feat: add useChat hook with SSE streaming"
```

---

### Task 9: Error Boundaries

**Files:**
- Create: `app/error.tsx`
- Create: `app/chat/error.tsx`

- [ ] **Step 1: Create global error boundary**

```tsx
// app/error.tsx
'use client';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html>
      <body className="bg-[#0A0A0B] text-[#E8E8ED] flex items-center justify-center min-h-screen">
        <div className="text-center space-y-4 p-8">
          <h1 className="text-2xl font-bold">Something went wrong</h1>
          <p className="text-[#888899] max-w-md">
            NIMbus encountered an unexpected error. Your conversation is saved locally.
          </p>
          <div className="flex gap-3 justify-center">
            <button
              onClick={reset}
              className="px-6 py-2 bg-[#76B900] text-black rounded-lg font-medium hover:bg-[#4A7A00] transition-colors"
            >
              Try again
            </button>
            <button
              onClick={() => (window.location.href = '/')}
              className="px-6 py-2 border border-[#242428] rounded-lg hover:bg-[#141416] transition-colors"
            >
              Back to home
            </button>
          </div>
          {process.env.NODE_ENV === 'development' && (
            <pre className="text-xs text-[#555566] mt-4 text-left max-w-md overflow-auto">
              {error.message}
            </pre>
          )}
        </div>
      </body>
    </html>
  );
}
```

- [ ] **Step 2: Create chat-specific error boundary**

```tsx
// app/chat/error.tsx
'use client';

export default function ChatError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="bg-[#0A0A0B] text-[#E8E8ED] flex items-center justify-center min-h-screen">
      <div className="text-center space-y-4 p-8">
        <h1 className="text-2xl font-bold">Chat error</h1>
        <p className="text-[#888899] max-w-md">
          Something went wrong in the chat. Your conversation is saved — you won&apos;t lose anything.
        </p>
        <div className="flex gap-3 justify-center">
          <button
            onClick={reset}
            className="px-6 py-2 bg-[#76B900] text-black rounded-lg font-medium hover:bg-[#4A7A00] transition-colors"
          >
            Try again
          </button>
          <button
            onClick={() => (window.location.href = '/')}
            className="px-6 py-2 border border-[#242428] rounded-lg hover:bg-[#141416] transition-colors"
          >
            Back to models
          </button>
        </div>
        {process.env.NODE_ENV === 'development' && (
          <pre className="text-xs text-[#555566] mt-4 text-left max-w-md overflow-auto">
            {error.message}
          </pre>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Verify**

Run: `npx tsc --noEmit`
Expected: No type errors

- [ ] **Step 4: Commit**

```bash
git add app/error.tsx app/chat/error.tsx
git commit -m "feat: add error boundaries"
```

---

### Task 10: Sentry Configuration

**Files:**
- Create: `sentry.client.config.ts`
- Create: `sentry.server.config.ts`
- Create: `sentry.edge.config.ts`

- [ ] **Step 1: Create Sentry client config**

```ts
// sentry.client.config.ts
import * as Sentry from '@sentry/nextjs';

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.NODE_ENV,
  tracesSampleRate: 0.1,
  // Don't send PII
  beforeSend(event) {
    if (event.request?.headers) {
      delete event.request.headers['Authorization'];
      delete event.request.headers['Cookie'];
    }
    return event;
  },
});
```

- [ ] **Step 2: Create Sentry server config**

```ts
// sentry.server.config.ts
import * as Sentry from '@sentry/nextjs';

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.NODE_ENV,
  tracesSampleRate: 0.1,
});
```

- [ ] **Step 3: Create Sentry edge config**

```ts
// sentry.edge.config.ts
import * as Sentry from '@sentry/nextjs';

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.NODE_ENV,
  tracesSampleRate: 0.1,
});
```

- [ ] **Step 4: Initialize Sentry in next.config.js**

Update `next.config.js` to wrap with Sentry:

```js
const { withSentryConfig } = require('@sentry/nextjs');

/** @type {import('next').NextConfig} */
const nextConfig = {
  // ... existing config
};

module.exports = withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  silent: !process.env.CI,
  widenClientFileUpload: true,
  hideSourceMaps: true,
});
```

- [ ] **Step 5: Verify**

Run: `npx tsc --noEmit`
Expected: No type errors

- [ ] **Step 6: Commit**

```bash
git add sentry.client.config.ts sentry.server.config.ts sentry.edge.config.ts next.config.js
git commit -m "feat: add Sentry error monitoring"
```

---

### Task 11: Placeholder Pages + Root Layout

**Files:**
- Create: `app/layout.tsx`
- Create: `app/page.tsx`
- Create: `app/chat/page.tsx`

These are minimal placeholders. The user will replace them with Stitch-generated UI.

- [ ] **Step 1: Create root layout**

```tsx
// app/layout.tsx
import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'NIMbus — Try NVIDIA NIM models',
  description:
    'A keyboard-first playground for NVIDIA\'s best language models. No signup needed.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
```

- [ ] **Step 2: Create landing page placeholder**

```tsx
// app/page.tsx
'use client';

import { useEffect, useState } from 'react';
import type { Model } from '@/lib/models';

export default function HomePage() {
  const [models, setModels] = useState<Model[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/models')
      .then((r) => r.json())
      .then((d) => setModels(d.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <main className="min-h-screen bg-[#0A0A0B] text-[#E8E8ED] flex items-center justify-center">
      <div className="text-center space-y-4">
        <h1 className="text-4xl font-bold">NIMbus</h1>
        <p className="text-[#888899]">
          Loading models... (UI coming from Stitch)
        </p>
        {!loading && (
          <p className="text-xs text-[#555566]">
            {models.length} models loaded
          </p>
        )}
      </div>
    </main>
  );
}
```

- [ ] **Step 3: Create chat page placeholder**

```tsx
// app/chat/page.tsx
'use client';

export default function ChatPage() {
  return (
    <main className="min-h-screen bg-[#0A0A0B] text-[#E8E8ED] flex items-center justify-center">
      <div className="text-center space-y-4">
        <h1 className="text-2xl font-bold">Chat</h1>
        <p className="text-[#888899]">
          Chat interface coming from Stitch
        </p>
        <p className="text-xs text-[#555566]">
          Available at /chat?model=&lt;model-id&gt;
        </p>
      </div>
    </main>
  );
}
```

- [ ] **Step 4: Verify**

Run: `npx tsc --noEmit`
Expected: No type errors

- [ ] **Step 5: Commit**

```bash
git add app/layout.tsx app/page.tsx app/chat/page.tsx
git commit -m "feat: add root layout and placeholder pages"
```

---

### Task 12: Final Verification

- [ ] **Step 1: Full TypeScript check**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 2: Build**

Run: `npm run build`
Expected: Build succeeds

- [ ] **Step 3: Verify file structure**

Expected files:
```
app/
  layout.tsx
  page.tsx
  globals.css
  error.tsx
  chat/
    page.tsx
    error.tsx
  api/
    chat/
      route.ts
    models/
      route.ts
lib/
  models.ts
  rate-limit.ts
  nvidia.ts
  chat.ts
hooks/
  use-chat.ts
sentry.client.config.ts
sentry.server.config.ts
sentry.edge.config.ts
next.config.js
tailwind.config.ts
postcss.config.js
package.json
tsconfig.json
.env.example
```

- [ ] **Step 4: Final commit**

```bash
git add -A
git commit -m "chore: finalize NIMbus backend infrastructure"
```

---

## Post-Implementation Notes

After all tasks complete, the user will:
1. Feed `docs/superpowers/stitch-prompts/ui-prompt.md` to Google Stitch
2. Replace `app/page.tsx` and `app/chat/page.tsx` with Stitch-generated output
3. The `useChat` hook from `hooks/use-chat.ts` is the bridge — the Stitch UI imports and calls it
4. Deploy to Vercel with `NVAPI_KEY` env var set
5. Optionally configure Sentry DSN

No additional backend work needed after the UI is in place.
