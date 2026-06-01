// hooks/use-chat.ts
'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import {
  Conversation,
  ChatMessage,
  createConversation,
  generateId,
  saveConversation,
  loadConversation,
  clearConversation,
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
  // Ref that always holds latest conversation — avoids `sendMessage` deps churn
  const conversationRef = useRef(conversation);
  useEffect(() => {
    conversationRef.current = conversation;
  }, [conversation]);

  // Load saved conversation on mount
  useEffect(() => {
    const saved = loadConversation();
    if (saved) {
      setConversation(saved);
    }
  }, []);

  // Persist conversation to localStorage — debounced to avoid
  // thrashing on every streaming chunk
  useEffect(() => {
    const timer = setTimeout(() => {
      saveConversation(conversation);
    }, 500);
    return () => clearTimeout(timer);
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

      // Build user message
      const userMsg: ChatMessage = {
        id: generateId(),
        role: 'user',
        content,
        images,
        createdAt: Date.now(),
      };

      // Add user message + placeholder assistant message
      const assistantId = generateId();
      const assistantMsg: ChatMessage = {
        id: assistantId,
        role: 'assistant',
        content: '',
        createdAt: Date.now(),
      };

      setConversation((prev) => ({
        ...prev,
        messages: [...prev.messages, userMsg, assistantMsg],
        updatedAt: Date.now(),
      }));

      streamContentRef.current = '';

      try {
        const apiKey = getApiKey();
        const abortController = new AbortController();
        abortRef.current = abortController;

        // Use ref-based snapshot so sendMessage doesn't need conversation in deps
        const currentConv = conversationRef.current;
        const history = currentConv.messages.map((m) => ({
          role: m.role,
          content: m.content,
        }));

        const response = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: modelId,
            messages: [
              ...history,
              { role: 'user' as const, content },
            ],
            images,
            apiKey,
          }),
          signal: abortController.signal,
        });

        if (!response.ok) {
          const err = await response
            .json()
            .catch(() => ({ error: 'Request failed' }));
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
        if (
          err instanceof DOMException &&
          err.name === 'AbortError'
        ) {
          return;
        }
        const message =
          err instanceof Error
            ? err.message
            : 'Connection lost — response may be incomplete.';
        setError(message);
      } finally {
        setIsStreaming(false);
        abortRef.current = null;
      }
    },
    [modelId, isStreaming, getApiKey]
  );

  const cancelStream = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);
  }, []);

  const switchModel = useCallback((newModelId: string) => {
    setConversation(createConversation(newModelId));
    setError(null);
    setIsStreaming(false);
  }, []);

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
