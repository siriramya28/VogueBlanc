"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="page">
      <p className="eyebrow">VOGUEBLANC</p>
      <h1>Let’s try that again.</h1>
      <p>
        Something interrupted this page. Your saved looks are still in your
        account.
      </p>
      <button className="button dark" onClick={reset}>
        Try again
      </button>
    </main>
  );
}
