'use client';

import { useState, useCallback, Suspense, useRef, useEffect } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useChat } from '@/hooks/use-chat';
import { getModelById, MODELS } from '@/lib/models';
import { ByokPanel } from '@/components/byok-panel';
import { CommandPalette } from '@/components/command-palette';
import type { ConversationSummary } from '@/lib/chat';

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
      {isActive && <div className="w-0.5 h-4 rounded-full bg-primary shrink-0" />}
      {!isActive && <div className="w-0.5 h-4 shrink-0" />}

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

function ChatContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const rawModelId = searchParams.get('model') || 'nvidia/nemotron-mini-4b-instruct';
  // If URL param points to an unknown model, fall back to the default
  const modelId = getModelById(rawModelId) ? rawModelId : 'nvidia/nemotron-mini-4b-instruct';
  const modelDef = getModelById(modelId);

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

  const [input, setInput] = useState('');
  const [byokOpen, setByokOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [conversation.messages]);

  // Keyboard shortcuts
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

  const handleSend = useCallback(() => {
    const trimmed = input.trim();
    if (!trimmed || isStreaming) return;
    sendMessage(trimmed);
    setInput('');
    if (textareaRef.current) {
      textareaRef.current.style.height = '44px';
    }
  }, [input, isStreaming, sendMessage]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    },
    [handleSend]
  );

  const handleSelectModel = useCallback(
    (newModelId: string) => {
      router.push(`/chat?model=${newModelId}`);
    },
    [router]
  );

  return (
    <div className="text-text-primary h-screen flex overflow-hidden bg-background">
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

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col md:ml-three-zone-sidebar relative bg-background">
        {/* Zone 1: Top Bar */}
        <div className="h-14 border-b border-border-subtle bg-surface/80 backdrop-blur flex items-center justify-between px-margin-desktop sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <div className="w-2 h-2 rounded-full bg-primary shadow-[0_0_8px_rgba(118,185,0,0.6)]" />
            <span className="text-body-md font-semibold text-text-primary">
              {modelDef?.name || modelId}
            </span>
            <span className="text-label-sm font-label-sm text-text-dim hidden md:inline">
              {modelDef?.tagline || 'NVIDIA NIM model'}
            </span>
          </div>
          <button
            onClick={() => setCmdOpen(true)}
            className="flex items-center gap-2 text-text-dim hover:text-text-primary transition-colors text-label-sm font-label-sm border border-transparent hover:border-border-subtle rounded px-2 py-1"
          >
            Change model
            <span className="font-code-md text-code-md border border-border-subtle rounded px-1 py-0.5 text-[10px]">
              Ctrl+K
            </span>
          </button>
        </div>

        {/* Zone 2: Message List */}
        <div className="flex-1 overflow-y-auto px-margin-mobile md:px-margin-desktop py-8 flex flex-col gap-6 max-w-[800px] w-full mx-auto relative z-10">
          {conversation.messages.length === 0 ? (
            <div className="absolute inset-0 flex items-center justify-center flex-col gap-4 text-center px-4">
              <div className="w-16 h-16 rounded-full bg-surface-hover flex items-center justify-center border border-border-subtle">
                <span className="material-symbols-outlined text-3xl text-text-dim">
                  chat
                </span>
              </div>
              <p className="text-body-md text-text-dim">
                Ask anything.
                <br />
                Press{' '}
                <kbd className="font-code-md text-code-md border border-border-subtle rounded px-1 py-0.5 text-text-secondary mx-1">
                  Ctrl+K
                </kbd>{' '}
                to switch models.
              </p>
            </div>
          ) : (
            conversation.messages.map((msg, idx) => (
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
            ))
          )}

          {error && (
            <div className="flex gap-3 message-enter">
              <div className="flex flex-col items-center pt-1 w-4 shrink-0">
                <span className="material-symbols-outlined text-error-red text-base">
                  error
                </span>
              </div>
              <div className="text-error px-0 py-2">
                <p className="text-sm">{error}</p>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Zone 3: Input Bar */}
        <div className="p-margin-mobile md:p-6 bg-gradient-to-t from-background via-background to-transparent sticky bottom-0 z-20">
          <div className="max-w-[800px] mx-auto relative group">
            <div className="absolute inset-0 bg-primary opacity-0 group-focus-within:opacity-[0.03] blur-xl rounded-xl transition-opacity duration-500 pointer-events-none" />
            <div className="bg-surface-hover border border-border-subtle group-focus-within:border-primary/50 group-focus-within:shadow-[0_0_15px_rgba(118,185,0,0.1)] rounded-xl flex items-end p-2 transition-all duration-300 relative z-10">
              {modelDef?.supportsVision && (
                <button className="p-2 text-text-dim hover:text-primary transition-colors shrink-0 rounded-lg hover:bg-surface mb-1">
                  <span className="material-symbols-outlined">attach_file</span>
                </button>
              )}
              <textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Message NIMbus... (Ctrl+K: models, Ctrl+N: new chat)"
                rows={1}
                disabled={isStreaming}
                className="w-full bg-transparent border-none text-text-primary placeholder:text-text-dim focus:ring-0 resize-none py-3 px-2 max-h-32 overflow-y-auto disabled:opacity-50 outline-none"
                style={{ minHeight: '44px' }}
              />
              <button
                onClick={handleSend}
                disabled={!input.trim() || isStreaming}
                className="p-2 bg-primary text-on-primary rounded-lg hover:bg-primary-fixed-dim transition-colors shrink-0 mb-1 flex items-center justify-center disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <span className="material-symbols-outlined">arrow_upward</span>
              </button>
            </div>
          </div>
        </div>

        {/* Free messages indicator */}
        <div className="fixed bottom-6 right-margin-mobile md:right-margin-desktop text-right pointer-events-none z-10">
          <p className="text-label-sm font-label-sm text-text-secondary flex items-center justify-end gap-2">
            <span className="w-2 h-2 rounded-full bg-primary-container inline-block" />
            30 free messages today
          </p>
        </div>
      </div>

      {/* BYOK Panel */}
      <ByokPanel open={byokOpen} onClose={() => setByokOpen(false)} />

      {/* Command Palette */}
      <CommandPalette
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        currentModelId={modelId}
        onSelectModel={handleSelectModel}
        onNewChat={newConversation}
      />
    </div>
  );
}

export default function ChatPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background text-text-primary flex items-center justify-center">
          <p className="text-text-dim">Loading...</p>
        </div>
      }
    >
      <ChatContent />
    </Suspense>
  );
}
