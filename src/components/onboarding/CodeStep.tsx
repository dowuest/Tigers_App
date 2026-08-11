import { useState, type FormEvent } from 'react';

interface CodeStepProps {
  code: string;
  setCode: (code: string) => void;
  error: string | null;
  onNext: () => void;
}

export default function CodeStep({ code, setCode, error, onNext }: CodeStepProps) {
  const [touched, setTouched] = useState(false);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (code.trim().length > 0) {
      onNext();
    }
  }

  return (
    <div className="w-full max-w-sm animate-pop-in text-center">
      <div className="text-6xl">🐯</div>
      <h1 className="mt-4 font-display text-3xl font-bold text-tiger-yellow">Tigers Ticket Tracker</h1>
      <p className="mt-2 text-white/70">Gib den gemeinsamen Zugangscode ein, um loszulegen.</p>

      <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-3">
        <input
          autoFocus
          inputMode="text"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Zugangscode"
          className="rounded-2xl border border-white/15 bg-tiger-card px-5 py-4 text-center text-lg tracking-widest text-white outline-none focus:border-tiger-yellow"
        />
        {touched && code.trim().length === 0 && (
          <p className="text-sm text-red-400">Bitte einen Code eingeben.</p>
        )}
        {error && <p className="text-sm text-red-400">{error}</p>}
        <button
          type="submit"
          className="mt-2 rounded-2xl bg-tiger-yellow py-4 text-lg font-bold text-tiger-black transition active:scale-95"
        >
          Weiter
        </button>
      </form>
    </div>
  );
}
