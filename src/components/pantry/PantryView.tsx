import React, { useState, useMemo } from 'react';
import {
  Package,
  Plus,
  Search,
  AlertTriangle,
  Truck,
  Edit3,
  Trash2,
  Sparkles,
  Box,
  MessageCircle,
  PackageOpen,
} from 'lucide-react';
import { usePantry } from '../../context/PantryContext';
import { useMenu } from '../../context/MenuContext';
import { Ingredient } from '../../types';
import { IngredientModal } from './IngredientModal';
import { PurchaseModal } from './PurchaseModal';
import { WasteModal, WASTE_REASONS } from './WasteModal';

type SubTab = 'stock' | 'purchases' | 'wastes';
type FilterType = 'all' | 'insumos' | 'direct' | 'packaging' | 'low';

export const PantryView: React.FC = () => {
  const {
    ingredients,
    suppliers,
    purchases,
    wastes,
    addIngredient,
    updateIngredient,
    deleteIngredient,
    unpackPackToUnits,
    addSupplier,
    deleteSupplier,
    recordPurchase,
    payPurchaseBalance,
    recordWaste,
    deleteWaste,
  } = usePantry();
  const { seedStarterTemplate } = useMenu();

  const [subTab, setSubTab] = useState<SubTab>('stock');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterType>('all');
  const [toast, setToast] = useState<string | null>(null);

  // Modals
  const [ingModalOpen, setIngModalOpen] = useState(false);
  const [editingIng, setEditingIng] = useState<Ingredient | null>(null);
  const [purchaseModalOpen, setPurchaseModalOpen] = useState(false);
  const [wasteModalOpen, setWasteModalOpen] = useState(false);
  const [wasteTarget, setWasteTarget] = useState<Ingredient | null>(null);

  // Quick supplier form
  const [supName, setSupName] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supContact, setSupContact] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const lowStockCount = useMemo(
    () => ingredients.filter((i) => i.minStock !== undefined && i.stock <= i.minStock).length,
    [ingredients]
  );

  const totalPantryValueUSD = useMemo(
    () =>
      Math.round(
        ingredients.reduce((acc, i) => acc + i.stock * i.costUSD, 0) * 100
      ) / 100,
    [ingredients]
  );

  const totalPayableUSD = useMemo(
    () =>
      Math.round(
        purchases.reduce((acc, p) => acc + (p.balanceUSD || 0), 0) * 100
      ) / 100,
    [purchases]
  );

  const filteredIngredients = useMemo(() => {
    return ingredients.filter((i) => {
      const matchSearch =
        i.name.toLowerCase().includes(search.toLowerCase()) ||
        (i.category || '').toLowerCase().includes(search.toLowerCase());
      if (!matchSearch) return false;
      if (filter === 'insumos') return !i.isDirectSale && !i.isPackaging;
      if (filter === 'direct') return Boolean(i.isDirectSale);
      if (filter === 'packaging') return Boolean(i.isPackaging);
      if (filter === 'low') return i.minStock !== undefined && i.stock <= i.minStock;
      return true;
    });
  }, [ingredients, search, filter]);

  const handleQuickAddPack = async (ing: Ingredient) => {
    const res = await unpackPackToUnits(ing.id, 1);
    showToast(res.message);
  };

  const handleAddSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supName.trim()) return;
    await addSupplier({
      name: supName.trim(),
      phone: supPhone.trim() || undefined,
      whatsapp: supPhone.trim() || undefined,
      contactName: supContact.trim() || undefined,
    });
    setSupName('');
    setSupPhone('');
    setSupContact('');
    showToast('Proveedor guardado.');
  };

  return (
    <div className="h-[calc(100vh-4rem)] overflow-y-auto p-4 sm:p-6 pb-24 md:pb-8">
      <div className="max-w-6xl mx-auto space-y-5">
        {toast && (
          <div className="fixed top-20 right-5 z-50 px-4 py-3 rounded-2xl bg-brand-slate-900 text-white text-xs font-bold shadow-2xl border border-brand-flame-500">
            {toast}
          </div>
        )}

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-brand-slate-900 flex items-center space-x-2">
              <Package className="w-6 h-6 text-brand-flame-600" />
              <span>Despensa / Insumos y Proveedores</span>
            </h1>
            <p className="text-xs text-slate-500">
              Controla panes, carnes, quesos, empaques y bebidas. Al comprar, se actualizan los costos de tus recetas.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {ingredients.length === 0 && (
              <button
                type="button"
                onClick={async () => {
                  await seedStarterTemplate();
                  showToast('Plantilla Perros & Burgers cargada en Despensa y Menú.');
                }}
                className="px-3.5 py-2.5 rounded-xl bg-brand-gold-500 hover:bg-brand-gold-600 text-brand-slate-950 font-black text-xs flex items-center space-x-1.5"
              >
                <Sparkles className="w-4 h-4" />
                <span>Cargar Plantilla Comida VE</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setWasteTarget(null);
                setWasteModalOpen(true);
              }}
              disabled={ingredients.length === 0}
              className="px-3.5 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs flex items-center space-x-1.5 disabled:opacity-40"
            >
              <AlertTriangle className="w-4 h-4" />
              <span>Merma</span>
            </button>
            <button
              type="button"
              onClick={() => setPurchaseModalOpen(true)}
              disabled={ingredients.length === 0}
              className="px-3.5 py-2.5 rounded-xl bg-brand-emerald-600 hover:bg-brand-emerald-700 text-white font-bold text-xs flex items-center space-x-1.5 disabled:opacity-40"
            >
              <Truck className="w-4 h-4" />
              <span>Registrar Compra</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingIng(null);
                setIngModalOpen(true);
              }}
              className="px-4 py-2.5 rounded-xl bg-brand-flame-600 hover:bg-brand-flame-700 text-white font-black text-xs flex items-center space-x-1.5 shadow-md shadow-brand-flame-600/20"
            >
              <Plus className="w-4 h-4" />
              <span>Nuevo Insumo</span>
            </button>
          </div>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white p-4 rounded-2xl border border-slate-200">
            <p className="text-[11px] font-bold text-slate-400 uppercase">Valor en Despensa</p>
            <p className="text-xl font-black text-slate-900 mt-0.5">${totalPantryValueUSD.toFixed(2)}</p>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-slate-200">
            <p className="text-[11px] font-bold text-slate-400 uppercase">Artículos Controlados</p>
            <p className="text-xl font-black text-slate-900 mt-0.5">{ingredients.length}</p>
          </div>
          <div
            className={`p-4 rounded-2xl border ${
              lowStockCount > 0 ? 'bg-rose-50 border-rose-200' : 'bg-white border-slate-200'
            }`}
          >
            <p className="text-[11px] font-bold text-slate-500 uppercase">Stock Bajo</p>
            <p className={`text-xl font-black mt-0.5 ${lowStockCount > 0 ? 'text-rose-700' : 'text-slate-900'}`}>
              {lowStockCount}
            </p>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-slate-200">
            <p className="text-[11px] font-bold text-slate-400 uppercase">Por Pagar Proveedores</p>
            <p className="text-xl font-black text-amber-600 mt-0.5">${totalPayableUSD.toFixed(2)}</p>
          </div>
        </div>

        {/* Subtabs */}
        <div className="flex items-center space-x-2 border-b border-slate-200 pb-2 overflow-x-auto">
          {[
            { id: 'stock' as SubTab, label: `Insumos y Bebidas (${ingredients.length})` },
            { id: 'purchases' as SubTab, label: `Proveedores y Compras (${purchases.length})` },
            { id: 'wastes' as SubTab, label: `Mermas / Consumo (${wastes.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`px-4 py-2 rounded-xl text-xs font-black whitespace-nowrap transition ${
                subTab === t.id
                  ? 'bg-brand-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* SUBTAB 1: STOCK */}
        {subTab === 'stock' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar pan, salchicha, carne, envase, refresco..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
                />
              </div>
              <div className="flex items-center space-x-1.5 overflow-x-auto">
                {[
                  { id: 'all' as FilterType, label: 'Todos' },
                  { id: 'insumos' as FilterType, label: 'Insumos Receta' },
                  { id: 'direct' as FilterType, label: 'Bebidas / Directo' },
                  { id: 'packaging' as FilterType, label: 'Empaques' },
                  { id: 'low' as FilterType, label: `Stock Bajo (${lowStockCount})` },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFilter(f.id)}
                    className={`px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap border transition ${
                      filter === f.id
                        ? 'bg-brand-flame-600 text-white border-brand-flame-600'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredIngredients.length === 0 ? (
              <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-3">
                <p className="text-sm font-bold text-slate-700">No hay insumos en esta vista.</p>
                <p className="text-xs text-slate-400">
                  Agrega tus insumos críticos o usa el botón "Cargar Plantilla Comida VE" para empezar en 1 clic.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredIngredients.map((ing) => {
                  const isLow = ing.minStock !== undefined && ing.stock <= ing.minStock;
                  return (
                    <div
                      key={ing.id}
                      className={`bg-white rounded-2xl border p-4 flex flex-col justify-between gap-3 transition ${
                        isLow ? 'border-rose-300 ring-1 ring-rose-200' : 'border-slate-200'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center flex-wrap gap-1.5">
                            <span className="font-black text-sm text-slate-900">{ing.name}</span>
                            {ing.isDirectSale && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-100 text-sky-700">
                                Directo
                              </span>
                            )}
                            {ing.isPackaging && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                                Empaque
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {ing.category || 'General'} · Costo: <strong>${ing.costUSD.toFixed(2)}</strong>/{ing.unit}
                          </p>
                        </div>
                        <div className="text-right">
                          <span
                            className={`text-lg font-black ${
                              isLow ? 'text-rose-600' : 'text-slate-900'
                            }`}
                          >
                            {ing.stock}
                          </span>
                          <p className="text-[10px] font-bold text-slate-400 uppercase">{ing.unit}</p>
                        </div>
                      </div>

                      {ing.packSize && (
                        <p className="text-[11px] text-slate-500 bg-slate-50 px-2.5 py-1.5 rounded-lg flex items-center space-x-1.5">
                          <Box className="w-3.5 h-3.5 text-brand-flame-500" />
                          <span>
                            Paquete: {ing.packSize} {ing.unit}
                            {ing.packCostUSD ? ` ($${ing.packCostUSD.toFixed(2)})` : ''}
                          </span>
                        </p>
                      )}

                      <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                        <div className="flex items-center space-x-1.5">
                          {ing.packSize && (
                            <button
                              type="button"
                              onClick={() => handleQuickAddPack(ing)}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[11px] font-bold flex items-center space-x-1"
                              title="Sumar 1 paquete/bulto al stock"
                            >
                              <PackageOpen className="w-3.5 h-3.5" />
                              <span>+1 Paq</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setWasteTarget(ing);
                              setWasteModalOpen(true);
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold"
                          >
                            Merma
                          </button>
                        </div>

                        <div className="flex items-center space-x-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingIng(ing);
                              setIngModalOpen(true);
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-100"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (confirm(`¿Eliminar "${ing.name}" de Despensa?`)) {
                                deleteIngredient(ing.id);
                              }
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* SUBTAB 2: SUPPLIERS & PURCHASES */}
        {subTab === 'purchases' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Suppliers directory */}
            <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-5 space-y-4">
              <h3 className="font-black text-sm text-slate-900">Directorio de Proveedores</h3>
              <form onSubmit={handleAddSupplier} className="space-y-2 text-xs">
                <input
                  type="text"
                  required
                  placeholder="Nombre (ej. Panadería El Trigo, Charcutería...)"
                  value={supName}
                  onChange={(e) => setSupName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="tel"
                    placeholder="WhatsApp (0412...)"
                    value={supPhone}
                    onChange={(e) => setSupPhone(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-300"
                  />
                  <input
                    type="text"
                    placeholder="Contacto"
                    value={supContact}
                    onChange={(e) => setSupContact(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2 rounded-xl bg-brand-slate-900 text-white font-bold"
                >
                  + Agregar Proveedor
                </button>
              </form>

              <div className="divide-y divide-slate-100">
                {suppliers.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-4">Sin proveedores aún.</p>
                ) : (
                  suppliers.map((s) => (
                    <div key={s.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div>
                        <p className="font-bold text-xs text-slate-900">{s.name}</p>
                        <p className="text-[11px] text-slate-500">
                          {s.contactName ? `${s.contactName} · ` : ''}
                          {s.phone || 'Sin teléfono'}
                        </p>
                      </div>
                      <div className="flex items-center space-x-1.5">
                        {s.phone && (
                          <a
                            href={`https://wa.me/${s.phone.replace(/\D/g, '').replace(/^0/, '58')}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                          >
                            <MessageCircle className="w-4 h-4" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => deleteSupplier(s.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Purchases history */}
            <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
              <h3 className="font-black text-sm text-slate-900">Historial de Compras</h3>
              {purchases.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-8">
                  Registra tus compras de insumos para mantener stock y costos reales al día.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {purchases.map((p) => (
                    <div key={p.id} className="py-3 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="font-bold text-sm text-slate-900">{p.supplierName}</span>
                          {p.invoiceRef && (
                            <span className="ml-2 text-[11px] font-mono text-slate-500">
                              #{p.invoiceRef}
                            </span>
                          )}
                        </div>
                        <span className="font-black text-sm text-slate-900">
                          ${p.totalUSD.toFixed(2)}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                        <span>
                          {new Date(p.timestamp).toLocaleString('es-VE', {
                            dateStyle: 'short',
                            timeStyle: 'short',
                          })}{' '}
                          · {p.items.length} ítem(s)
                        </span>
                        <div className="flex items-center space-x-2">
                          <span
                            className={`px-2 py-0.5 rounded-full font-bold uppercase text-[10px] ${
                              p.paymentStatus === 'pagada'
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {p.paymentStatus}
                            {p.balanceUSD && p.balanceUSD > 0
                              ? ` (resta $${p.balanceUSD.toFixed(2)})`
                              : ''}
                          </span>
                          {p.balanceUSD && p.balanceUSD > 0 && (
                            <button
                              type="button"
                              onClick={() => payPurchaseBalance(p.id, p.balanceUSD || 0)}
                              className="px-2 py-0.5 rounded-lg bg-emerald-600 text-white font-bold text-[10px]"
                            >
                              Saldar
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* SUBTAB 3: WASTES */}
        {subTab === 'wastes' && (
          <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden">
            {wastes.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-10">
                No hay mermas ni consumos registrados todavía.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {wastes.map((w) => {
                  const reasonLabel =
                    WASTE_REASONS.find((r) => r.value === w.reason)?.label || w.reason;
                  return (
                    <div
                      key={w.id}
                      className="p-4 flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <p className="font-bold text-sm text-slate-900">
                          {w.quantity} {w.unit || 'u'} × {w.itemName}
                        </p>
                        <p className="text-slate-500">
                          {reasonLabel} ·{' '}
                          {new Date(w.timestamp).toLocaleString('es-VE', {
                            dateStyle: 'short',
                            timeStyle: 'short',
                          })}
                          {w.notes ? ` · "${w.notes}"` : ''}
                        </p>
                      </div>
                      <div className="flex items-center space-x-3">
                        <span className="font-black text-rose-600">-${w.costUSD.toFixed(2)}</span>
                        <button
                          type="button"
                          onClick={() => deleteWaste(w.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modals */}
      <IngredientModal
        key={editingIng?.id || (ingModalOpen ? 'new' : 'closed')}
        isOpen={ingModalOpen}
        onClose={() => setIngModalOpen(false)}
        editing={editingIng}
        onSave={async (data) => {
          if (editingIng) {
            await updateIngredient(editingIng.id, data);
            showToast('Insumo actualizado.');
          } else {
            await addIngredient(data);
            showToast('Insumo agregado a Despensa.');
          }
        }}
      />

      <PurchaseModal
        key={purchaseModalOpen ? 'open' : 'closed'}
        isOpen={purchaseModalOpen}
        onClose={() => setPurchaseModalOpen(false)}
        ingredients={ingredients}
        suppliers={suppliers}
        onSave={async (input) => {
          await recordPurchase(input);
          showToast('Compra registrada: stock y costos actualizados.');
        }}
      />

      <WasteModal
        key={wasteTarget?.id || (wasteModalOpen ? 'open' : 'closed')}
        isOpen={wasteModalOpen}
        onClose={() => setWasteModalOpen(false)}
        ingredients={ingredients}
        preselectedIngredient={wasteTarget}
        onSave={async (input) => {
          await recordWaste(input);
          showToast('Merma registrada y descontada de Despensa.');
        }}
      />
    </div>
  );
};
