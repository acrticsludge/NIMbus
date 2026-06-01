// app/page.tsx
'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { Model } from '@/lib/models';

export default function HomePage() {
  const [models, setModels] = useState<Model[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/models')
      .then((r) => r.json())
      .then((d) => setModels(d.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const categoryBadge = (cat: string) => {
    const colors: Record<string, string> = {
      chat: 'bg-blue-900/50 text-blue-300',
      reasoning: 'bg-green-900/50 text-green-300',
      vision: 'bg-purple-900/50 text-purple-300',
    };
    return colors[cat] || 'bg-gray-800 text-gray-300';
  };

  return (
    <main className="min-h-screen bg-[#0A0A0B] text-[#E8E8ED]">
      <div className="max-w-4xl mx-auto px-6 py-12">
        <div className="flex items-center justify-between mb-12">
          <h1 className="text-2xl font-bold tracking-tight">
            NIM<span className="text-[#76B900]">bus</span>
          </h1>
          <span className="text-sm text-[#555566]">
            {loading ? '' : `${models.length} models`}
          </span>
        </div>

        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="bg-[#141416] border border-[#242428] rounded-xl p-6 animate-pulse h-28"
              />
            ))}
          </div>
        ) : (
          <div className="grid gap-4">
            {models.map((model) => (
              <Link
                key={model.id}
                href={`/chat?model=${model.id}`}
                className="group block bg-[#141416] border border-[#242428] rounded-xl p-6 hover:border-[#76B900]/50 hover:bg-[#1C1C1F] transition-all duration-200"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h2 className="text-lg font-semibold group-hover:text-[#76B900] transition-colors">
                      {model.name}
                    </h2>
                    <p className="text-sm text-[#888899] mt-1">
                      {model.tagline}
                    </p>
                  </div>
                  <span
                    className={`text-xs font-medium px-2.5 py-1 rounded-full ${categoryBadge(model.category)}`}
                  >
                    {model.category}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}

        <p className="text-center text-xs text-[#555566] mt-12">
          Powered by NVIDIA NIM
        </p>
      </div>
    </main>
  );
}
