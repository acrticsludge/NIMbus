// lib/chat.ts

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  images?: string[];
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
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  // Fallback for environments without crypto.randomUUID
  return `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}

export function saveConversation(conv: Conversation): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(conv));
  } catch {
    // localStorage full or unavailable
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
