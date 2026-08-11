import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { markOnboardingComplete } from '../lib/device';
import CodeStep from '../components/onboarding/CodeStep';
import PersonStep from '../components/onboarding/PersonStep';
import PushStep from '../components/onboarding/PushStep';

type Step = 1 | 2 | 3;

interface OnboardingProps {
  onComplete: () => void;
}

export default function Onboarding({ onComplete }: OnboardingProps) {
  const { auth, register } = useAuth();
  const [step, setStep] = useState<Step>(auth ? 3 : 1);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handlePick(userId: string) {
    setError(null);
    setPending(true);
    try {
      await register(code, userId);
      setStep(3);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Registrierung fehlgeschlagen.');
      setStep(1);
    } finally {
      setPending(false);
    }
  }

  function finish() {
    markOnboardingComplete();
    onComplete();
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-6">
      {step === 1 && <CodeStep code={code} setCode={setCode} error={error} onNext={() => setStep(2)} />}
      {step === 2 && <PersonStep pending={pending} onPick={handlePick} onBack={() => setStep(1)} />}
      {step === 3 && <PushStep onFinish={finish} />}
    </div>
  );
}
