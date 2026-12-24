import React from 'react';
import { ShieldAlert, MessageCircle, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const SubscriptionBlockedView: React.FC = () => {
  const { tenant, logout } = useAuth();

  const whatsappUrl = `https://wa.me/584124169949?text=${encodeURIComponent(
    `Hola Oman! Mi suscripción de "${tenant?.name || ''}" en ComercioPro Food aparece inactiva o vencida. Quiero reactivarla.`
  )}`;

  return (
    <div className="min-h-screen bg-brand-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden text-center">
        <div className="bg-rose-950 p-7 text-white">
          <div className="w-16 h-16 rounded-2xl bg-rose-500/20 border border-rose-400/40 text-rose-300 flex items-center justify-center mx-auto mb-3">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-black">Suscripción Pausada</h2>
          <p className="text-xs text-rose-200 mt-1">
            {tenant?.name || 'Tu negocio'} requiere renovación para continuar operando.
          </p>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-xs text-slate-600 leading-relaxed">
            Tus datos, menú, inventario e historial de turnos están completamente seguros en la nube.
            Contacta al soporte para reactivar el acceso inmediato.
          </p>

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-3.5 px-4 rounded-2xl bg-brand-emerald-600 hover:bg-brand-emerald-700 text-white font-bold text-sm flex items-center justify-center space-x-2 transition"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Contactar Soporte por WhatsApp</span>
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
