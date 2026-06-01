'use client';

import { useState, useCallback, Suspense, useRef, useEffect } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useChat } from '@/hooks/use-chat';
import { getModelById, MODELS } from '@/lib/models';
import { ByokPanel } from '@/components/byok-panel';
import { CommandPalette } from '@/components/command-palette';

function ChatContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const rawModelId = searchParams.get('model') || 'nvidia/nemotron-mini-4b-instruct';
  // If URL param points to an unknown model, fall back to the default
  const modelId = getModelById(rawModelId) ? rawModelId : 'nvidia/nemotron-mini-4b-instruct';
  const modelDef = getModelById(modelId);

  const {
    conversation,
    isStreaming,
    error,
    messageCount,
    sendMessage,
    cancelStream,
    resetConversation,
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
        resetConversation();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [resetConversation]);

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

  const handleNewChat = useCallback(() => {
    resetConversation();
  }, [resetConversation]);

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

        {/* Nav Links */}
        <div className="flex-1 py-4 flex flex-col gap-1 overflow-y-auto">
          <Link
            href="/"
            className="px-6 py-3 flex items-center gap-4 text-primary font-bold border-r-2 border-primary bg-surface-hover hover:text-text-primary transition-colors duration-200"
          >
            <span className="material-symbols-outlined">grid_view</span>
            <span className="text-body-md">Models</span>
          </Link>
          <button className="px-6 py-3 flex items-center gap-4 text-text-dim hover:bg-surface-hover hover:text-text-primary transition-colors duration-200 w-full text-left">
            <span className="material-symbols-outlined">history</span>
            <span className="text-body-md">History</span>
          </button>
          <button
            onClick={() => setByokOpen(true)}
            className="px-6 py-3 flex items-center gap-4 text-text-dim hover:bg-surface-hover hover:text-text-primary transition-colors duration-200 w-full text-left"
          >
            <span className="material-symbols-outlined">vpn_key</span>
            <span className="text-body-md">API Keys</span>
          </button>
          <a
            href="https://build.nvidia.com"
            target="_blank"
            rel="noopener noreferrer"
            className="px-6 py-3 flex items-center gap-4 text-text-dim hover:bg-surface-hover hover:text-text-primary transition-colors duration-200"
          >
            <span className="material-symbols-outlined">description</span>
            <span className="text-body-md">Documentation</span>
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
            conversation.messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} w-full message-enter`}
              >
                {msg.role === 'user' ? (
                  <div className="bg-surface-hover text-text-primary px-5 py-3 rounded-2xl rounded-tr-sm max-w-[85%] shadow-sm">
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                  </div>
                ) : (
                  <div className="flex justify-start w-full gap-4">
                    <div className="w-8 h-8 rounded shrink-0 bg-surface-hover border border-border-subtle flex items-center justify-center mt-1">
                      <span className="material-symbols-outlined text-primary text-[18px]">
                        smart_toy
                      </span>
                    </div>
                    <div className="bg-surface-container-low border border-border-subtle text-text-primary px-5 py-4 rounded-xl rounded-tl-sm max-w-[90%] shadow-sm">
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                      {isStreaming && msg.id === conversation.messages[conversation.messages.length - 1]?.id && (
                        <span className="blinking-cursor" />
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))
          )}

          {error && (
            <div className="flex justify-start w-full gap-4 message-enter">
              <div className="w-8 h-8 rounded shrink-0 bg-surface-hover border border-border-subtle flex items-center justify-center mt-1">
                <span className="material-symbols-outlined text-error-red text-[18px]">
                  error
                </span>
              </div>
              <div className="bg-[#1A0505] border border-error-red/30 text-error px-5 py-4 rounded-xl rounded-tl-sm max-w-[90%] shadow-sm">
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
        onNewChat={handleNewChat}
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
