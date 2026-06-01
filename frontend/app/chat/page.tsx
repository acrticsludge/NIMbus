'use client';

import { useState, useCallback, Suspense, useRef, useEffect } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useChat } from '@/hooks/use-chat';
import { getModelById, MODELS } from '@/lib/models';
import { ByokPanel } from '@/components/byok-panel';
import { CommandPalette } from '@/components/command-palette';
import { ConversationRow } from '@/components/conversation-row';
import { MarkdownContent } from '@/components/markdown-content';
import type { ConversationSummary } from '@/lib/chat';

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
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
    sendMessage,
    cancelStream,
    switchConversation,
    newConversation,
    handleDeleteConversation,
    handleRenameConversation,
  } = useChat({ modelId });

  const [input, setInput] = useState('');
  const [byokOpen, setByokOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [attachedImages, setAttachedImages] = useState<string[]>([]);
  const imageInputRef = useRef<HTMLInputElement>(null);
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
    if ((!trimmed && attachedImages.length === 0) || isStreaming) return;
    sendMessage(trimmed, attachedImages.length > 0 ? attachedImages : undefined);
    setInput('');
    setAttachedImages([]);
    if (textareaRef.current) {
      textareaRef.current.style.height = '44px';
    }
  }, [input, isStreaming, sendMessage, attachedImages]);

  const handleImageSelect = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(e.target.files || []);
      const maxSlots = 2 - attachedImages.length;
      const toProcess = files.slice(0, maxSlots);

      const results: string[] = [];
      for (const file of toProcess) {
        const base64 = await fileToBase64(file);
        results.push(base64);
      }
      setAttachedImages((prev) => [...prev, ...results].slice(0, 2));
      e.target.value = '';
    },
    [attachedImages.length]
  );

  const removeImage = useCallback((index: number) => {
    setAttachedImages((prev) => prev.filter((_, i) => i !== index));
  }, []);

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

        {/* Search */}
        <div className="px-4 pb-3 border-t border-border-subtle pt-3">
          <div className="relative">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-text-dim text-[16px] pointer-events-none">
              search
            </span>
            <input
              type="text"
              placeholder="Search conversations..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-surface-container-high text-text-primary text-label-sm font-label-sm rounded-lg pl-10 pr-3 py-2 border border-border-subtle focus:border-primary/50 focus:shadow-[0_0_10px_rgba(118,185,0,0.08)] outline-none transition-all placeholder:text-text-dim"
            />
          </div>
        </div>

        {/* Conversation List */}
        <div className="flex-1 overflow-y-auto">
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

                const filtered = searchQuery.trim()
                  ? conversationList.filter((s) =>
                      s.title.toLowerCase().includes(searchQuery.toLowerCase())
                    )
                  : conversationList;

                if (filtered.length === 0) {
                  return (
                    <div className="p-6 text-center">
                      <p className="text-label-sm font-label-sm text-text-dim">
                        No conversations match your search
                      </p>
                    </div>
                  );
                }

                filtered.forEach((s) => {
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
                  <div className="flex flex-col items-start pt-1 w-6 shrink-0">
                    {msg.role === 'user' ? (
                      <div className="w-2 h-2 rounded-full bg-primary shrink-0 mt-1.5" />
                    ) : (
                      /* No icon for AI — empty gutter reserved for alignment */
                      <div className="w-2 shrink-0" />
                    )}
                  </div>

                  {/* Content */}
                  <div className={`flex-1 min-w-0 pb-6 ${msg.role === 'assistant' ? 'border-l-2 border-primary/20 pl-4' : ''}`}>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-label-sm font-label-sm text-text-dim">
                        {msg.role === 'user' ? 'You' : modelDef?.name || 'Assistant'}
                      </span>
                    </div>
                    <div className="text-text-primary text-body-md font-body-md leading-relaxed">
                      <MarkdownContent text={msg.content} />
                    </div>
                    {isStreaming &&
                      msg.role === 'assistant' &&
                      msg.id === conversation.messages[conversation.messages.length - 1]?.id && (
                        <span className="blinking-cursor" />
                      )}
                  </div>
                </div>

                {/* Divider between messages */}
                {idx < conversation.messages.length - 1 && (
                  <div className="border-b border-border-subtle my-0 ml-9" />
                )}
              </div>
            ))
          )}

          {error && (
            <div className="flex gap-3 message-enter">
              <div className="flex flex-col items-center pt-1 w-6 shrink-0">
                <span className="material-symbols-outlined text-error text-base">
                  error
                </span>
              </div>
              <div className="text-error px-0 py-2 flex-1 min-w-0">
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

            {/* Image thumbnail strip */}
            {attachedImages.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-2">
                {attachedImages.map((img, i) => (
                  <div
                    key={i}
                    className="relative w-12 h-12 rounded-lg overflow-hidden border border-border-subtle bg-surface-container-high group/img"
                  >
                    <img
                      src={img}
                      alt={`Attached image ${i + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <button
                      onClick={() => removeImage(i)}
                      className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-surface border border-border-subtle rounded-full flex items-center justify-center opacity-0 group-hover/img:opacity-100 transition-opacity hover:bg-surface-hover"
                    >
                      <span className="material-symbols-outlined text-[12px] text-text-dim">close</span>
                    </button>
                  </div>
                ))}
                {attachedImages.length < 2 && (
                  <button
                    onClick={() => imageInputRef.current?.click()}
                    className="w-12 h-12 rounded-lg border border-dashed border-border-subtle flex items-center justify-center hover:border-primary/50 hover:bg-surface-container-high transition-all"
                  >
                    <span className="material-symbols-outlined text-[18px] text-text-dim">add</span>
                  </button>
                )}
              </div>
            )}

            <div className="bg-surface-hover border border-border-subtle group-focus-within:border-primary/50 group-focus-within:shadow-[0_0_15px_rgba(118,185,0,0.1)] rounded-xl flex items-end p-2 transition-all duration-300 relative z-10">
              {modelDef?.supportsVision && (
                <>
                  <input
                    ref={imageInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    multiple
                    className="hidden"
                    onChange={handleImageSelect}
                  />
                  <button
                    onClick={() => imageInputRef.current?.click()}
                    className="p-2 text-text-dim hover:text-primary transition-colors shrink-0 rounded-lg hover:bg-surface mb-1"
                  >
                    <span className="material-symbols-outlined">attach_file</span>
                  </button>
                </>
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
                disabled={(!input.trim() && attachedImages.length === 0) || isStreaming}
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
