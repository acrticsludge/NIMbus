// app/error.tsx
'use client';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html>
      <body className="bg-[#0A0A0B] text-[#E8E8ED] flex items-center justify-center min-h-screen">
        <div className="text-center space-y-4 p-8">
          <h1 className="text-2xl font-bold">Something went wrong</h1>
          <p className="text-[#888899] max-w-md">
            NIMbus encountered an unexpected error. Your conversation is saved
            locally.
          </p>
          <div className="flex gap-3 justify-center">
            <button
              onClick={reset}
              className="px-6 py-2 bg-[#76B900] text-black rounded-lg font-medium hover:bg-[#4A7A00] transition-colors"
            >
              Try again
            </button>
            <button
              onClick={() => (window.location.href = '/')}
              className="px-6 py-2 border border-[#242428] rounded-lg hover:bg-[#141416] transition-colors"
            >
              Back to home
            </button>
          </div>
          {process.env.NODE_ENV === 'development' && (
            <pre className="text-xs text-[#555566] mt-4 text-left max-w-md overflow-auto">
              {error.message}
            </pre>
          )}
        </div>
      </body>
    </html>
  );
}
