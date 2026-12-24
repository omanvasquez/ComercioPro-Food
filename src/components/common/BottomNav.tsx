import React from 'react';
import { ActiveTab } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { useOperations } from '../../context/OperationsContext';
import { NAV_ITEMS } from './Sidebar';

interface BottomNavProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, setActiveTab }) => {
  const { userRole } = useAuth();
  const { orders } = useOperations();
  const allowedItems = NAV_ITEMS.filter((item) => item.roles.includes(userRole));
  const kdsBadge = orders.filter(
    (o) =>
      o.paymentStatus !== 'anulada' &&
      (o.kitchenStatus === 'pendiente' || o.kitchenStatus === 'preparando')
  ).length;

  // En móvil mostramos los primeros 5 accesos más importantes en la barra inferior
  const mobileTabs =
    userRole === 'owner'
      ? allowedItems.filter((i) =>
          ['pos', 'kds', 'shifts', 'menu', 'settings'].includes(i.id)
        )
      : allowedItems.slice(0, 5);

  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 bg-brand-slate-900 border-t border-slate-800 px-1 py-1.5 flex items-center justify-around z-40">
      {mobileTabs.map((item) => {
        const Icon = item.icon;
        const isActive = activeTab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveTab(item.id)}
            className={`relative flex flex-col items-center justify-center px-2.5 py-1 rounded-xl min-w-[58px] transition ${
              isActive ? 'text-brand-flame-400 bg-brand-flame-500/15' : 'text-slate-400'
            }`}
          >
            <Icon className="w-5 h-5" />
            {item.id === 'kds' && kdsBadge > 0 && (
              <span className="absolute top-0.5 right-2 px-1.5 rounded-full bg-brand-flame-500 text-white text-[9px] font-black">
                {kdsBadge}
              </span>
            )}
            <span className="text-[10px] font-bold mt-0.5">{item.shortLabel}</span>
          </button>
        );
      })}
    </nav>
  );
};
