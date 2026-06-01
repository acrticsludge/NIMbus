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
      <body className="bg-background text-text-primary flex items-center justify-center min-h-screen">
        <div className="text-center space-y-4 p-8">
          <h1 className="text-2xl font-bold">Something went wrong</h1>
          <p className="text-text-secondary max-w-md">
            NIMbus encountered an unexpected error. Your conversation is saved
            locally.
          </p>
          <div className="flex gap-3 justify-center">
            <button
              onClick={reset}
              className="px-6 py-2 bg-primary-container text-on-primary rounded-lg font-medium hover:bg-primary-fixed-dim transition-colors"
            >
              Try again
            </button>
            <button
              onClick={() => (window.location.href = '/')}
              className="px-6 py-2 border border-border-subtle rounded-lg hover:bg-surface-hover transition-colors"
            >
              Back to home
            </button>
          </div>
          {process.env.NODE_ENV === 'development' && (
            <pre className="text-xs text-text-dim mt-4 text-left max-w-md overflow-auto">
              {error.message}
            </pre>
          )}
        </div>
      </body>
    </html>
  );
}
