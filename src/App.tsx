import { Route, Routes } from 'react-router-dom';
import BottomNav from './components/BottomNav';
import Schedule from './pages/Schedule';
import Dashboard from './pages/Dashboard';
import Settings from './pages/Settings';
import Admin from './pages/Admin';

export default function App() {
  return (
    <div className="min-h-screen bg-tiger-black pb-20">
      <Routes>
        <Route path="/" element={<Schedule />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/einstellungen" element={<Settings />} />
        <Route path="/admin" element={<Admin />} />
      </Routes>
      <BottomNav />
    </div>
  );
}
