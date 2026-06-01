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
          const match = str.match(/^data:(image\/\w+);base64,(.+)$/);
          if (!match) return false;
          const mime = match[1];
          const base64 = match[2];
          if (base64.length * 0.75 > 10 * 1024 * 1024) return false;
          if (!IMAGE_MIME_TYPES.includes(mime)) return false;
          return true;
        },
        {
          message:
            'Invalid image — must be PNG, JPEG, or WebP under 10MB',
        }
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

function buildNimMessages(
  messages: { role: string; content: string }[],
  images?: string[]
): NIMChatMessage[] {
  const nimMessages: NIMChatMessage[] = messages.map((m) => ({
    role: m.role as 'user' | 'assistant' | 'system',
    content: m.content,
  }));

  if (images && images.length > 0) {
    const lastUserIdx = findLastIndex(nimMessages, (m) => m.role === 'user');
    if (lastUserIdx !== -1) {
      // Embed images as <img> tags in the text — supported by vision models
      // (e.g. phi-4-multimodal) on the NVIDIA NIM endpoint
      const imgTags = images.map((img) => `<img src="${img}" />`).join(' ');
      nimMessages[lastUserIdx] = {
        ...nimMessages[lastUserIdx],
        content: `${nimMessages[lastUserIdx].content}\n${imgTags}`,
      };
    }
  }

  return nimMessages;
}

function findLastIndex<T>(
  arr: T[],
  predicate: (item: T) => boolean
): number {
  for (let i = arr.length - 1; i >= 0; i--) {
    if (predicate(arr[i])) return i;
  }
  return -1;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = chatRequestSchema.safeParse(body);

    if (!parsed.success) {
      const errors = parsed.error.flatten().fieldErrors;
      return NextResponse.json(
        { error: 'Validation failed', errors },
        { status: 400 }
      );
    }

    const { model, messages, images, apiKey } = parsed.data;

    const modelDef = getModelById(model);
    if (!modelDef) {
      return NextResponse.json(
        { error: `Unknown model: ${model}` },
        { status: 400 }
      );
    }

    if (images && images.length > 0 && !modelDef.supportsVision) {
      return NextResponse.json(
        { error: `${modelDef.name} does not support image inputs` },
        { status: 400 }
      );
    }

    const userKey = apiKey || null;
    const effectiveKey = userKey || process.env.NVAPI_KEY;

    if (!effectiveKey) {
      return NextResponse.json(
        { error: 'Server misconfigured — no API key available' },
        { status: 500 }
      );
    }

    let rateLimitResult: Awaited<ReturnType<typeof checkRateLimit>> | null = null;

    if (!userKey) {
      const ip = getClientIp(request);
      rateLimitResult = await checkRateLimit(ip);

      if (!rateLimitResult.allowed) {
        const retryAfter = Math.ceil(
          (rateLimitResult.resetAt - Date.now()) / 1000
        );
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

    const nimMessages = buildNimMessages(messages, images);

    // All models on the NVIDIA NIM free tier use the shared
    // /v1/chat/completions endpoint — the `model` field in the
    // request body differentiates which to use.
    // Confirmed via build.nvidia.com API Reference for all three models.
    const endpoint = undefined;

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of streamChat(
            { model, messages: nimMessages, stream: true },
            effectiveKey,
            endpoint
          )) {
            const data = JSON.stringify(chunk);
            controller.enqueue(encoder.encode(`data: ${data}\n\n`));
          }
        } catch (err) {
          const raw =
            err instanceof Error ? err.message : 'Stream failed';
          // Translate known NVIDIA errors into user-friendly messages
          const message = raw.includes('DEGRADED')
            ? 'This model is temporarily unavailable on NVIDIA servers. Please try another model.'
            : raw;
          const errorData = JSON.stringify({ error: message, done: true });
          controller.enqueue(
            encoder.encode(`data: ${errorData}\n\n`)
          );
        } finally {
          controller.close();
        }
      },
    });

    const responseHeaders: Record<string, string> = {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    };

    if (!userKey && rateLimitResult) {
      responseHeaders['X-RateLimit-Remaining'] = String(rateLimitResult.remaining);
    }

    return new Response(stream, { headers: responseHeaders });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
