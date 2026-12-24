import React, { useState } from 'react';
import { Flame, ShieldCheck, Smartphone, ChefHat, QrCode, Loader2, Play, Info } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { UserRole } from '../../types';
import { AboutModal } from '../about/AboutModal';

export const LoginView: React.FC = () => {
  const { loginWithGoogle, loginAsDemo } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isAboutOpen, setIsAboutOpen] = useState(false);

  const handleGoogleLogin = async () => {
    setLoading(true);
    setError(null);
    try {
      await loginWithGoogle();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'No se pudo iniciar sesión con Google.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const demoRoles: { role: UserRole; label: string; emoji: string }[] = [
    { role: 'owner', label: 'Dueño', emoji: '👑' },
    { role: 'cajero', label: 'Cajero', emoji: '💵' },
    { role: 'mesonero', label: 'Mesonero', emoji: '📝' },
    { role: 'cocina', label: 'Cocina KDS', emoji: '🔥' },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-brand-slate-950 via-brand-slate-900 to-brand-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200/80 overflow-hidden">
        {/* Header visual */}
        <div className="bg-brand-slate-900 px-6 pt-8 pb-7 text-center relative overflow-hidden">
          <div className="absolute -top-12 -right-12 w-40 h-40 rounded-full bg-brand-flame-500/20 blur-2xl" />
          <div className="absolute -bottom-10 -left-10 w-36 h-36 rounded-full bg-brand-gold-500/15 blur-2xl" />

          <div className="relative flex flex-col items-center">
            <div className="w-16 h-16 rounded-2xl bg-white p-1.5 shadow-lg shadow-brand-flame-600/20 mb-3">
              <img src="/logo.png" alt="ComercioPro Food" className="w-full h-full object-contain" />
            </div>
            <div className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-brand-flame-500/20 border border-brand-flame-400/30 text-brand-flame-400 text-[11px] font-bold uppercase tracking-wider mb-2">
              <Flame className="w-3 h-3" />
              <span>Línea Gastronómica Venezuela</span>
            </div>
            <h1 className="text-2xl font-black text-white tracking-tight">
              ComercioPro <span className="text-brand-flame-400">Food</span>
            </h1>
            <p className="text-xs text-slate-400 mt-1.5 max-w-xs">
              POS rápido, Pantalla de Cocina KDS, Turnos Nocturnos, Despensa y Menú Digital QR.
            </p>
          </div>
        </div>

        {/* Highlights */}
        <div className="p-6 space-y-5">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
              <ChefHat className="w-4 h-4 text-brand-flame-600 mx-auto mb-1" />
              <p className="text-[11px] font-bold text-slate-700">Cocina KDS</p>
              <p className="text-[10px] text-slate-500">En tiempo real</p>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
              <Smartphone className="w-4 h-4 text-brand-gold-600 mx-auto mb-1" />
              <p className="text-[11px] font-bold text-slate-700">BCV + Mixto</p>
              <p className="text-[10px] text-slate-500">Bs, $, Zelle, PM</p>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
              <QrCode className="w-4 h-4 text-brand-emerald-600 mx-auto mb-1" />
              <p className="text-[11px] font-bold text-slate-700">Menú QR</p>
              <p className="text-[10px] text-slate-500">+ WhatsApp</p>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {error}
            </div>
          )}

          {/* Google Login */}
          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={loading}
            className="w-full py-3.5 px-4 rounded-2xl bg-brand-slate-900 hover:bg-brand-slate-800 active:scale-[0.99] text-white font-bold text-sm flex items-center justify-center space-x-3 shadow-lg shadow-slate-900/20 transition disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="w-5 h-5 animate-spin text-brand-flame-400" />
            ) : (
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
            )}
            <span>{loading ? 'Conectando...' : 'Ingresar con Google'}</span>
          </button>

          {/* Demo switcher */}
          <div className="pt-3 border-t border-slate-100">
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider text-center mb-2.5 flex items-center justify-center space-x-1">
              <Play className="w-3 h-3" />
              <span>Probar Modo Demo por Rol (Local)</span>
            </p>
            <div className="grid grid-cols-2 gap-2">
              {demoRoles.map((item) => (
                <button
                  key={item.role}
                  type="button"
                  onClick={() => loginAsDemo(item.role)}
                  className="py-2 px-3 rounded-xl border border-slate-200 hover:border-brand-flame-400 hover:bg-brand-flame-50/50 text-xs font-bold text-slate-700 flex items-center justify-center space-x-1.5 transition"
                >
                  <span>{item.emoji}</span>
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col items-center space-y-1 pt-1">
            <div className="flex items-center justify-center space-x-1.5 text-[11px] text-slate-500">
              <ShieldCheck className="w-3.5 h-3.5 text-brand-emerald-500" />
              <span>
                Desarrollado por <strong className="text-slate-800">Oman Vásquez</strong>
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsAboutOpen(true)}
              className="text-[11px] font-bold text-brand-flame-600 hover:underline inline-flex items-center space-x-1"
            >
              <Info className="w-3 h-3" />
              <span>Contacto, Web y Redes Sociales</span>
            </button>
          </div>
        </div>
      </div>
      <AboutModal isOpen={isAboutOpen} onClose={() => setIsAboutOpen(false)} />
    </div>
  );
};
