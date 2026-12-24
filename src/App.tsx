import React, { useState, useEffect, Suspense, lazy } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CurrencyProvider } from './context/CurrencyContext';
import { ShiftProvider } from './context/ShiftContext';
import { PantryProvider } from './context/PantryContext';
import { MenuProvider } from './context/MenuContext';
import { OperationsProvider } from './context/OperationsContext';
import { WebOrdersProvider } from './context/WebOrdersContext';
import { usePWAInstall } from './hooks/usePWAInstall';
import { ActiveTab } from './types';

import { LoginView } from './components/auth/LoginView';
import { RegisterTenantView } from './components/auth/RegisterTenantView';
import { PendingApprovalView } from './components/auth/PendingApprovalView';
import { SubscriptionBlockedView } from './components/common/SubscriptionBlockedView';
import { Header } from './components/common/Header';
import { Sidebar, NAV_ITEMS } from './components/common/Sidebar';
import { BottomNav } from './components/common/BottomNav';
import { POSView } from './components/pos/POSView';
import { AboutModal } from './components/about/AboutModal';

const PublicMenuView = lazy(() =>
  import('./components/public-menu/PublicMenuView').then((m) => ({ default: m.PublicMenuView }))
);
const ShiftsView = lazy(() =>
  import('./components/shifts/ShiftsView').then((m) => ({ default: m.ShiftsView }))
);
const KDSView = lazy(() =>
  import('./components/kds/KDSView').then((m) => ({ default: m.KDSView }))
);
const WebOrdersView = lazy(() =>
  import('./components/web-orders/WebOrdersView').then((m) => ({ default: m.WebOrdersView }))
);
const MenuView = lazy(() =>
  import('./components/menu/MenuView').then((m) => ({ default: m.MenuView }))
);
const PantryView = lazy(() =>
  import('./components/pantry/PantryView').then((m) => ({ default: m.PantryView }))
);
const ReportsView = lazy(() =>
  import('./components/reports/ReportsView').then((m) => ({ default: m.ReportsView }))
);
const SettingsView = lazy(() =>
  import('./components/settings/SettingsView').then((m) => ({ default: m.SettingsView }))
);
const SuperAdminModal = lazy(() =>
  import('./components/superadmin/SuperAdminModal').then((m) => ({ default: m.SuperAdminModal }))
);

function getPublicMenuSlugFromUrl(): string | null {
  const path = window.location.pathname || '';
  const match = path.match(/^\/m\/([a-z0-9-]+)\/?$/i);
  return match ? match[1].toLowerCase() : null;
}

const AppContent: React.FC = () => {
  const {
    user,
    authLoading,
    userRole,
    isSubscriptionActive,
    isPendingApproval,
    needsRegistration,
  } = useAuth();

  const { isInstalled, triggerInstall } = usePWAInstall();
  const [activeTab, setActiveTab] = useState<ActiveTab>('pos');
  const [isAboutOpen, setIsAboutOpen] = useState(false);
  const [isSuperAdminOpen, setIsSuperAdminOpen] = useState(false);

  useEffect(() => {
    const allowed = NAV_ITEMS.filter((i) => i.roles.includes(userRole)).map((i) => i.id);
    if (allowed.length > 0 && !allowed.includes(activeTab)) {
      setActiveTab(allowed[0]);
    }
  }, [userRole, activeTab]);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-brand-slate-950 flex flex-col items-center justify-center text-white space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-white p-2 flex items-center justify-center animate-pulse shadow-lg shadow-brand-flame-500/20">
          <img src="/logo.png" alt="ComercioPro Food" className="w-full h-full object-contain" />
        </div>
        <p className="text-xs text-slate-400 font-bold tracking-wide">
          Cargando ComercioPro Food...
        </p>
      </div>
    );
  }

  if (!user) return <LoginView />;
  if (needsRegistration) return <RegisterTenantView />;
  if (isPendingApproval) return <PendingApprovalView />;
  if (!isSubscriptionActive) return <SubscriptionBlockedView />;

  return (
    <div className="min-h-screen flex flex-col bg-brand-pearl selection:bg-brand-flame-500 selection:text-white">
      <Header
        onOpenAbout={() => setIsAboutOpen(true)}
        onOpenSuperAdmin={() => setIsSuperAdminOpen(true)}
        onOpenInstall={triggerInstall}
        onNavigateTab={setActiveTab}
        isInstalled={isInstalled}
      />

      <div className="flex-1 flex overflow-hidden">
        <Sidebar
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          onOpenAbout={() => setIsAboutOpen(true)}
        />

        <main className="flex-1 overflow-hidden">
          <Suspense
            fallback={
              <div className="h-[calc(100vh-4rem)] flex items-center justify-center">
                <div className="w-8 h-8 border-2 border-brand-flame-600 border-t-transparent rounded-full animate-spin" />
              </div>
            }
          >
            {activeTab === 'pos' && <POSView onNavigateTab={setActiveTab} />}
            {activeTab === 'kds' && <KDSView />}
            {activeTab === 'web_orders' && <WebOrdersView onNavigateTab={setActiveTab} />}
            {activeTab === 'shifts' && <ShiftsView />}
            {activeTab === 'menu' && <MenuView onOpenPantry={() => setActiveTab('pantry')} />}
            {activeTab === 'pantry' && <PantryView />}
            {activeTab === 'settings' && (
              <SettingsView
                onOpenAbout={() => setIsAboutOpen(true)}
                onOpenSuperAdmin={() => setIsSuperAdminOpen(true)}
              />
            )}
            {activeTab === 'reports' && <ReportsView />}
          </Suspense>
        </main>
      </div>

      <BottomNav activeTab={activeTab} setActiveTab={setActiveTab} />

      <AboutModal isOpen={isAboutOpen} onClose={() => setIsAboutOpen(false)} />

      {isSuperAdminOpen && (
        <Suspense fallback={null}>
          <SuperAdminModal
            isOpen={isSuperAdminOpen}
            onClose={() => setIsSuperAdminOpen(false)}
          />
        </Suspense>
      )}
    </div>
  );
};

export function App() {
  const publicSlug = getPublicMenuSlugFromUrl();

  // Ruta pública del Menú Digital QR (/m/:slug) — sin requerir login
  if (publicSlug) {
    return (
      <Suspense
        fallback={
          <div className="min-h-screen bg-brand-slate-950 flex items-center justify-center text-white text-xs font-bold">
            Cargando Menú...
          </div>
        }
      >
        <PublicMenuView slug={publicSlug} />
      </Suspense>
    );
  }

  return (
    <AuthProvider>
      <CurrencyProvider>
        <ShiftProvider>
          <PantryProvider>
            <MenuProvider>
              <OperationsProvider>
                <WebOrdersProvider>
                  <AppContent />
                </WebOrdersProvider>
              </OperationsProvider>
            </MenuProvider>
          </PantryProvider>
        </ShiftProvider>
      </CurrencyProvider>
    </AuthProvider>
  );
}

export default App;
