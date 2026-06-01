# NIMbus Chat v2 — Conversation History + Editorial UI Redesign

## Overview

Upgrade the chat interface from a single-conversation bubble-based chatbot to a multi-conversation history-driven chat app with a clean editorial message layout. Local-first (localStorage), no backend.

---

## 1. Data Layer — Multi-Conversation Store

### Storage Keys

| Key | Type | Purpose |
|-----|------|---------|
| `nimbus_conversation_index` | `ConversationSummary[]` | Index of all conversations (metadata only) |
| `nimbus_conversation_{id}` | `Conversation` | Full conversation object (messages) |
| `nimbus_active_id` | `string \| null` | Currently active conversation ID |

### ConversationSummary

```typescript
interface ConversationSummary {
  id: string;
  title: string;           // Auto-generated from first user message (first 50 chars)
  modelId: string;
  createdAt: number;        // Unix ms
  updatedAt: number;        // Unix ms
}
```

### Behaviors

- **Auto-title**: on first user message sent, extract first 50 characters, append "..." if truncated. Update index.
- **Max 50 conversations**: when creating a NEW conversation and index >= 50, evict oldest non-active conversation (by `updatedAt`). Delete its localStorage key and remove from index.
- **Individual keys**: each conversation stored separately. Enables efficient load/save/delete.
- **Legacy migration**: on first mount, if old `nimbus_conversation` key exists: read it, assign a new ID, save under new key format, add to index, set as active, remove old key. One-time migration.

### Functions (extend `lib/chat.ts`)

| Function | Signature | Purpose |
|----------|-----------|---------|
| `listConversations()` | `() => ConversationSummary[]` | Load index from localStorage |
| `saveConversationIndex(idx)` | `(idx: ConversationSummary[]) => void` | Persist index |
| `loadConversation(id)` | `(id: string) => Conversation \| null` | Load single conversation |
| `saveConversation(conv)` | `(conv: Conversation) => void` | Save single conversation + update index |
| `deleteConversation(id)` | `(id: string) => void` | Remove from index + delete key |
| `createConversation(modelId)` | `(modelId: string) => Conversation` | New empty conversation |
| `getActiveId()` | `() => string \| null` | Read active ID from localStorage |
| `setActiveId(id)` | `(id: string) => void` | Set active ID |
| `generateTitle(messages)` | `(messages: ChatMessage[]) => string` | First 50 chars of first user message |
| `migrateLegacy()` | `() => void` | Read old `nimbus_conversation`, save under new format |

---

## 2. Sidebar — Conversation List as Primary Content

### Layout (top to bottom)

```
┌─────────────────────────────┐
│  NIMbus (logo, Link to /)   │  ← same accent style as home
│  NVIDIA Compute (subtitle)  │
├─────────────────────────────┤
│  + New Chat                 │  ← primary green button, full width
├─────────────────────────────┤
│  Today                      │  ← section label, text-label-xs, uppercase
│  ├ ─ Building auth system…  │  ← current conversation = highlighted + green left border
│  ├ ─ Fix nav layout bug     │  ← truncate long titles
│  │                          │
│  Yesterday                  │
│  ├ ─ Debug memory leak      │
│  ├ ─ API integration        │
│  │                          │
│  Older                      │
│  ├ ─ Project setup          │
├─────────────────────────────┤
│  ◉ Models                   │  ← compact nav (same style, 4 items)
│  ○ API Keys                 │
│  ○ Documentation            │
├─────────────────────────────┤
│  [BYOK Settings]            │  ← same style as current
└─────────────────────────────┘
```

### Visual Treatment

- **New Chat button**: `bg-primary text-on-primary`, full-width pill, `+` icon before text
- **Conversation items**: `px-6 py-2.5`, 3-dot menu on hover (right side), truncate long titles
- **Date groups**: `px-6 py-1 text-label-xs text-text-dim uppercase tracking-widest`
- **Current conversation**: `text-text-primary font-medium`, left border `border-l-2 border-primary`, `bg-surface-hover`
- **Hover state**: `bg-surface-hover` on conversation items
- **Overflow**: conversation list area scrollable (`overflow-y-auto`)

### Conversation Context Menu (3-dot)

Hover or right-click on a conversation item reveals a small menu:
- **Rename**: inline `contentEditable` on the title text
- **Delete**: confirmation (no modal — simple "Delete?" / "Undo" inline pattern)
- Menu closes on click-away or Escape

---

## 3. Editorial Message Layout

### Structure

Each message block occupies full container width (no floating bubbles):

```
┌──────────────────────────────────────────────┐
│                                              │
│    ●                                         │
│    User message content here                  │
│    Multi-line text is supported               │
│                                              │
│    ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─      │
│                                              │
│    ◆  Nemotron Mini                          │
│    Assistant response content                 │
│    Can include code blocks, lists, etc.       │
│                                              │
│    ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─      │
│                                              │
│    ●                                         │
│    Next user message...                       │
│                                              │
└──────────────────────────────────────────────┘
```

### User Messages

- Full width, `max-w-[85%]` for readability
- **Left gutter**: small green dot (8px `w-2 h-2 rounded-full bg-primary`, vertically centered with first line of text) — acts as visual indicator
- **Content area**: plain `text-text-primary`, `whitespace-pre-wrap`
- No background card, no border, no bubble shape
- Text is flush with the gutter indicator

### Assistant Messages

- Full width, `max-w-[85%]`
- **Header line**: model icon (MaterialSymbol `smart_toy`, `text-primary`) + model name (`text-label-sm text-text-dim`) — left-aligned
- **Content area**: plain `text-text-primary`, `whitespace-pre-wrap`
- No background card, no border
- **Streaming**: content appears character-by-character as before; blinking cursor (`blinking-cursor`) appended to last assistant message when `isStreaming`

### Dividers

- Thin `1px` `border-border-subtle` separator between each message block
- Applied as `border-b border-border-subtle` on a wrapping element
- No divider before the first message or after the last one

### Code Blocks

- Standard `pre` / `code` styling (already present in globals.css)
- Kept within the message flow — no floating card

### Empty State

- Unchanged from current design: centered icon + "Ask anything. Press Ctrl+K to switch models."

---

## 4. Hook Changes (`useChat`)

### New State

```typescript
const [conversationList, setConversationList] = useState<ConversationSummary[]>([]);
```

### New Methods

| Method | Signature | Behavior |
|--------|-----------|----------|
| `switchConversation(id)` | `(id: string) => void` | Save current, load target, set as active |
| `newConversation()` | `() => void` | Create new conversation, switch to it, focus input |
| `deleteConversation(id)` | `(id: string) => void` | Delete from storage, remove from list. If deleting active, switch to most recent |
| `renameConversation(id, title)` | `(id: string, title: string) => void` | Update title in index and state |
| `updateConversationTitle()` | `() => void` | Called after first user message — auto-generates title |

### Modified Lifecycle

1. **Mount**: `loadConversationIndex()` → populate state. Load active conversation by ID.
2. **Auto-save**: debounced 500ms on conversation change (saves full conversation + updates index).
3. **Switch**: save current → load target → update active ID → update UI.
4. **New**: create → save → set active → clear input.

---

## 5. Component Changes

### `chat/page.tsx`

- **Sidebar**: replace static nav with new conversation-list layout
- **Message area**: replace bubble rendering with editorial layout
- **Keyboard shortcuts**: Ctrl+N creates new conversation (already handled in hook)
- **History button**: removed from nav (history IS the sidebar)

### `hooks/use-chat.ts`

- Add conversation list state management
- Add `switchConversation`, `newConversation`, `deleteConversation`, `renameConversation`
- Modify `resetConversation` to use new storage pattern

### `lib/chat.ts`

- Add `ConversationSummary` type
- Add multi-conversation storage functions
- Add migration from legacy format

### No new components needed

- Conversation context menu: inline within the sidebar list (no separate component)
- Note: if the sidebar becomes complex, extract a `ConversationSidebar` component

---

## 6. Interaction Summary

| Action | Trigger | Result |
|--------|---------|--------|
| Start new chat | Click "+ New Chat" or Ctrl+N | New conversation, empty message area, input focused |
| Switch conversation | Click conversation in sidebar | Save current, load target, scroll to bottom |
| Rename conversation | Hover → "..." → Rename | Inline edit of title |
| Delete conversation | Hover → "..." → Delete | Remove from storage, switch to most recent if active |
| Auto-title | Send first message | Title appears in sidebar after message sends |
| Reset current chat | Ctrl+N (when chat is empty — already handled) | Clear messages, keep same conversation |
| Navigate to models | Click "Models" nav link | Go to home page |

---

## 7. Files Changed

| File | Change |
|------|--------|
| `frontend/lib/chat.ts` | Add multi-conversation types + storage functions |
| `frontend/hooks/use-chat.ts` | Add conversation list state, switch/new/delete/rename methods |
| `frontend/app/chat/page.tsx` | Rewrite sidebar template, rewrite message rendering |
| `frontend/components/command-palette.tsx` | Possibly update "New Chat" action to use new method |
| No new files | Everything fits within existing structure |

---

## 8. Out of Scope

- Search within conversations
- Edit / delete individual messages
- Regenerate responses
- Export / share conversations
- Backend persistence (Supabase)
- Multi-device sync
- Conversation archiving (just delete)
- Drag-and-drop reorder of conversations

---

## 9. Anti-Patterns Checklist (Stitch)

- No emojis in UI
- No Inter font (use existing Hanken Grotesk + JetBrains Mono)
- No pure black (`#000000`)
- No neon outer glows on buttons
- No oversaturated accent colors
- No 3-column equal card layouts
- No AI copywriting clichés ("Elevate", "Seamless", "Next-Gen")
- No generic placeholder names
- No floating bubbles / chatbot cliché
- No overlapping elements
- No generic circular spinners (use skeletal shimmer if needed)
