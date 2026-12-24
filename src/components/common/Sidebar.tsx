import React from 'react';
import {
  UtensilsCrossed,
  ChefHat,
  Globe,
  Clock,
  BookOpen,
  Package,
  BarChart3,
  Settings,
} from 'lucide-react';
import { ActiveTab, UserRole } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { useShift } from '../../context/ShiftContext';
import { useOperations } from '../../context/OperationsContext';
import { useWebOrders } from '../../context/WebOrdersContext';

interface SidebarProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
}

export interface NavItemDef {
  id: ActiveTab;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
  roles: UserRole[];
}

export const NAV_ITEMS: NavItemDef[] = [
  {
    id: 'pos',
    label: 'Caja / Pedidos',
    shortLabel: 'Caja',
    icon: UtensilsCrossed,
    roles: ['owner', 'cajero', 'mesonero'],
  },
  {
    id: 'kds',
    label: 'Cocina (KDS)',
    shortLabel: 'Cocina',
    icon: ChefHat,
    roles: ['owner', 'cajero', 'mesonero', 'cocina'],
  },
  {
    id: 'web_orders',
    label: 'Pedidos Web',
    shortLabel: 'Web',
    icon: Globe,
    roles: ['owner', 'cajero'],
  },
  {
    id: 'shifts',
    label: 'Turnos / Caja',
    shortLabel: 'Turno',
    icon: Clock,
    roles: ['owner', 'cajero'],
  },
  {
    id: 'menu',
    label: 'Menú y Combos',
    shortLabel: 'Menú',
    icon: BookOpen,
    roles: ['owner'],
  },
  {
    id: 'pantry',
    label: 'Despensa / Insumos',
    shortLabel: 'Despensa',
    icon: Package,
    roles: ['owner'],
  },
  {
    id: 'reports',
    label: 'Reportes y Cierres',
    shortLabel: 'Reportes',
    icon: BarChart3,
    roles: ['owner', 'cajero'],
  },
  {
    id: 'settings',
    label: 'Configuración',
    shortLabel: 'Ajustes',
    icon: Settings,
    roles: ['owner'],
  },
];

export const Sidebar: React.FC<SidebarProps> = ({ activeTab, setActiveTab }) => {
  const { userRole } = useAuth();
  const { activeShift } = useShift();
  const { orders } = useOperations();
  const { pendingWebOrders } = useWebOrders();

  const allowedItems = NAV_ITEMS.filter((item) => item.roles.includes(userRole));
  const kdsActiveCount = orders.filter(
    (o) =>
      o.paymentStatus !== 'anulada' &&
      (o.kitchenStatus === 'pendiente' || o.kitchenStatus === 'preparando')
  ).length;
  const kdsReadyCount = orders.filter(
    (o) => o.paymentStatus !== 'anulada' && o.kitchenStatus === 'listo'
  ).length;

  return (
    <aside className="hidden md:flex w-60 bg-brand-slate-900 text-slate-300 border-r border-slate-800 flex-col justify-between shrink-0">
      <nav className="p-3 space-y-1 overflow-y-auto">
        {allowedItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition ${
                isActive
                  ? 'bg-brand-flame-600 text-white shadow-lg shadow-brand-flame-600/25'
                  : 'text-slate-300 hover:bg-brand-slate-800 hover:text-white'
              }`}
            >
              <span className="flex items-center space-x-2.5">
                <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </span>
              {item.id === 'kds' && (kdsActiveCount > 0 || kdsReadyCount > 0) && (
                <span className="flex items-center space-x-1">
                  {kdsActiveCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-brand-gold-500 text-brand-slate-950 text-[10px] font-black">
                      {kdsActiveCount}
                    </span>
                  )}
                  {kdsReadyCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-emerald-500 text-white text-[10px] font-black">
                      {kdsReadyCount}✓
                    </span>
                  )}
                </span>
              )}
              {item.id === 'web_orders' && pendingWebOrders.length > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-black animate-pulse">
                  {pendingWebOrders.length}
                </span>
              )}
              {item.id === 'shifts' && (
                <span
                  className={`w-2 h-2 rounded-full ${
                    activeShift ? 'bg-brand-emerald-500' : 'bg-rose-500'
                  }`}
                />
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-800 text-[11px] text-slate-500">
        <p className="font-bold text-slate-400">ComercioPro Food v1.0</p>
        <p>Plan Spark · Offline-First</p>
      </div>
    </aside>
  );
};
