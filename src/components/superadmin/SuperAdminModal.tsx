import React, { useState } from 'react';
import { Crown, X, Search, MessageCircle, CheckCircle2, Clock, PauseCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { TenantStatus } from '../../types';

interface SuperAdminModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SuperAdminModal: React.FC<SuperAdminModalProps> = ({ isOpen, onClose }) => {
  const { allTenantsForSuperadmin, updateTenantStatus } = useAuth();
  const [search, setSearch] = useState('');

  if (!isOpen) return null;

  const filtered = allTenantsForSuperadmin.filter(
    (t) =>
      t.name.toLowerCase().includes(search.toLowerCase()) ||
      t.ownerEmail.toLowerCase().includes(search.toLowerCase()) ||
      t.ownerName.toLowerCase().includes(search.toLowerCase())
  );

  const statusStyles: Record<TenantStatus, string> = {
    activo: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    trial: 'bg-amber-100 text-amber-800 border-amber-200',
    pendiente: 'bg-sky-100 text-sky-800 border-sky-200',
    inactivo: 'bg-rose-100 text-rose-800 border-rose-200',
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-3xl w-full max-h-[88vh] flex flex-col overflow-hidden">
        <div className="bg-brand-slate-900 text-white p-5 flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="w-10 h-10 rounded-xl bg-brand-gold-500/20 text-brand-gold-400 flex items-center justify-center">
              <Crown className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-black text-base">Superadmin · ComercioPro Food</h2>
              <p className="text-[11px] text-slate-400">
                {allTenantsForSuperadmin.length} locales registrados en comerciopro-food
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-xl"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 border-b border-slate-100">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar local, dueño o correo..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-brand-flame-500"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {filtered.length === 0 ? (
            <p className="text-center text-xs text-slate-400 py-10">
              No se encontraron locales con ese criterio.
            </p>
          ) : (
            filtered.map((t) => (
              <div
                key={t.id}
                className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center space-x-2">
                    <span className="font-black text-sm text-slate-900">{t.name}</span>
                    <span
                      className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${
                        statusStyles[t.status]
                      }`}
                    >
                      {t.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">
                    {t.ownerName} · <span className="font-mono text-[11px]">{t.ownerEmail}</span>
                  </p>
                  {t.phone && <p className="text-[11px] text-slate-500">Tel: {t.phone}</p>}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => updateTenantStatus(t.id, 'activo')}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center space-x-1"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Activar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => updateTenantStatus(t.id, 'trial', 14)}
                    className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-bold flex items-center space-x-1"
                  >
                    <Clock className="w-3.5 h-3.5" />
                    <span>Trial 14d</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => updateTenantStatus(t.id, 'inactivo')}
                    className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold flex items-center space-x-1"
                  >
                    <PauseCircle className="w-3.5 h-3.5" />
                    <span>Pausar</span>
                  </button>
                  {t.phone && (
                    <a
                      href={`https://wa.me/${t.phone.replace(/\D/g, '').replace(/^0/, '58')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1.5 rounded-lg bg-emerald-100 text-emerald-700 hover:bg-emerald-200"
                      title="Escribir por WhatsApp"
                    >
                      <MessageCircle className="w-4 h-4" />
                    </a>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
