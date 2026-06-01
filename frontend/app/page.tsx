'use client';

import { useEffect, useState, useRef } from 'react';
import Link from 'next/link';
import type { Model } from '@/lib/models';
import { ByokPanel } from '@/components/byok-panel';

const MODEL_ICONS: Record<string, string> = {
  reasoning: 'psychiatry',
  chat: 'forum',
  vision: 'visibility',
};

export default function HomePage() {
  const [models, setModels] = useState<Model[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [byokOpen, setByokOpen] = useState(false);
  const cardRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  // Ref-based state snapshot so the keyboard handler never needs to be recreated
  const stateRef = useRef({ byokOpen, models, selectedIndex });
  stateRef.current = { byokOpen, models, selectedIndex };

  useEffect(() => {
    fetch('/api/models')
      .then((r) => r.json())
      .then((d) => setModels(d.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  // Keyboard handler — attached ONCE via ref-based state reads
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const { byokOpen: open, models: mods, selectedIndex: idx } =
        stateRef.current;
      if (open) return;

      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => Math.min(prev + 1, mods.length - 1));
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => Math.max(prev - 1, 0));
      } else if (e.key === 'Enter' && mods[idx]) {
        e.preventDefault();
        window.location.href = `/chat?model=${mods[idx].id}`;
      } else if (e.key === 'g' || e.key === 'G') {
        e.preventDefault();
        setByokOpen(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    cardRefs.current[selectedIndex]?.focus();
  }, [selectedIndex, loading]);

  return (
    <main className="bg-background text-text-primary min-h-screen flex flex-col">
      {/* Top Navigation */}
      <header className="w-full flex justify-between items-center px-margin-mobile md:px-margin-desktop py-6 fixed top-0 left-0 z-50">
        <Link href="/" className="flex items-center gap-2 cursor-pointer">
          <span className="font-code-md text-2xl md:text-3xl font-bold tracking-tight text-text-primary">
            NIM<span className="text-primary-container">bus</span>
          </span>
        </Link>
        <button
          onClick={() => setByokOpen(true)}
          aria-label="Settings"
          className="text-text-secondary hover:text-primary transition-colors duration-200 cursor-pointer active:scale-95 flex items-center justify-center p-2 rounded-lg hover:bg-surface-container-high focus-ring"
        >
          <span className="material-symbols-outlined">settings</span>
        </button>
      </header>

      {/* Main Content Canvas */}
      <main className="flex-grow flex flex-col items-center justify-center px-margin-mobile md:px-margin-desktop pt-24 pb-20 w-full max-w-[1200px] mx-auto">
        <div className="text-center mb-12">
          <h1 className="text-headline-xl font-headline-xl text-text-primary mb-4">
            Select a Model
          </h1>
          <p className="text-body-md font-body-md text-text-secondary max-w-2xl mx-auto">
            Choose a high-performance NVIDIA language model to begin your session.
          </p>
        </div>

        {/* Bento Grid / Cards */}
        <div
          aria-label="Model Selection"
          className="grid grid-cols-1 md:grid-cols-3 gap-bento-gap w-full max-w-5xl"
          role="radiogroup"
        >
          {loading
            ? [1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="flex flex-col text-left bg-surface-container-low border border-border-subtle rounded-xl p-6 animate-pulse h-48"
                />
              ))
            : models.map((model, index) => (
                <Link
                  key={model.id}
                  href={`/chat?model=${model.id}`}
                  aria-checked={index === selectedIndex}
                  className={`model-card flex flex-col text-left bg-surface-container-low border border-border-subtle rounded-xl p-6 transition-all duration-300 glow-hover focus-ring group h-full relative overflow-hidden ${
                    index === 1 ? 'md:translate-y-4' : index === 2 ? 'md:translate-y-8' : ''
                  }`}
                  role="radio"
                  tabIndex={index === selectedIndex ? 0 : -1}
                >
                  {/* Top gradient line */}
                  <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-primary-container to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

                  {/* Icon + Badge */}
                  <div className="flex justify-between items-start mb-4">
                    <span className="material-symbols-outlined text-text-primary text-3xl mb-2">
                      {MODEL_ICONS[model.category] || 'smart_toy'}
                    </span>
                    <span className="inline-flex items-center px-2 py-1 rounded bg-surface-container-high border border-border-subtle text-label-xs font-label-xs text-text-primary uppercase tracking-widest">
                      {model.category}
                    </span>
                  </div>

                  {/* Content */}
                  <h2 className="text-headline-lg-mobile font-headline-lg-mobile text-text-primary mb-2">
                    {model.name}
                  </h2>
                  <p className="text-body-md font-body-md text-text-secondary flex-grow">
                    {model.tagline}
                  </p>

                  {/* Hover CTA */}
                  <div className="mt-6 flex items-center text-primary opacity-0 group-hover:opacity-100 transition-opacity duration-300 text-label-sm font-label-sm">
                    Select Model
                    <span className="material-symbols-outlined ml-1 text-sm">
                      arrow_forward
                    </span>
                  </div>
                </Link>
              ))}
        </div>
      </main>

      {/* Free messages indicator */}
      <div className="fixed bottom-6 right-margin-mobile md:right-margin-desktop text-right">
        <p className="text-label-sm font-label-sm text-text-secondary flex items-center justify-end gap-2">
          <span className="w-2 h-2 rounded-full bg-primary-container inline-block" />
          30 free messages today
        </p>
      </div>

      {/* Hidden footer */}
      <footer className="w-full py-unit px-margin-desktop flex justify-center items-center opacity-0 hover:opacity-100 transition-opacity duration-300 fixed bottom-0 bg-gradient-to-t from-surface-container-lowest to-transparent pb-4 pt-12 z-40">
        <p className="text-label-xs font-label-xs text-text-dim uppercase tracking-widest">
          &copy; 2024 NIMbus Tech. Powered by NVIDIA NIM.
        </p>
      </footer>

      {/* BYOK Panel */}
      <ByokPanel open={byokOpen} onClose={() => setByokOpen(false)} />
    </main>
  );
}
