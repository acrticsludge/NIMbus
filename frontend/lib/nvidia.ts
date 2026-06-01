// lib/nvidia.ts
// Use the OpenAI-compatible NVIDIA NIM API endpoint (free tier)
// Sign up at build.nvidia.com to get a free nvapi- key
const NIM_BASE_URL = 'https://integrate.api.nvidia.com/v1';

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
 * Yields { content, done } chunks as they arrive via SSE.
 *
 * @param endpoint - Optional override URL. Vision/multimodal models use
 *   model-specific endpoints (e.g. /v1/microsoft/phi-4-multimodal-instruct).
 *   LLM models use the shared /v1/chat/completions (default).
 */
export async function* streamChat(
  request: NIMChatRequest,
  apiKey: string,
  endpoint?: string
): AsyncGenerator<NIMChatChunk> {
  const url = endpoint ?? `${NIM_BASE_URL}/chat/completions`;
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ ...request, stream: true }),
  });

  if (!response.ok) {
    let detail: string;
    try {
      const body = await response.text();
      // NVIDIA returns structured errors: {"status":400,"title":"...","detail":"..."}
      const parsed = JSON.parse(body);
      detail = parsed.detail || body;
    } catch {
      detail = `NVIDIA NIM returned ${response.status}`;
    }
    throw new NIMError(detail, response.status);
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
 * Non-streaming chat completion — used for BYOK key validation.
 */
export async function simpleChat(
  request: NIMChatRequest,
  apiKey: string,
  endpoint?: string
): Promise<string> {
  const url = endpoint ?? `${NIM_BASE_URL}/chat/completions`;
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ ...request, stream: false, max_tokens: 50 }),
  });

  if (!response.ok) {
    let detail: string;
    try {
      const body = await response.text();
      const parsed = JSON.parse(body);
      detail = parsed.detail || body;
    } catch {
      detail = `NVIDIA NIM returned ${response.status}`;
    }
    throw new NIMError(detail, response.status);
  }

  const json = await response.json();
  return json.choices?.[0]?.message?.content || '';
}
