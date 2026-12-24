import React from 'react';
import { Clock, MessageCircle, LogOut, Flame } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const PendingApprovalView: React.FC = () => {
  const { tenant, logout } = useAuth();

  const whatsappUrl = `https://wa.me/584124169949?text=${encodeURIComponent(
    `Hola Oman! Acabo de registrar mi local "${tenant?.name || ''}" (${tenant?.ownerEmail || ''}) en ComercioPro Food y solicito la activación de mi cuenta.`
  )}`;

  return (
    <div className="min-h-screen bg-brand-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden text-center">
        <div className="bg-brand-slate-900 p-7 text-white">
          <div className="w-16 h-16 rounded-2xl bg-brand-gold-500/20 border border-brand-gold-400/40 text-brand-gold-400 flex items-center justify-center mx-auto mb-3">
            <Clock className="w-8 h-8" />
          </div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-brand-flame-400 flex items-center justify-center space-x-1">
            <Flame className="w-3 h-3" />
            <span>ComercioPro Food</span>
          </p>
          <h2 className="text-xl font-black mt-1">Cuenta Pendiente de Activación</h2>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-sm text-slate-600">
            Tu local <span className="font-bold text-slate-900">{tenant?.name}</span> fue registrado
            correctamente. En cuanto el administrador apruebe tu acceso, entrarás automáticamente sin
            recargar la página.
          </p>

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-3.5 px-4 rounded-2xl bg-brand-emerald-600 hover:bg-brand-emerald-700 text-white font-bold text-sm flex items-center justify-center space-x-2 shadow-lg shadow-emerald-600/20 transition"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Activar por WhatsApp con Soporte</span>
          </a>

          <button
            type="button"
            onClick={logout}
            className="w-full py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 font-bold text-xs flex items-center justify-center space-x-1.5 transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </div>
    </div>
  );
};
