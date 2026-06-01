// lib/chat.ts
'use client';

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

export interface ConversationSummary {
  id: string;
  title: string;
  modelId: string;
  createdAt: number;
  updatedAt: number;
}

const INDEX_KEY = 'nimbus_conversation_index';
const ACTIVE_KEY = 'nimbus_active_id';
const CONV_PREFIX = 'nimbus_conversation_';
const LEGACY_KEY = 'nimbus_conversation';
const MAX_CONVERSATIONS = 50;

function safeGetItem(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetItem(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // localStorage full or unavailable — silently ignore
  }
}

function safeRemoveItem(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // silently ignore
  }
}

export function generateId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}

// ── Index ──────────────────────────────────────────────

export function listConversations(): ConversationSummary[] {
  const raw = safeGetItem(INDEX_KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw) as ConversationSummary[];
  } catch {
    return [];
  }
}

function saveConversationIndex(index: ConversationSummary[]): void {
  safeSetItem(INDEX_KEY, JSON.stringify(index));
}

// ── Active ID ──────────────────────────────────────────

export function getActiveId(): string | null {
  return safeGetItem(ACTIVE_KEY);
}

export function setActiveId(id: string | null): void {
  if (id) {
    safeSetItem(ACTIVE_KEY, id);
  } else {
    safeRemoveItem(ACTIVE_KEY);
  }
}

// ── Per-conversation read/write ─────────────────────────

function convKey(id: string): string {
  return `${CONV_PREFIX}${id}`;
}

export function loadConversation(id?: string): Conversation | null {
  const targetId = id ?? getActiveId();
  if (!targetId) return null;
  const raw = safeGetItem(convKey(targetId));
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Conversation;
  } catch {
    return null;
  }
}

export function saveConversation(conv: Conversation): void {
  safeSetItem(convKey(conv.id), JSON.stringify(conv));

  const index = listConversations();
  const existing = index.findIndex((s) => s.id === conv.id);
  const summary: ConversationSummary = {
    id: conv.id,
    title: existing >= 0 ? index[existing].title : 'New conversation',
    modelId: conv.modelId,
    createdAt: existing >= 0 ? index[existing].createdAt : conv.createdAt,
    updatedAt: conv.updatedAt,
  };
  if (existing >= 0) {
    index[existing] = summary;
  } else {
    index.unshift(summary);
  }
  saveConversationIndex(index);
  setActiveId(conv.id);
}

export function deleteConversationById(id: string): void {
  safeRemoveItem(convKey(id));
  const index = listConversations().filter((s) => s.id !== id);
  saveConversationIndex(index);
  if (getActiveId() === id) {
    setActiveId(index[0]?.id ?? null);
  }
}

export function renameConversation(id: string, title: string): void {
  const index = listConversations();
  const entry = index.find((s) => s.id === id);
  if (entry) {
    entry.title = title;
    saveConversationIndex(index);
  }
}

// ── Create ─────────────────────────────────────────────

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

// ── Eviction ──────────────────────────────────────────

function evictOldest(): void {
  const index = listConversations();
  if (index.length < MAX_CONVERSATIONS) return;
  const activeId = getActiveId();
  const eligible = index.filter((s) => s.id !== activeId);
  if (eligible.length === 0) return;
  const oldest = eligible.reduce((a, b) =>
    a.updatedAt < b.updatedAt ? a : b
  );
  deleteConversationById(oldest.id);
}

export function createAndSaveConversation(modelId: string): Conversation {
  evictOldest();
  const conv = createConversation(modelId);
  saveConversation(conv);
  return conv;
}

// ── Title generation ──────────────────────────────────

export function generateTitle(messages: ChatMessage[]): string {
  const firstUser = messages.find((m) => m.role === 'user');
  if (!firstUser) return 'New conversation';
  const text = firstUser.content.trim();
  if (text.length <= 50) return text;
  return text.slice(0, 50) + '…';
}

export function updateTitle(id: string, messages: ChatMessage[]): void {
  const title = generateTitle(messages);
  const index = listConversations();
  const entry = index.find((s) => s.id === id);
  if (entry) {
    entry.title = title;
    saveConversationIndex(index);
  }
}

// ── Legacy migration ──────────────────────────────────

export function migrateLegacyIfNeeded(): void {
  const raw = safeGetItem(LEGACY_KEY);
  if (!raw) return;
  try {
    const legacy: Conversation = JSON.parse(raw);
    if (legacy.id && legacy.messages) {
      saveConversation(legacy);
    }
  } catch {
    // corrupt legacy data — ignore
  }
  safeRemoveItem(LEGACY_KEY);
}

// ── Clear ─────────────────────────────────────────────

export function clearConversation(): void {
  const activeId = getActiveId();
  if (activeId) {
    deleteConversationById(activeId);
  }
}
