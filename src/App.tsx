import { useEffect, useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import BottomNav from './components/BottomNav';
import Schedule from './pages/Schedule';
import Dashboard from './pages/Dashboard';
import Availability from './pages/Availability';
import Settings from './pages/Settings';
import Admin from './pages/Admin';
import Onboarding from './pages/Onboarding';
import { useAuth } from './context/AuthContext';
import { hasCompletedOnboarding } from './lib/device';
import { syncPushSubscription } from './lib/push';

export default function App() {
  const { auth, loading } = useAuth();
  const [onboarded, setOnboarded] = useState(hasCompletedOnboarding());

  useEffect(() => {
    if (auth && onboarded) {
      syncPushSubscription();
    }
  }, [auth, onboarded]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-3xl">
        🐯
      </div>
    );
  }

  if (!auth || !onboarded) {
    return <Onboarding onComplete={() => setOnboarded(true)} />;
  }

  return (
    <div className="min-h-screen bg-tiger-black pb-20">
      <Routes>
        <Route path="/" element={<Schedule />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/wer-kann-wann" element={<Availability />} />
        <Route path="/einstellungen" element={<Settings />} />
        <Route path="/admin" element={<Admin />} />
      </Routes>
      <BottomNav />
    </div>
  );
}
