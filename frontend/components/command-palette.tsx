'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import type { Model } from '@/lib/models';
import { MODELS } from '@/lib/models';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  currentModelId: string;
  onSelectModel: (modelId: string) => void;
  onNewChat: () => void;
}

export function CommandPalette({
  open,
  onClose,
  currentModelId,
  onSelectModel,
  onNewChat,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      setQuery('');
    }
  }, [open]);

  const filtered = MODELS.filter(
    (m) =>
      m.name.toLowerCase().includes(query.toLowerCase()) ||
      m.category.toLowerCase().includes(query.toLowerCase())
  );

  const handleSelect = useCallback(
    (modelId: string) => {
      onSelectModel(modelId);
      onClose();
    },
    [onSelectModel, onClose]
  );

  const handleNewChat = useCallback(() => {
    onNewChat();
    onClose();
  }, [onNewChat, onClose]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (!open) return;
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  return (
    <div
      className={`fixed inset-0 z-50 flex items-start justify-center pt-[153px] transition-opacity duration-300 ${
        open ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-[#0A0A0B]/80 backdrop-blur-[32px]"
        onClick={onClose}
      />

      {/* Modal */}
      <div
        className={`bg-surface border border-primary w-full max-w-2xl rounded-xl shadow-[0_0_40px_rgba(118,185,0,0.1)] relative z-10 flex flex-col overflow-hidden transition-all duration-200 ease-out ${
          open ? 'scale-100 opacity-100' : 'scale-95 opacity-0'
        }`}
      >
        {/* Search Input */}
        <div className="flex items-center px-4 py-3 border-b border-border-subtle bg-surface-hover">
          <span className="material-symbols-outlined text-text-dim mr-3">
            search
          </span>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search models or commands..."
            className="flex-1 bg-transparent border-none text-text-primary font-body-md text-body-md focus:ring-0 placeholder:text-text-dim outline-none"
          />
          <span className="font-code-md text-code-md border border-border-subtle rounded px-1.5 py-0.5 text-text-dim text-[10px]">
            ESC
          </span>
        </div>

        {/* List */}
        <div className="max-h-[400px] overflow-y-auto p-2">
          <div className="px-3 py-2 text-label-sm font-label-sm text-text-secondary uppercase tracking-wider">
            Models
          </div>
          {filtered.map((model) => (
            <button
              key={model.id}
              onClick={() => handleSelect(model.id)}
              className={`w-full text-left flex items-center justify-between px-3 py-3 rounded-lg group transition-colors mt-1 border ${
                model.id === currentModelId
                  ? 'bg-surface-hover border-border-subtle'
                  : 'border-transparent hover:bg-surface-hover hover:border-border-subtle'
              }`}
            >
              <div className="flex items-center gap-3">
                <div
                  className={`w-2 h-2 rounded-full ${
                    model.id === currentModelId
                      ? 'bg-primary shadow-[0_0_8px_rgba(118,185,0,0.6)]'
                      : 'bg-transparent border border-border-subtle'
                  }`}
                />
                <div>
                  <div className="font-body-md text-body-md text-text-primary font-semibold group-hover:text-primary transition-colors">
                    {model.name}
                  </div>
                  <div className="font-label-xs text-label-xs text-text-dim">
                    {model.tagline}
                  </div>
                </div>
              </div>
              {model.id === currentModelId && (
                <span className="material-symbols-outlined text-text-dim group-hover:text-primary transition-colors">
                  check
                </span>
              )}
            </button>
          ))}

          <div className="px-3 py-2 mt-4 text-label-sm font-label-sm text-text-secondary uppercase tracking-wider border-t border-border-subtle pt-4">
            Actions
          </div>
          <button
            onClick={handleNewChat}
            className="w-full text-left flex items-center justify-between px-3 py-3 rounded-lg hover:bg-surface-hover group transition-colors border border-transparent hover:border-border-subtle"
          >
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-text-dim">
                add_comment
              </span>
              <div className="font-body-md text-body-md text-text-primary">
                New Chat
              </div>
            </div>
            <span className="font-code-md text-code-md border border-border-subtle rounded px-1.5 py-0.5 text-text-dim text-[10px]">
              Ctrl+N
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
