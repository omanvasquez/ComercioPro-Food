import React, { useState } from 'react';
import {
  Store,
  Users,
  Sliders,
  Plus,
  Trash2,
  Check,
  QrCode,
  Crown,
  Utensils,
  Info,
} from 'lucide-react';
import { useAuth, sanitizeSlug } from '../../context/AuthContext';
import { StaffRole } from '../../types';

interface SettingsViewProps {
  onOpenAbout: () => void;
  onOpenSuperAdmin: () => void;
}

const ROLE_LABELS: Record<StaffRole, { label: string; desc: string; badge: string }> = {
  cajero: {
    label: 'Cajero/a',
    desc: 'Caja POS, Pedidos Web, Turnos y KDS (sin ver costos ni ganancias)',
    badge: 'bg-sky-100 text-sky-800',
  },
  mesonero: {
    label: 'Mesonero/a',
    desc: 'Toma pedidos y cuentas abiertas desde el celular (no cobra ni anula)',
    badge: 'bg-violet-100 text-violet-800',
  },
  cocina: {
    label: 'Cocina / Plancha (KDS)',
    desc: 'Solo ve pantalla de comandas en vivo y botón Agotado',
    badge: 'bg-orange-100 text-orange-800',
  },
};

export const SettingsView: React.FC<SettingsViewProps> = ({ onOpenAbout, onOpenSuperAdmin }) => {
  const {
    tenant,
    settings,
    staff,
    isSuperAdmin,
    updateTenantProfile,
    updateTenantSettings,
    addStaffMember,
    removeStaffMember,
  } = useAuth();

  // Profile state
  const [name, setName] = useState(tenant?.name || '');
  const [ownerName, setOwnerName] = useState(tenant?.ownerName || '');
  const [phone, setPhone] = useState(tenant?.phone || '');
  const [address, setAddress] = useState(tenant?.address || '');
  const [slug, setSlug] = useState(tenant?.slug || '');
  const [scheduleText, setScheduleText] = useState(settings.scheduleText || '');
  const [profileSaved, setProfileSaved] = useState<string | null>(null);

  // Staff state
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffRole, setStaffRole] = useState<StaffRole>('cajero');
  const [staffMsg, setStaffMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Tables / quick removals inputs
  const [newTable, setNewTable] = useState('');
  const [newRemoval, setNewRemoval] = useState('');

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await updateTenantProfile({ name, ownerName, phone, address, slug });
    if (!res.success) {
      setProfileSaved(res.message || 'Error al guardar');
      return;
    }
    await updateTenantSettings({ scheduleText });
    setSlug(sanitizeSlug(slug));
    setProfileSaved('Perfil del local actualizado correctamente.');
    setTimeout(() => setProfileSaved(null), 3000);
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await addStaffMember(staffName, staffEmail, staffRole);
    setStaffMsg({ ok: res.success, text: res.message });
    if (res.success) {
      setStaffName('');
      setStaffEmail('');
    }
  };

  const handleAddTable = () => {
    const clean = newTable.trim();
    if (!clean) return;
    if (settings.tablesList.includes(clean)) return;
    updateTenantSettings({ tablesList: [...settings.tablesList, clean] });
    setNewTable('');
  };

  const handleRemoveTable = (t: string) => {
    updateTenantSettings({ tablesList: settings.tablesList.filter((item) => item !== t) });
  };

  const handleAddRemoval = () => {
    const clean = newRemoval.trim();
    if (!clean) return;
    if (settings.quickRemovalsDefault.includes(clean)) return;
    updateTenantSettings({
      quickRemovalsDefault: [...settings.quickRemovalsDefault, clean],
    });
    setNewRemoval('');
  };

  const handleRemoveRemoval = (r: string) => {
    updateTenantSettings({
      quickRemovalsDefault: settings.quickRemovalsDefault.filter((item) => item !== r),
    });
  };

  const toggleItems: {
    key: keyof typeof settings;
    label: string;
    desc: string;
  }[] = [
    {
      key: 'isOpen',
      label: 'Local Abierto (visible en Menú Digital)',
      desc: 'Si lo apagas, el Menú Digital muestra "Cerrado" y pausa pedidos web.',
    },
    {
      key: 'webOrdersEnabled',
      label: 'Aceptar Pedidos Web desde el Menú Digital',
      desc: 'Recibe pre-órdenes en vivo en la bandeja del POS + WhatsApp.',
    },
    {
      key: 'tablesEnabled',
      label: 'Activar Modo Mesas (Opcional)',
      desc: 'Permite asignar pedidos "Comer aquí" a mesas numeradas con cuentas abiertas.',
    },
    {
      key: 'printKitchenCopy',
      label: 'Imprimir Comanda de Cocina (sin precios)',
      desc: 'Genera copia térmica grande para plancha/cocina además del ticket de cliente.',
    },
    {
      key: 'casheaEnabled',
      label: 'Habilitar Cashea en Caja',
      desc: 'Muestra Cashea como método de pago disponible.',
    },
    {
      key: 'fiadoEnabled',
      label: 'Habilitar Fiados / Crédito a Clientes',
      desc: 'Activa cuentas por cobrar en USD para clientes fijos.',
    },
    {
      key: 'tipEnabled',
      label: 'Habilitar Propina / % Servicio',
      desc: 'Permite agregar propina opcional en cuentas de salón.',
    },
    {
      key: 'barcodeEnabled',
      label: 'Habilitar Lector de Código de Barras',
      desc: 'Útil si escaneas latas/bebidas empaquetadas en caja.',
    },
  ];

  const publicUrl = slug
    ? `https://comerciopro-food.web.app/m/${sanitizeSlug(slug)}`
    : 'Configura un enlace corto (slug) abajo';

  return (
    <div className="h-[calc(100vh-4rem)] overflow-y-auto p-4 sm:p-6 pb-24 md:pb-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-brand-slate-900">
              Configuración del Local
            </h1>
            <p className="text-xs text-slate-500">
              Personaliza tu negocio, activa módulos opcionales y gestiona los 4 roles de tu equipo.
            </p>
          </div>
          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={onOpenAbout}
              className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 font-bold text-xs flex items-center space-x-1.5"
            >
              <Info className="w-4 h-4 text-brand-flame-600" />
              <span>Acerca de</span>
            </button>
            {isSuperAdmin && (
              <button
                type="button"
                onClick={onOpenSuperAdmin}
                className="px-4 py-2 rounded-xl bg-brand-slate-900 text-brand-gold-400 border border-brand-gold-500/40 font-bold text-xs flex items-center space-x-1.5"
              >
                <Crown className="w-4 h-4" />
                <span>Superadmin</span>
              </button>
            )}
          </div>
        </div>

        {/* 1. Perfil y Enlace Menú Digital */}
        <form
          onSubmit={handleSaveProfile}
          className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-4 text-xs"
        >
          <div className="flex items-center space-x-2 text-slate-900 font-black text-sm">
            <Store className="w-4 h-4 text-brand-flame-600" />
            <span>Datos del Negocio y Menú Digital</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1">
              <label className="font-bold text-slate-700">Nombre del Local</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-semibold text-sm focus:outline-none focus:ring-2 focus:ring-brand-flame-500"
              />
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-700">Dueño / Encargado</label>
              <input
                type="text"
                required
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-semibold text-sm focus:outline-none focus:ring-2 focus:ring-brand-flame-500"
              />
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-700">WhatsApp de Pedidos</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="04121234567"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-semibold text-sm focus:outline-none focus:ring-2 focus:ring-brand-flame-500"
              />
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-700">Horario visible en Menú</label>
              <input
                type="text"
                value={scheduleText}
                onChange={(e) => setScheduleText(e.target.value)}
                placeholder="Lun a Dom · 6:00 PM a 2:00 AM"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-medium text-sm focus:outline-none focus:ring-2 focus:ring-brand-flame-500"
              />
            </div>
            <div className="sm:col-span-2 space-y-1">
              <label className="font-bold text-slate-700">Dirección / Referencia</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-medium text-sm focus:outline-none focus:ring-2 focus:ring-brand-flame-500"
              />
            </div>
            <div className="sm:col-span-2 space-y-1">
              <label className="font-bold text-slate-700 flex items-center space-x-1.5">
                <QrCode className="w-3.5 h-3.5 text-brand-flame-600" />
                <span>Enlace corto de tu Menú Digital (slug)</span>
              </label>
              <input
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="ej. perros-el-chama"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-brand-flame-500"
              />
              <p className="text-[11px] text-slate-500">
                URL pública: <span className="font-bold text-brand-flame-600">{publicUrl}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <span className="text-xs font-bold text-brand-emerald-600">{profileSaved || ''}</span>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-brand-slate-900 hover:bg-brand-slate-800 text-white font-bold flex items-center space-x-1.5"
            >
              <Check className="w-4 h-4 text-brand-flame-400" />
              <span>Guardar Perfil</span>
            </button>
          </div>
        </form>

        {/* 2. Módulos Opcionales y Operación */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-4">
          <div className="flex items-center space-x-2 text-slate-900 font-black text-sm">
            <Sliders className="w-4 h-4 text-brand-flame-600" />
            <span>Módulos Operativos (Activa solo lo que usas)</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {toggleItems.map((item) => {
              const checked = Boolean(settings[item.key]);
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => updateTenantSettings({ [item.key]: !checked })}
                  className={`p-3.5 rounded-2xl border text-left flex items-start justify-between gap-3 transition ${
                    checked
                      ? 'bg-brand-flame-50/60 border-brand-flame-300'
                      : 'bg-slate-50/70 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div>
                    <p className="text-xs font-bold text-slate-900">{item.label}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{item.desc}</p>
                  </div>
                  <div
                    className={`w-10 h-6 rounded-full p-0.5 transition shrink-0 ${
                      checked ? 'bg-brand-flame-600' : 'bg-slate-300'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                        checked ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Mesas configurables si tablesEnabled */}
          {settings.tablesEnabled && (
            <div className="pt-4 border-t border-slate-100 space-y-2.5">
              <p className="text-xs font-bold text-slate-800 flex items-center space-x-1.5">
                <Utensils className="w-3.5 h-3.5 text-brand-flame-600" />
                <span>Mesas disponibles ({settings.tablesList.length})</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {settings.tablesList.map((tbl) => (
                  <span
                    key={tbl}
                    className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-800 text-xs font-bold"
                  >
                    <span>{tbl}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveTable(tbl)}
                      className="text-slate-400 hover:text-rose-600"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex items-center space-x-2 max-w-xs">
                <input
                  type="text"
                  value={newTable}
                  onChange={(e) => setNewTable(e.target.value)}
                  placeholder="Ej. Mesa 6 o Terraza"
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                />
                <button
                  type="button"
                  onClick={handleAddTable}
                  className="px-3 py-2 rounded-xl bg-brand-slate-900 text-white text-xs font-bold"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* Exclusiones rápidas */}
          <div className="pt-4 border-t border-slate-100 space-y-2.5">
            <p className="text-xs font-bold text-slate-800">
              Botones rápidos de exclusión ("Sin...") en Caja y Menú Digital
            </p>
            <div className="flex flex-wrap gap-2">
              {settings.quickRemovalsDefault.map((rem) => (
                <span
                  key={rem}
                  className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold"
                >
                  <span>{rem}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveRemoval(rem)}
                    className="text-rose-400 hover:text-rose-700"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
            <div className="flex items-center space-x-2 max-w-xs">
              <input
                type="text"
                value={newRemoval}
                onChange={(e) => setNewRemoval(e.target.value)}
                placeholder="Ej. Sin mostaza"
                className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
              />
              <button
                type="button"
                onClick={handleAddRemoval}
                className="px-3 py-2 rounded-xl bg-brand-slate-900 text-white text-xs font-bold"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* 3. Equipo y Roles (Cajero, Mesonero, Cocina KDS) */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-4">
          <div className="flex items-center space-x-2 text-slate-900 font-black text-sm">
            <Users className="w-4 h-4 text-brand-flame-600" />
            <span>Equipo de Trabajo (Cajeros, Mesoneros y Cocina KDS)</span>
          </div>

          <form onSubmit={handleAddStaff} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 text-xs">
            <input
              type="text"
              required
              placeholder="Nombre (ej. Pedro Plancha)"
              value={staffName}
              onChange={(e) => setStaffName(e.target.value)}
              className="sm:col-span-3 px-3 py-2.5 rounded-xl border border-slate-300 font-semibold"
            />
            <input
              type="email"
              required
              placeholder="Correo Gmail del colaborador"
              value={staffEmail}
              onChange={(e) => setStaffEmail(e.target.value)}
              className="sm:col-span-4 px-3 py-2.5 rounded-xl border border-slate-300 font-semibold"
            />
            <select
              value={staffRole}
              onChange={(e) => setStaffRole(e.target.value as StaffRole)}
              className="sm:col-span-3 px-3 py-2.5 rounded-xl border border-slate-300 font-bold bg-white"
            >
              <option value="cajero">Cajero/a</option>
              <option value="mesonero">Mesonero/a</option>
              <option value="cocina">Cocina / Plancha (KDS)</option>
            </select>
            <button
              type="submit"
              className="sm:col-span-2 py-2.5 px-3 rounded-xl bg-brand-flame-600 hover:bg-brand-flame-700 text-white font-black flex items-center justify-center space-x-1"
            >
              <Plus className="w-4 h-4" />
              <span>Agregar</span>
            </button>
          </form>

          {staffMsg && (
            <div
              className={`p-3 rounded-xl text-xs font-bold ${
                staffMsg.ok
                  ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border border-rose-200 text-rose-700'
              }`}
            >
              {staffMsg.text}
            </div>
          )}

          {staff.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-4">
              Todavía no has agregado colaboradores. Puedes dar acceso por correo Gmail a tu cajero,
              mesonero o celular de cocina (KDS).
            </p>
          ) : (
            <div className="divide-y divide-slate-100 border border-slate-100 rounded-2xl overflow-hidden">
              {staff.map((m) => (
                <div
                  key={m.id}
                  className="p-3.5 flex items-center justify-between gap-3 bg-white hover:bg-slate-50"
                >
                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="font-bold text-sm text-slate-900">{m.name}</span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          ROLE_LABELS[m.role].badge
                        }`}
                      >
                        {ROLE_LABELS[m.role].label}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500">{m.email}</p>
                    <p className="text-[10px] text-slate-400">{ROLE_LABELS[m.role].desc}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeStaffMember(m.email)}
                    className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                    title="Revocar acceso"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
