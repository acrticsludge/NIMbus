// app/chat/page.tsx
'use client';

import { useState, useCallback, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useChat } from '@/hooks/use-chat';
import { getModelById } from '@/lib/models';

function ChatContent() {
  const searchParams = useSearchParams();
  const modelId = searchParams.get('model') || 'llama-3.1-nemotron-70b-instruct';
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

  const handleSend = useCallback(() => {
    const trimmed = input.trim();
    if (!trimmed || isStreaming) return;
    sendMessage(trimmed);
    setInput('');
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

  return (
    <main className="min-h-screen bg-[#0A0A0B] text-[#E8E8ED] flex flex-col">
      {/* Model info bar */}
      <div className="border-b border-[#242428] px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="text-sm text-[#888899] hover:text-[#76B900] transition-colors"
          >
            &larr; Models
          </Link>
          <span className="text-[#242428]">|</span>
          <span className="font-medium">
            {modelDef?.name || modelId}
          </span>
          <span className="text-xs text-[#76B900]">&#9679;</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-[#555566]">
            {messageCount} messages
          </span>
          <button
            onClick={resetConversation}
            className="text-xs text-[#888899] hover:text-[#76B900] transition-colors"
          >
            New chat
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-6 space-y-4 max-w-3xl mx-auto w-full">
        {conversation.messages.length === 0 ? (
          <div className="text-center text-[#555566] mt-24">
            <p className="text-lg">Ask anything.</p>
            <p className="text-sm mt-1">
              This is running on {modelDef?.name || modelId}
            </p>
          </div>
        ) : (
          conversation.messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[75%] rounded-xl px-4 py-2.5 ${
                  msg.role === 'user'
                    ? 'bg-[#76B900]/10 text-[#E8E8ED]'
                    : 'bg-[#141416] border border-[#242428] text-[#E8E8ED]'
                }`}
              >
                {msg.images && msg.images.length > 0 && (
                  <div className="flex gap-2 mb-2">
                    {msg.images.map((img, i) => (
                      <img
                        key={i}
                        src={img}
                        alt="Uploaded"
                        className="w-20 h-20 object-cover rounded-lg"
                      />
                    ))}
                  </div>
                )}
                <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
              </div>
            </div>
          ))
        )}

        {error && (
          <div className="bg-red-900/20 border border-red-800/40 rounded-xl px-4 py-3 text-sm text-red-300">
            {error}
          </div>
        )}
      </div>

      {/* Input bar */}
      <div className="border-t border-[#242428] px-4 py-4">
        <div className="max-w-3xl mx-auto w-full flex gap-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              modelDef?.supportsVision
                ? 'Message NIMbus... (paste an image or type)'
                : 'Message NIMbus...'
            }
            rows={1}
            className="flex-1 bg-[#141416] border border-[#242428] rounded-lg px-4 py-2.5 text-sm text-[#E8E8ED] placeholder-[#555566] focus:outline-none focus:border-[#76B900] resize-none"
            disabled={isStreaming}
          />
          {isStreaming ? (
            <button
              onClick={cancelStream}
              className="px-4 py-2.5 bg-red-900/30 text-red-300 rounded-lg text-sm hover:bg-red-900/50 transition-colors"
            >
              Stop
            </button>
          ) : (
            <button
              onClick={handleSend}
              disabled={!input.trim()}
              className="px-4 py-2.5 bg-[#76B900] text-black rounded-lg text-sm font-medium hover:bg-[#4A7A00] transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
            >
              Send
            </button>
          )}
        </div>
      </div>
    </main>
  );
}

export default function ChatPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#0A0A0B] text-[#E8E8ED] flex items-center justify-center">
          <p className="text-[#555566]">Loading...</p>
        </div>
      }
    >
      <ChatContent />
    </Suspense>
  );
}
