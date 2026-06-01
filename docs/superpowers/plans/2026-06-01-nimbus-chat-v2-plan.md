# NIMbus Chat v2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade the chat interface from single-conversation bubble chatbot to multi-conversation history with editorial message layout.

**Architecture:** Extend `lib/chat.ts` with multi-conversation localStorage storage (separate keys per conversation + index). Add conversation list state + CRUD methods to `useChat` hook. Rewrite sidebar to show conversation list with date groups. Replace bubble message rendering with editorial-style full-width layout using gutter indicators.

**Tech Stack:** Next.js 16 App Router, TypeScript, Tailwind v4, localStorage

---

## File Map

| File | Responsibility |
|------|---------------|
| `frontend/lib/chat.ts` | Types (`ConversationSummary`), multi-conversation storage (index, per-conversation keys), legacy migration |
| `frontend/hooks/use-chat.ts` | Conversation list state, switch/new/delete/rename methods, auto-title, mount lifecycle |
| `frontend/app/chat/page.tsx` | Sidebar with conversation list, editorial message rendering, rename/delete inline UI |

No new files. All changes fit within existing structure.

---

## Task 1: Multi-Conversation Storage (`lib/chat.ts`)

**Files:**
- Modify: `frontend/lib/chat.ts` — entire file

**Notes:** Replace the single-conversation `nimbus_conversation` key with an indexed multi-conversation system. Existing function signatures (`saveConversation`, `loadConversation`) are preserved for backward compatibility but internally use the new format.

- [ ] **Step 1: Replace file content with full multi-conversation implementation**

```typescript
// lib/chat.ts
'use client';

import { generateId } from '@/lib/utils';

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
  // Persist full conversation
  safeSetItem(convKey(conv.id), JSON.stringify(conv));

  // Update index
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
    // Switch to most recent conversation or null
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
  const conv: Conversation = {
    id: generateId(),
    modelId,
    messages: [],
    createdAt: now,
    updatedAt: now,
  };
  return conv;
}

// ── Eviction ──────────────────────────────────────────

function evictOldest(): void {
  const index = listConversations();
  if (index.length < MAX_CONVERSATIONS) return;
  // Never evict the active conversation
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
```

- [ ] **Step 2: Verify build — TypeScript check**

Run: `cd frontend && npx tsc --noEmit`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add frontend/lib/chat.ts
git commit -m "feat(chat): multi-conversation storage with index and per-conversation keys"
```

---

## Task 2: Update `useChat` Hook — Conversation List Management

**Files:**
- Modify: `frontend/hooks/use-chat.ts`
- Depends on: Task 1 (new `lib/chat.ts` exports)

- [ ] **Step 1: Add conversation list state and new methods**

Add imports:
```typescript
import {
  Conversation,
  ConversationSummary,
  ChatMessage,
  createConversation,
  saveConversation,
  loadConversation,
  clearConversation,
  listConversations,
  deleteConversationById,
  renameConversation,
  createAndSaveConversation,
  setActiveId,
  getActiveId,
  updateTitle,
  migrateLegacyIfNeeded,
} from '@/lib/chat';
```

After `const conversationRef = useRef(conversation);` (line 30), add:
```typescript
const [conversationList, setConversationList] = useState<ConversationSummary[]>([]);
```

Replace the mount effect (lines 36-41) with:
```typescript
useEffect(() => {
  migrateLegacyIfNeeded();
  const list = listConversations();
  setConversationList(list);

  const saved = loadConversation();
  const activeId = getActiveId();
  if (saved && activeId && saved.id === activeId) {
    setConversation(saved);
  } else if (list.length > 0) {
    // Load most recent if no active match
    const mostRecent = loadConversation(list[0].id);
    if (mostRecent) {
      setConversation(mostRecent);
      setActiveId(mostRecent.id);
    }
  }
}, []);
```

Replace the debounced save effect (lines 43-50) with:
```typescript
useEffect(() => {
  const timer = setTimeout(() => {
    saveConversation(conversation);
    // Auto-title on first user message
    const userMsgs = conversation.messages.filter((m) => m.role === 'user');
    if (userMsgs.length === 1) {
      updateTitle(conversation.id, conversation.messages);
    }
    setConversationList(listConversations());
  }, 500);
  return () => clearTimeout(timer);
}, [conversation]);
```

Before `sendMessage`, add the new methods:
```typescript
const switchConversation = useCallback((id: string) => {
  // Save current conversation via ref (avoids closure stale state)
  saveConversation(conversationRef.current);
  const target = loadConversation(id);
  if (target) {
    setConversation(target);
    setConversationList(listConversations());
  }
}, []);

const newConversation = useCallback(() => {
  saveConversation(conversationRef.current);
  const conv = createAndSaveConversation(modelId);
  setConversation(conv);
  setConversationList(listConversations());
}, [modelId]);

const handleDeleteConversation = useCallback((id: string) => {
  const isActive = id === conversationRef.current.id;
  deleteConversationById(id);
  if (isActive) {
    const list = listConversations();
    const next = list[0];
    if (next) {
      const nextConv = loadConversation(next.id);
      if (nextConv) setConversation(nextConv);
    } else {
      const conv = createAndSaveConversation(modelId);
      setConversation(conv);
    }
  }
  setConversationList(listConversations());
}, [modelId]);

const handleRenameConversation = useCallback((id: string, title: string) => {
  renameConversation(id, title);
  setConversationList(listConversations());
}, []);
```

Update the return statement to include new methods:
```typescript
return {
  conversation,
  conversationList,
  isStreaming,
  error,
  messageCount,
  sendMessage,
  cancelStream,
  resetConversation,
  switchConversation,
  newConversation,
  handleDeleteConversation,
  handleRenameConversation,
};
```

- [ ] **Step 2: Verify build**

Run: `cd frontend && npx tsc --noEmit`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add frontend/hooks/use-chat.ts
git commit -m "feat(chat): conversation list state, switch/new/delete/rename methods"
```

---

## Task 3: Rewrite Chat Page Sidebar + Message Rendering

**Files:**
- Modify: `frontend/app/chat/page.tsx`
- Depends on: Task 2 (new `useChat` return values)

- [ ] **Step 1: Update destructuring to include new hook values**

Add import for `ConversationSummary` type at the top of the file:
```typescript
import type { ConversationSummary } from '@/lib/chat';
```

Replace the current hook destructuring (lines 17-25):
```typescript
const {
  conversation,
  isStreaming,
  error,
  messageCount,
  sendMessage,
  cancelStream,
  resetConversation,
} = useChat({ modelId });
```

With:
```typescript
const {
  conversation,
  conversationList,
  isStreaming,
  error,
  messageCount,
  sendMessage,
  cancelStream,
  resetConversation,
  switchConversation,
  newConversation,
  handleDeleteConversation,
  handleRenameConversation,
} = useChat({ modelId });
```

- [ ] **Step 2: Rewrite New Chat keyboard shortcut (Ctrl+N)**

Replace current `handleKey` effect (lines 39-52):
```typescript
useEffect(() => {
  const handleKey = (e: KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
      e.preventDefault();
      setCmdOpen(true);
    }
    if ((e.metaKey || e.ctrlKey) && e.key === 'n') {
      e.preventDefault();
      newConversation();
    }
  };
  window.addEventListener('keydown', handleKey);
  return () => window.removeEventListener('keydown', handleKey);
}, [newConversation]);
```

Remove the old `handleNewChat` callback (lines 81-83) — it's replaced by `newConversation`.

- [ ] **Step 3: Rewrite sidebar (lines 89-152) with conversation list**

Replace the entire `<nav>...</nav>` sidebar block with:

```tsx
{/* Sidebar (Desktop) */}
<nav className="hidden md:flex fixed left-0 top-0 h-full z-40 flex-col bg-surface-container-low w-three-zone-sidebar border-r border-border-subtle">
  {/* Logo */}
  <div className="p-6 border-b border-border-subtle flex flex-col gap-2">
    <Link href="/" className="flex items-center gap-2 cursor-pointer w-fit">
      <span className="font-code-md text-2xl font-bold tracking-tight text-text-primary">
        NIM<span className="text-primary-container">bus</span>
      </span>
    </Link>
    <p className="text-label-xs font-label-xs text-text-dim">
      NVIDIA Compute
    </p>
  </div>

  {/* New Chat Button */}
  <div className="p-4">
    <button
      onClick={newConversation}
      className="w-full py-2.5 px-4 rounded-lg bg-primary text-on-primary text-label-sm font-label-sm hover:brightness-110 transition-all duration-200 flex items-center justify-center gap-2"
    >
      <span className="material-symbols-outlined text-[18px]">add</span>
      New Chat
    </button>
  </div>

  {/* Conversation List */}
  <div className="flex-1 overflow-y-auto border-t border-border-subtle">
    {conversationList.length === 0 ? (
      <div className="p-6 text-center">
        <p className="text-label-sm font-label-sm text-text-dim">
          No conversations yet
        </p>
      </div>
    ) : (
      <div className="py-2">
        {(() => {
          // Group conversations by date
          const groups: { label: string; items: ConversationSummary[] }[] = [];
          const now = new Date();
          const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
          const yesterday = today - 86400000;
          const thisWeek = today - 86400000 * 7;

          const todayItems: ConversationSummary[] = [];
          const yesterdayItems: ConversationSummary[] = [];
          const thisWeekItems: ConversationSummary[] = [];
          const olderItems: ConversationSummary[] = [];

          conversationList.forEach((s) => {
            const d = new Date(s.updatedAt);
            const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
            if (dayStart === today) todayItems.push(s);
            else if (dayStart === yesterday) yesterdayItems.push(s);
            else if (d.getTime() > thisWeek) thisWeekItems.push(s);
            else olderItems.push(s);
          });

          if (todayItems.length > 0) groups.push({ label: 'Today', items: todayItems });
          if (yesterdayItems.length > 0) groups.push({ label: 'Yesterday', items: yesterdayItems });
          if (thisWeekItems.length > 0) groups.push({ label: 'This Week', items: thisWeekItems });
          if (olderItems.length > 0) groups.push({ label: 'Older', items: olderItems });

          return groups.map((group) => (
            <div key={group.label}>
              <p className="px-6 py-1.5 text-label-xs font-label-xs text-text-dim uppercase tracking-widest">
                {group.label}
              </p>
              {group.items.map((summary) => (
                <ConversationRow
                  key={summary.id}
                  summary={summary}
                  isActive={summary.id === conversation.id}
                  onSelect={() => switchConversation(summary.id)}
                  onRename={(title) => handleRenameConversation(summary.id, title)}
                  onDelete={() => handleDeleteConversation(summary.id)}
                />
              ))}
            </div>
          ));
        })()}
      </div>
    )}
  </div>

  {/* Bottom Nav + BYOK */}
  <div className="border-t border-border-subtle">
    {/* Compact Nav */}
    <div className="flex flex-col py-2">
      <Link
        href="/"
        className="px-6 py-2.5 flex items-center gap-3 text-text-dim hover:bg-surface-hover hover:text-text-primary transition-colors duration-200 text-label-sm font-label-sm"
      >
        <span className="material-symbols-outlined text-[18px]">grid_view</span>
        Models
      </Link>
      <button
        onClick={() => setByokOpen(true)}
        className="px-6 py-2.5 flex items-center gap-3 text-text-dim hover:bg-surface-hover hover:text-text-primary transition-colors duration-200 w-full text-left text-label-sm font-label-sm"
      >
        <span className="material-symbols-outlined text-[18px]">vpn_key</span>
        API Keys
      </button>
      <a
        href="https://build.nvidia.com"
        target="_blank"
        rel="noopener noreferrer"
        className="px-6 py-2.5 flex items-center gap-3 text-text-dim hover:bg-surface-hover hover:text-text-primary transition-colors duration-200 text-label-sm font-label-sm"
      >
        <span className="material-symbols-outlined text-[18px]">description</span>
        Documentation
      </a>
    </div>

    {/* BYOK Button */}
    <div className="p-4 border-t border-border-subtle">
      <button
        onClick={() => setByokOpen(true)}
        className="w-full py-2 px-4 rounded bg-surface border border-border-subtle text-text-primary text-label-sm font-label-sm hover:border-primary hover:text-primary transition-all duration-200 flex justify-between items-center group"
      >
        BYOK Settings
        <span className="material-symbols-outlined text-[16px] group-hover:text-primary transition-colors">
          settings
        </span>
      </button>
    </div>
  </div>
</nav>
```

Add the `ConversationRow` component **before** the `ChatContent` component (or as a local component inside the file):

```tsx
function ConversationRow({
  summary,
  isActive,
  onSelect,
  onRename,
  onDelete,
}: {
  summary: ConversationSummary;
  isActive: boolean;
  onSelect: () => void;
  onRename: (title: string) => void;
  onDelete: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [editTitle, setEditTitle] = useState(summary.title);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close menu on click outside
  useEffect(() => {
    if (!menuOpen) return;
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [menuOpen]);

  return (
    <div
      className={`group flex items-center gap-1 px-4 py-2.5 mx-2 rounded-lg cursor-pointer transition-colors duration-150 ${
        isActive
          ? 'bg-surface-hover text-text-primary'
          : 'text-text-secondary hover:bg-surface-hover hover:text-text-primary'
      }`}
      onClick={() => {
        if (!renaming) onSelect();
      }}
    >
      {/* Left active indicator */}
      {isActive && <div className="w-0.5 h-4 rounded-full bg-primary shrink-0" />}
      {!isActive && <div className="w-0.5 h-4 shrink-0" />}

      {/* Title */}
      <div className="flex-1 min-w-0 ml-2">
        {renaming ? (
          <input
            autoFocus
            className="w-full bg-transparent border-b border-primary text-text-primary text-label-sm font-label-sm outline-none"
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                onRename(editTitle.trim() || summary.title);
                setRenaming(false);
              }
              if (e.key === 'Escape') {
                setEditTitle(summary.title);
                setRenaming(false);
              }
            }}
            onBlur={() => {
              onRename(editTitle.trim() || summary.title);
              setRenaming(false);
            }}
            onClick={(e) => e.stopPropagation()}
          />
        ) : (
          <p className="text-label-sm font-label-sm truncate">{summary.title}</p>
        )}
      </div>

      {/* 3-dot menu */}
      {!renaming && (
        <div className="relative shrink-0" ref={menuRef}>
          <button
            onClick={(e) => {
              e.stopPropagation();
              setMenuOpen(!menuOpen);
            }}
            className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-surface-container-high text-text-dim hover:text-text-primary transition-all duration-150"
          >
            <span className="material-symbols-outlined text-[16px]">more_horiz</span>
          </button>
          {menuOpen && (
            <div className="absolute right-0 top-full mt-1 w-32 bg-surface border border-border-subtle rounded-lg shadow-lg py-1 z-50">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setRenaming(true);
                  setEditTitle(summary.title);
                  setMenuOpen(false);
                }}
                className="w-full px-3 py-1.5 text-left text-label-sm font-label-sm text-text-primary hover:bg-surface-hover flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-[14px]">edit</span>
                Rename
              </button>
              {confirmDelete ? (
                <div className="px-3 py-1.5">
                  <p className="text-label-xs text-error mb-1">Delete?</p>
                  <div className="flex gap-2">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDelete();
                        setConfirmDelete(false);
                        setMenuOpen(false);
                      }}
                      className="text-label-xs text-error hover:text-error-red"
                    >
                      Confirm
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setConfirmDelete(false);
                      }}
                      className="text-label-xs text-text-dim"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setConfirmDelete(true);
                  }}
                  className="w-full px-3 py-1.5 text-left text-label-sm font-label-sm text-error hover:bg-surface-hover flex items-center gap-2"
                >
                  <span className="material-symbols-outlined text-[14px]">delete</span>
                  Delete
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
```

Import `useState` at the top of the file (already imported from `react`).

- [ ] **Step 4: Rewrite message rendering — editorial layout**

Replace the message list rendering block (lines 192-222, from `conversation.messages.map(...)` to before `{error && ...}`):

```tsx
{conversation.messages.map((msg, idx) => (
  <div key={msg.id} className="message-enter">
    <div className="flex gap-3">
      {/* Gutter */}
      <div className="flex flex-col items-center pt-1 w-4 shrink-0">
        {msg.role === 'user' ? (
          <div className="w-2 h-2 rounded-full bg-primary shrink-0" />
        ) : (
          <span className="material-symbols-outlined text-primary text-base shrink-0">
            smart_toy
          </span>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0 pb-6">
        {msg.role === 'assistant' && (
          <div className="flex items-center gap-2 mb-1">
            <span className="text-label-sm font-label-sm text-text-dim">
              {modelDef?.name || 'Assistant'}
            </span>
          </div>
        )}
        <p className="text-text-primary whitespace-pre-wrap text-body-md font-body-md leading-relaxed">
          {msg.content}
        </p>
        {isStreaming &&
          msg.role === 'assistant' &&
          msg.id === conversation.messages[conversation.messages.length - 1]?.id && (
            <span className="blinking-cursor" />
          )}
      </div>
    </div>

    {/* Divider between messages */}
    {idx < conversation.messages.length - 1 && (
      <div className="border-b border-border-subtle my-0 ml-7" />
    )}
  </div>
))}
```

- [ ] **Step 5: Update command palette `onNewChat` prop**

Find `<CommandPalette onNewChat={handleNewChat} />` and replace with `<CommandPalette onNewChat={newConversation} />`.

- [ ] **Step 6: Verify build**

Run: `cd frontend && npm run build`
Expected: Compiled successfully, TypeScript pass

- [ ] **Step 7: Commit**

```bash
git add frontend/app/chat/page.tsx
git commit -m "feat(chat): sidebar with conversation list, editorial message layout"
```

---

## Self-Review Checklist

1. **Spec coverage:** Does each spec section map to a task?
   - Data layer (storage, types, migration) → Task 1 ✓
   - Sidebar with conversation list → Task 3 (sidebar rewrite) ✓
   - Editorial message layout → Task 3 (message rendering) ✓
   - Hook changes (list state, switch, new, delete, rename) → Task 2 ✓

2. **Placeholder scan:** No TBD, TODO, or vague code. All code blocks contain complete implementations.

3. **Type consistency:** 
   - `saveConversation(conv)` and `loadConversation(id?)` reused from existing lib but with new internals ✓
   - `createAndSaveConversation()` correctly calls `evictOldest()` then `createConversation()` then `saveConversation()` ✓
   - All new hook methods use `conversationRef.current` for save to avoid stale closure ✓
