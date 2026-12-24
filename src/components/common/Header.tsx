import React, { useState } from 'react';
import {
  RefreshCw,
  Crown,
  Download,
  LogOut,
  Clock,
  Sliders,
  X,
  Check,
  Flame,
  Info,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCurrency } from '../../context/CurrencyContext';
import { useShift } from '../../context/ShiftContext';
import { ActiveTab, UserRole } from '../../types';

interface HeaderProps {
  onOpenAbout: () => void;
  onOpenSuperAdmin: () => void;
  onOpenInstall: () => void;
  onNavigateTab: (tab: ActiveTab) => void;
  isInstalled: boolean;
}

const ROLE_BADGES: Record<UserRole, { label: string; cls: string }> = {
  owner: { label: 'Dueño', cls: 'bg-brand-gold-500/20 text-brand-gold-400 border-brand-gold-400/30' },
  cajero: { label: 'Cajero', cls: 'bg-sky-500/20 text-sky-300 border-sky-400/30' },
  mesonero: { label: 'Mesonero', cls: 'bg-violet-500/20 text-violet-300 border-violet-400/30' },
  cocina: { label: 'Cocina KDS', cls: 'bg-brand-flame-500/20 text-brand-flame-300 border-brand-flame-400/30' },
};

export const Header: React.FC<HeaderProps> = ({
  onOpenAbout,
  onOpenSuperAdmin,
  onOpenInstall,
  onNavigateTab,
  isInstalled,
}) => {
  const { tenant, user, userRole, isSuperAdmin, isOwner, isKitchen, settings, logout } = useAuth();
  const { rates, effectiveRate, isOverride, isLoading, refreshRates, setManualOverride } =
    useCurrency();
  const { activeShift } = useShift();

  const [isRateModalOpen, setIsRateModalOpen] = useState(false);
  const [customRateInput, setCustomRateInput] = useState(
    (rates.manualOverride.rate || rates.bcv).toString()
  );

  const badge = ROLE_BADGES[userRole];

  const handleApplyManual = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(customRateInput);
    if (val > 0) {
      setManualOverride(true, val);
      setIsRateModalOpen(false);
    }
  };

  return (
    <>
      <header className="h-16 bg-brand-slate-900 text-white border-b border-slate-800 px-3 sm:px-5 flex items-center justify-between shrink-0 z-30">
        {/* Brand + Local */}
        <div className="flex items-center space-x-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-white p-1 flex items-center justify-center shrink-0 shadow-sm">
            <img src="/logo.png" alt="ComercioPro Food" className="w-full h-full object-contain" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center space-x-1.5">
              <span className="font-black text-sm sm:text-base tracking-tight truncate">
                {tenant?.name || 'ComercioPro Food'}
              </span>
              <span
                className={`hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${badge.cls}`}
              >
                {badge.label}
              </span>
            </div>
            <div className="flex items-center space-x-2 text-[11px] text-slate-400">
              <span className="inline-flex items-center space-x-1">
                <Flame className="w-3 h-3 text-brand-flame-400" />
                <span>ComercioPro Food</span>
              </span>
              {user?.isDemo && (
                <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 font-bold text-[10px]">
                  DEMO
                </span>
              )}
              <span
                className={`hidden md:inline-flex items-center space-x-1 text-[10px] font-bold ${
                  settings.isOpen ? 'text-brand-emerald-500' : 'text-rose-400'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    settings.isOpen ? 'bg-brand-emerald-500' : 'bg-rose-500'
                  }`}
                />
                <span>{settings.isOpen ? 'Abierto' : 'Cerrado'}</span>
              </span>
            </div>
          </div>
        </div>

        {/* Center/Right Controls */}
        <div className="flex items-center space-x-1.5 sm:space-x-2.5">
          {/* Shift pill (hidden for kitchen) */}
          {!isKitchen && (
            <button
              type="button"
              onClick={() => onNavigateTab('shifts')}
              className={`hidden md:flex items-center space-x-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition ${
                activeShift
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25'
                  : 'bg-rose-500/15 border-rose-500/40 text-rose-300 hover:bg-rose-500/25'
              }`}
              title="Gestionar Turno de Caja"
            >
              <Clock className="w-3.5 h-3.5" />
              <span className="max-w-[140px] truncate">
                {activeShift ? activeShift.name : 'Sin Turno Abierto'}
              </span>
            </button>
          )}

          {/* Exchange rate chip */}
          {!isKitchen && (
            <button
              type="button"
              onClick={() => {
                setCustomRateInput((rates.manualOverride.rate || rates.bcv).toFixed(2));
                setIsRateModalOpen(true);
              }}
              className={`flex items-center space-x-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border text-xs font-bold transition ${
                isOverride
                  ? 'bg-brand-gold-500/20 border-brand-gold-400/50 text-brand-gold-400'
                  : 'bg-brand-slate-800 border-slate-700 text-slate-100 hover:border-brand-flame-500/50'
              }`}
              title="Ver o ajustar tasa BCV / Manual"
            >
              <span className="text-[10px] uppercase text-slate-400 hidden sm:inline">
                {isOverride ? 'MANUAL' : 'BCV'}
              </span>
              <span>Bs {effectiveRate.toFixed(2)}</span>
              <Sliders className="w-3 h-3 text-brand-flame-400" />
            </button>
          )}

          {isSuperAdmin && (
            <button
              type="button"
              onClick={onOpenSuperAdmin}
              className="p-2 rounded-xl bg-brand-gold-500/20 hover:bg-brand-gold-500/30 border border-brand-gold-400/40 text-brand-gold-400 transition"
              title="Panel Superadmin"
            >
              <Crown className="w-4 h-4" />
            </button>
          )}

          {!isInstalled && (
            <button
              type="button"
              onClick={onOpenInstall}
              className="hidden sm:flex items-center space-x-1 px-2.5 py-1.5 rounded-xl bg-brand-slate-800 hover:bg-brand-slate-700 border border-slate-700 text-xs font-bold text-slate-200 transition"
              title="Instalar App PWA"
            >
              <Download className="w-3.5 h-3.5 text-brand-flame-400" />
              <span className="hidden lg:inline">Instalar</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenAbout}
            className="p-2 rounded-xl bg-brand-slate-800 hover:bg-brand-slate-700 border border-slate-700 text-slate-300 hover:text-brand-gold-400 transition"
            title="Acerca de ComercioPro Food · Oman Vásquez"
          >
            <Info className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={logout}
            className="p-2 rounded-xl bg-brand-slate-800 hover:bg-rose-600/20 hover:text-rose-300 border border-slate-700 text-slate-300 transition"
            title="Cerrar sesión"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Modal Tasa de Cambio */}
      {isRateModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-sm w-full overflow-hidden">
            <div className="bg-brand-slate-900 text-white p-4 flex items-center justify-between">
              <div>
                <h3 className="font-black text-sm">Tasa de Cambio Venezuela</h3>
                <p className="text-[11px] text-slate-400">Fuente: {rates.source}</p>
              </div>
              <button
                type="button"
                onClick={() => setIsRateModalOpen(false)}
                className="p-1 text-slate-400 hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="text-[10px] font-bold text-slate-500">BCV Oficial</p>
                  <p className="text-sm font-black text-slate-900">Bs {rates.bcv.toFixed(2)}</p>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="text-[10px] font-bold text-slate-500">Euro BCV</p>
                  <p className="text-sm font-black text-slate-900">Bs {rates.euro.toFixed(2)}</p>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="text-[10px] font-bold text-slate-500">USDT / Ref</p>
                  <p className="text-sm font-black text-slate-900">Bs {rates.usdt.toFixed(2)}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={refreshRates}
                disabled={isLoading}
                className="w-full py-2.5 rounded-xl border border-slate-300 hover:bg-slate-50 font-bold text-slate-700 flex items-center justify-center space-x-2 transition"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                <span>{isLoading ? 'Actualizando...' : 'Actualizar DolarAPI ahora'}</span>
              </button>

              {isOwner && (
                <form onSubmit={handleApplyManual} className="pt-3 border-t border-slate-100 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-800">Tasa Manual (Override)</span>
                    {isOverride && (
                      <button
                        type="button"
                        onClick={() => {
                          setManualOverride(false);
                          setIsRateModalOpen(false);
                        }}
                        className="text-[11px] font-bold text-brand-flame-600 hover:underline"
                      >
                        Volver a BCV
                      </button>
                    )}
                  </div>
                  <div className="flex items-center space-x-2">
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={customRateInput}
                      onChange={(e) => setCustomRateInput(e.target.value)}
                      className="flex-1 px-3 py-2 rounded-xl border border-slate-300 font-bold text-sm focus:outline-none focus:ring-2 focus:ring-brand-flame-500"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-brand-flame-600 hover:bg-brand-flame-700 text-white font-bold flex items-center space-x-1"
                    >
                      <Check className="w-4 h-4" />
                      <span>Fijar</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
