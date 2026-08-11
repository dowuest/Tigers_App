import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabaseClient';
import type { AuthedUser } from '../../lib/device';

interface PersonStepProps {
  pending: boolean;
  onPick: (userId: string) => void;
  onBack: () => void;
}

export default function PersonStep({ pending, onPick, onBack }: PersonStepProps) {
  const [people, setPeople] = useState<AuthedUser[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    supabase
      .from('users')
      .select('id, name, color, emoji')
      .order('name')
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) {
          setLoadError('Personen konnten nicht geladen werden.');
          return;
        }
        setPeople(data ?? []);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="w-full max-w-sm animate-pop-in text-center">
      <h1 className="font-display text-3xl font-bold text-tiger-yellow">Wer bist du?</h1>
      <p className="mt-2 text-white/70">Wähl deine Karte aus.</p>

      {loadError && <p className="mt-6 text-sm text-red-400">{loadError}</p>}

      <div className="mt-8 flex flex-col gap-4">
        {people.map((person) => (
          <button
            key={person.id}
            disabled={pending}
            onClick={() => onPick(person.id)}
            className="flex items-center gap-4 rounded-2xl border-2 bg-tiger-card p-5 text-left transition active:scale-95 disabled:opacity-50"
            style={{ borderColor: person.color }}
          >
            <span className="text-4xl">{person.emoji}</span>
            <span className="font-display text-2xl font-semibold" style={{ color: person.color }}>
              {person.name}
            </span>
          </button>
        ))}
      </div>

      <button onClick={onBack} className="mt-6 text-sm text-white/50 underline underline-offset-2">
        Zurück zum Code
      </button>
    </div>
  );
}
