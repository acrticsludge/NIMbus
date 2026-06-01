'use client';

import { useState, useRef, useEffect } from 'react';
import type { ConversationSummary } from '@/lib/chat';

export function ConversationRow({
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

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (renaming) return; // defer to input
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect();
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      className={`group flex items-center gap-1 px-4 py-2.5 mx-2 rounded-lg cursor-pointer transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:outline-none ${
        isActive
          ? 'bg-surface-hover text-text-primary'
          : 'text-text-secondary hover:bg-surface-hover hover:text-text-primary'
      }`}
      onClick={() => {
        if (!renaming) onSelect();
      }}
      onKeyDown={handleKeyDown}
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
            aria-label={`${summary.title} options`}
            className="opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 p-1 rounded hover:bg-surface-container-high text-text-dim hover:text-text-primary transition-all duration-150"
          >
            <span className="material-symbols-outlined text-[16px]">more_horiz</span>
          </button>
          {menuOpen && (
            <div
              className="absolute right-0 top-full mt-1 w-32 bg-surface border border-border-subtle rounded-lg shadow-lg py-1 z-50"
              role="menu"
            >
              <button
                role="menuitem"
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
                  role="menuitem"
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
