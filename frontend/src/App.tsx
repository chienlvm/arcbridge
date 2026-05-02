import { WagmiProvider } from 'wagmi';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createAppKit } from '@reown/appkit/react'
import { HelmetProvider } from 'react-helmet-async';
import { config, projectId, networks, wagmiAdapter } from './config/wagmi';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { LandingPage } from './pages/LandingPage';
import { BridgePage } from './pages/BridgePage';
import { MessengerPage } from './pages/MessengerPage';
import { StaticPage } from './pages/StaticPage';
import { Navbar } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';
import { useRealtimeUpdates } from './hooks/useRealtimeUpdates';
import { useAuth } from './hooks/useAuth';
import { TransactionRecoveryBanner } from './components/TransactionRecoveryBanner';
import { ToastContainer } from './components/common/ToastContainer';
import axios from 'axios';

import { sepolia } from '@reown/appkit/networks'

// ---------------------------------------------------------------------------
// GLOBAL FETCH & AXIOS INTERCEPTORS
// Fixes CORS error: "Request header field x-user-agent is not allowed"
// ---------------------------------------------------------------------------

// 1. Fetch Interceptor
const originalFetch = window.fetch;
window.fetch = function (input, init) {
  if (init && init.headers) {
    const newHeaders = new Headers();
    const oldHeaders = new Headers(init.headers);
    oldHeaders.forEach((value, key) => {
      if (key.toLowerCase() !== 'x-user-agent') {
        newHeaders.set(key, value);
      }
    });
    return originalFetch(input, { ...init, headers: newHeaders });
  }
  return originalFetch(input, init);
};

// 2. Axios Interceptor
axios.interceptors.request.use((config) => {
  if (config.headers) {
    delete config.headers['x-user-agent'];
    delete config.headers['X-User-Agent'];
  }
  return config;
});

// Initialize AppKit
createAppKit({
  adapters: [wagmiAdapter],
  networks,
  projectId,
  defaultNetwork: sepolia, // Force start on Sepolia testnet
  metadata: {
    name: 'Arc Bridge',
    description: 'Native Cross-Chain Interoperability',
    url: 'https://arc-bridge.network',
    icons: ['https://avatars.githubusercontent.com/u/37784886']
  },
  features: {
    analytics: true
  }
})

const queryClient = new QueryClient();

function AppContent() {
  useRealtimeUpdates();
  useAuth(); // Auto SIWE sign-in when wallet connects
  
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/token" element={<BridgePage />} />
          <Route path="/arcmessage" element={<MessengerPage />} />
          
          {/* Static Pages */}
          <Route path="/protocol" element={<StaticPage />} />
          <Route path="/docs" element={<StaticPage />} />
          <Route path="/cctp" element={<StaticPage />} />
          <Route path="/governance" element={<StaticPage />} />
          <Route path="/audit" element={<StaticPage />} />
          <Route path="/ecosystem" element={<StaticPage />} />
          <Route path="/network" element={<StaticPage />} />
          <Route path="/scan" element={<StaticPage />} />
          <Route path="/dev" element={<StaticPage />} />
          <Route path="/bounty" element={<StaticPage />} />
          <Route path="/privacy" element={<StaticPage />} />
          <Route path="/terms" element={<StaticPage />} />
        </Routes>
      </main>
      <Footer />
      <TransactionRecoveryBanner />
      <ToastContainer />
    </div>
  );
}

function App() {
  return (
    <HelmetProvider>
      <WagmiProvider config={config}>
        <QueryClientProvider client={queryClient}>
          <Router>
            <AppContent />
          </Router>
        </QueryClientProvider>
      </WagmiProvider>
    </HelmetProvider>
  );
}

export default App;
