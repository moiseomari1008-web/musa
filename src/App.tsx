import React, { useState } from 'react';
import { AuthProvider } from './context/AuthContext.tsx';
import { ThemeProvider } from './context/ThemeContext.tsx';
import { Preloader } from './components/Preloader.tsx';
import { PublicSite } from './pages/PublicSite.tsx';
import { AdminApp } from './pages/AdminApp.tsx';

export default function App() {
  const [space, setSpace] = useState<'public' | 'admin'>('public');

  return (
    <ThemeProvider>
      <AuthProvider>
        <Preloader />
        {space === 'public' ? (
          <PublicSite onOpenAdmin={() => setSpace('admin')} />
        ) : (
          <AdminApp onBackToPublic={() => setSpace('public')} />
        )}
      </AuthProvider>
    </ThemeProvider>
  );
}
