import { useEffect, useState, useCallback } from 'react';
import { BrowserRouter as Router, Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import { App as CapApp } from '@capacitor/app';
import Layout from '@/components/Layout';
import Dashboard from '@/pages/Dashboard';
import Learn from '@/pages/Learn';
import WrongWords from '@/pages/WrongWords';
import Dictionaries from '@/pages/Dictionaries';
import Settings from '@/pages/Settings';
import SplashScreen from '@/components/SplashScreen';

function BackButtonHandler() {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    let removed = false;
    CapApp.addListener('backButton', () => {
      if (removed) return;
      if (location.pathname === '/') {
        CapApp.exitApp();
      } else {
        navigate(-1);
      }
    }).then((handle) => {
      if (removed) handle.remove();
    });

    return () => {
      removed = true;
    };
  }, [navigate, location.pathname]);

  return null;
}

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const handleSplashFinish = useCallback(() => setShowSplash(false), []);

  return (
    <>
      {showSplash && <SplashScreen onFinish={handleSplashFinish} />}
      <Router>
        <BackButtonHandler />
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/wrong-words" element={<WrongWords />} />
            <Route path="/dictionaries" element={<Dictionaries />} />
            <Route path="/settings" element={<Settings />} />
          </Route>
          <Route path="/learn" element={<Learn />} />
        </Routes>
      </Router>
    </>
  );
}
