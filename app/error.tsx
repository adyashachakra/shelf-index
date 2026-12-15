'use client';

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="si-wrap si-page">
      <h1 className="si-h1">This page could not be loaded</h1>
      <p className="mt-3">Something went wrong on our side. Your audit progress, if any, is saved.</p>
      <button type="button" onClick={() => reset()} className="btn mt-6">
        Try again
      </button>
    </div>
  );
}
