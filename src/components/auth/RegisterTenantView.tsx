import React, { useState } from 'react';
import { Store, Phone, User, MapPin, LogOut, Loader2, Flame } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const FOOD_EMOJIS = ['🍔', '🌭', '🍟', '🥖', '🍗', '🫓', '🍕', '🌮', '🥩', '🥤'];

export const RegisterTenantView: React.FC = () => {
  const { user, registerTenant, logout } = useAuth();
  const [name, setName] = useState('');
  const [ownerName, setOwnerName] = useState(user?.name || '');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [logoEmoji, setLogoEmoji] = useState('🍔');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !ownerName.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      await registerTenant({
        name: name.trim(),
        ownerName: ownerName.trim(),
        phone: phone.trim(),
        address: address.trim(),
        logoEmoji,
      });
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'No se pudo registrar el negocio. Intenta nuevamente.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-brand-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
        <div className="bg-brand-slate-900 text-white p-6 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-11 h-11 rounded-2xl bg-brand-flame-500/20 border border-brand-flame-500/40 flex items-center justify-center text-2xl">
              {logoEmoji}
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-brand-flame-400 flex items-center space-x-1">
                <Flame className="w-3 h-3" />
                <span>Nuevo Local · ComercioPro Food</span>
              </p>
              <h2 className="text-lg font-black">Registra tu Negocio de Comida</h2>
            </div>
          </div>
          <button
            type="button"
            onClick={logout}
            className="p-2 text-slate-400 hover:text-white rounded-xl transition"
            title="Cerrar sesión"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-600">
            Conectado como <span className="font-bold text-slate-900">{user?.email}</span>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
              {error}
            </div>
          )}

          {/* Emoji selector */}
          <div className="space-y-1.5">
            <label className="font-bold text-slate-800">Ícono de tu Local</label>
            <div className="flex flex-wrap gap-2">
              {FOOD_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setLogoEmoji(em)}
                  className={`w-10 h-10 rounded-xl text-xl flex items-center justify-center border transition ${
                    logoEmoji === em
                      ? 'bg-brand-flame-50 border-brand-flame-500 ring-2 ring-brand-flame-500/20 scale-105'
                      : 'bg-white border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {em}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="font-bold text-slate-800 flex items-center space-x-1.5">
              <Store className="w-3.5 h-3.5 text-brand-flame-600" />
              <span>Nombre del Local / Puesto *</span>
            </label>
            <input
              type="text"
              required
              maxLength={100}
              placeholder="Ej. Perros y Hamburguesas El Chama"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-flame-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="font-bold text-slate-800 flex items-center space-x-1.5">
                <User className="w-3.5 h-3.5 text-slate-500" />
                <span>Nombre del Dueño / Encargado *</span>
              </label>
              <input
                type="text"
                required
                maxLength={100}
                placeholder="Tu nombre"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-flame-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-bold text-slate-800 flex items-center space-x-1.5">
                <Phone className="w-3.5 h-3.5 text-brand-emerald-600" />
                <span>WhatsApp del Local *</span>
              </label>
              <input
                type="tel"
                required
                maxLength={30}
                placeholder="Ej. 04121234567"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-flame-500"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="font-bold text-slate-800 flex items-center space-x-1.5">
              <MapPin className="w-3.5 h-3.5 text-slate-500" />
              <span>Dirección / Punto de referencia (Opcional)</span>
            </label>
            <input
              type="text"
              maxLength={250}
              placeholder="Ej. Av. Bolívar, frente a la plaza"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-brand-flame-500"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 rounded-2xl bg-brand-flame-600 hover:bg-brand-flame-700 text-white font-black text-sm shadow-lg shadow-brand-flame-600/25 flex items-center justify-center space-x-2 transition disabled:opacity-60"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{submitting ? 'Registrando...' : 'Solicitar Activación'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
