import React, { useState, useMemo } from 'react';
import {
  BookOpen,
  Plus,
  Search,
  Sparkles,
  Edit3,
  Trash2,
  AlertTriangle,
  Power,
  Layers,
  Flame,
  Package,
} from 'lucide-react';
import { useMenu } from '../../context/MenuContext';
import { usePantry } from '../../context/PantryContext';
import { useAuth } from '../../context/AuthContext';
import { Extra, MenuItem } from '../../types';
import { MenuItemModal } from './MenuItemModal';
import { ExtraModal } from './ExtraModal';

type SubTab = 'items' | 'extras' | 'categories';

interface MenuViewProps {
  onOpenPantry?: () => void;
}

export const MenuView: React.FC<MenuViewProps> = ({ onOpenPantry }) => {
  const {
    categories,
    menuItems,
    extras,
    addCategory,
    deleteCategory,
    addMenuItem,
    updateMenuItem,
    deleteMenuItem,
    toggleItemAvailable,
    addExtra,
    updateExtra,
    deleteExtra,
    toggleExtraAvailable,
    getItemPriceUSD,
    getItemPriceVES,
    getExtraPriceUSD,
    getExtraPriceVES,
    getItemCostUSD,
    getItemMarginPercent,
    getAvailableServings,
    seedStarterTemplate,
  } = useMenu();
  const { ingredients } = usePantry();
  const { settings } = useAuth();

  const [subTab, setSubTab] = useState<SubTab>('items');
  const [search, setSearch] = useState('');
  const [selectedCat, setSelectedCat] = useState<string>('all');
  const [toast, setToast] = useState<string | null>(null);

  // Modals
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [extraModalOpen, setExtraModalOpen] = useState(false);
  const [editingExtra, setEditingExtra] = useState<Extra | null>(null);

  // New category quick form
  const [catName, setCatName] = useState('');
  const [catEmoji, setCatEmoji] = useState('🍔');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const filteredItems = useMemo(() => {
    return menuItems.filter((item) => {
      const matchSearch =
        item.name.toLowerCase().includes(search.toLowerCase()) ||
        (item.categoryName || '').toLowerCase().includes(search.toLowerCase());
      const matchCat = selectedCat === 'all' || item.categoryId === selectedCat;
      return matchSearch && matchCat;
    });
  }, [menuItems, search, selectedCat]);

  const lowMarginCount = useMemo(() => {
    return menuItems.filter((m) => {
      const margin = getItemMarginPercent(m, 'para_llevar');
      return margin !== null && margin < settings.lowMarginAlertPercent;
    }).length;
  }, [menuItems, getItemMarginPercent, settings.lowMarginAlertPercent]);

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    await addCategory({ name: catName.trim(), emoji: catEmoji || '🍽️', color: '#ea580c' });
    setCatName('');
    showToast('Categoría creada.');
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
              <BookOpen className="w-6 h-6 text-brand-flame-600" />
              <span>Menú, Extras y Combos</span>
            </h1>
            <p className="text-xs text-slate-500">
              Administra lo que vendes en Caja y Menú Digital. Activa recetas opcionales y pausa platos agotados en 1 toque.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onOpenPantry && (
              <button
                type="button"
                onClick={onOpenPantry}
                className="md:hidden px-3.5 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 font-bold text-xs flex items-center space-x-1.5"
              >
                <Package className="w-4 h-4 text-brand-flame-600" />
                <span>Despensa</span>
              </button>
            )}
            {menuItems.length === 0 && (
              <button
                type="button"
                onClick={async () => {
                  await seedStarterTemplate();
                  showToast('Plantilla Perros & Burgers lista para personalizar.');
                }}
                className="px-4 py-2.5 rounded-xl bg-brand-gold-500 hover:bg-brand-gold-600 text-brand-slate-950 font-black text-xs flex items-center space-x-1.5"
              >
                <Sparkles className="w-4 h-4" />
                <span>Cargar Plantilla Comida VE</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setEditingExtra(null);
                setExtraModalOpen(true);
              }}
              className="px-3.5 py-2.5 rounded-xl bg-brand-slate-900 hover:bg-brand-slate-800 text-white font-bold text-xs flex items-center space-x-1.5"
            >
              <Plus className="w-4 h-4 text-brand-flame-400" />
              <span>Nuevo Extra</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (categories.length === 0) {
                  setSubTab('categories');
                  showToast('Crea primero al menos una categoría o carga la plantilla.');
                  return;
                }
                setEditingItem(null);
                setItemModalOpen(true);
              }}
              className="px-4 py-2.5 rounded-xl bg-brand-flame-600 hover:bg-brand-flame-700 text-white font-black text-xs flex items-center space-x-1.5 shadow-md shadow-brand-flame-600/20"
            >
              <Plus className="w-4 h-4" />
              <span>Nuevo Plato / Combo</span>
            </button>
          </div>
        </div>

        {/* Low margin alert */}
        {lowMarginCount > 0 && (
          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 flex items-center space-x-2.5 text-xs text-rose-800 font-bold">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>
              Tienes {lowMarginCount} artículo(s) con margen menor a {settings.lowMarginAlertPercent}% (incluyendo empaque para llevar). Revisa tus precios o costos de despensa.
            </span>
          </div>
        )}

        {/* Subtabs */}
        <div className="flex items-center space-x-2 border-b border-slate-200 pb-2 overflow-x-auto">
          {[
            { id: 'items' as SubTab, label: `Platos y Combos (${menuItems.length})` },
            { id: 'extras' as SubTab, label: `Extras / Toppings (${extras.length})` },
            { id: 'categories' as SubTab, label: `Categorías (${categories.length})` },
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

        {/* SUBTAB 1: ITEMS */}
        {subTab === 'items' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar perro, hamburguesa, combo, bebida..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
                />
              </div>
              <div className="flex items-center space-x-1.5 overflow-x-auto">
                <button
                  type="button"
                  onClick={() => setSelectedCat('all')}
                  className={`px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap border ${
                    selectedCat === 'all'
                      ? 'bg-brand-flame-600 text-white border-brand-flame-600'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  Todos
                </button>
                {categories.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedCat(c.id)}
                    className={`px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap border ${
                      selectedCat === c.id
                        ? 'bg-brand-flame-600 text-white border-brand-flame-600'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    {c.emoji} {c.name}
                  </button>
                ))}
              </div>
            </div>

            {filteredItems.length === 0 ? (
              <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-2">
                <p className="text-sm font-bold text-slate-700">Tu menú está vacío en esta vista.</p>
                <p className="text-xs text-slate-400">
                  Crea tu primer plato o carga la plantilla venezolana de Perros & Burgers con 1 clic.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {filteredItems.map((item) => {
                  const pUSD = getItemPriceUSD(item);
                  const pVES = getItemPriceVES(item);
                  const costLocal = getItemCostUSD(item, 'comer_aqui');
                  const costTakeout = getItemCostUSD(item, 'para_llevar');
                  const margin = getItemMarginPercent(item, 'para_llevar');
                  const servings = getAvailableServings(item);
                  const isLowMargin = margin !== null && margin < settings.lowMarginAlertPercent;

                  return (
                    <div
                      key={item.id}
                      className={`bg-white rounded-2xl border p-4 flex flex-col justify-between gap-3 transition ${
                        !item.available
                          ? 'opacity-70 border-slate-200 bg-slate-50'
                          : isLowMargin
                          ? 'border-rose-300'
                          : 'border-slate-200'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        {item.imageWebp ? (
                          <img
                            src={item.imageWebp}
                            alt={item.name}
                            className="w-14 h-14 rounded-2xl object-cover border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="w-14 h-14 rounded-2xl bg-brand-slate-900 text-2xl flex items-center justify-center shrink-0">
                            {item.emoji || '🍔'}
                          </div>
                        )}

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-black text-sm text-slate-900 truncate">
                              {item.name}
                            </span>
                            {item.itemType === 'combo' && (
                              <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-orange-100 text-orange-700 inline-flex items-center">
                                <Flame className="w-2.5 h-2.5 mr-0.5" /> COMBO
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500">{item.categoryName}</p>
                          <div className="flex items-baseline space-x-2 mt-1">
                            <span className="text-base font-black text-brand-flame-600">
                              ${pUSD.toFixed(2)}
                            </span>
                            <span className="text-[11px] font-bold text-slate-500">
                              Bs {pVES.toLocaleString('es-VE', { minimumFractionDigits: 2 })}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Costo, Margen y Stock por receta */}
                      <div className="flex flex-wrap items-center justify-between gap-1.5 bg-slate-50 rounded-xl px-3 py-2 text-[11px]">
                        <span className="text-slate-600 font-semibold">
                          Costo: <strong>${costLocal.toFixed(2)}</strong>
                          {costTakeout > costLocal ? ` (Llevar $${costTakeout.toFixed(2)})` : ''}
                        </span>
                        {margin !== null && (
                          <span
                            className={`font-black px-2 py-0.5 rounded-full ${
                              isLowMargin
                                ? 'bg-rose-100 text-rose-700'
                                : 'bg-emerald-100 text-emerald-700'
                            }`}
                          >
                            {margin}% margen
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span className="inline-flex items-center space-x-1">
                          <Layers className="w-3.5 h-3.5 text-slate-400" />
                          <span>
                            {servings !== null
                              ? `Alcanza para ${servings} u.`
                              : item.recipe?.length
                              ? `${item.recipe.length} insumos`
                              : 'Sin receta (modo rápido)'}
                          </span>
                        </span>
                        <span className="font-semibold">
                          {item.showInPublicMenu !== false ? 'QR visible' : 'Solo POS'}
                        </span>
                      </div>

                      {/* Footer: Switch Agotado + acciones */}
                      <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() => toggleItemAvailable(item.id, !item.available)}
                          className={`px-3 py-1.5 rounded-xl text-[11px] font-black flex items-center space-x-1.5 transition ${
                            item.available
                              ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200'
                              : 'bg-rose-600 text-white hover:bg-rose-700'
                          }`}
                        >
                          <Power className="w-3.5 h-3.5" />
                          <span>{item.available ? 'Disponible' : 'AGOTADO (86)'}</span>
                        </button>

                        <div className="flex items-center space-x-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingItem(item);
                              setItemModalOpen(true);
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-100"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (confirm(`¿Eliminar "${item.name}" del menú?`)) {
                                deleteMenuItem(item.id);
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

        {/* SUBTAB 2: EXTRAS */}
        {subTab === 'extras' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {extras.length === 0 ? (
              <div className="sm:col-span-3 bg-white rounded-3xl border border-slate-200 p-10 text-center text-xs text-slate-400">
                Aún no tienes extras configurados (ej. +Queso, +Tocineta, +Huevo, +Doble Carne).
              </div>
            ) : (
              extras.map((ex) => {
                const ing = ingredients.find((i) => i.id === ex.ingredientId);
                return (
                  <div
                    key={ex.id}
                    className={`bg-white rounded-2xl border p-4 flex flex-col justify-between gap-3 ${
                      !ex.available ? 'opacity-65 bg-slate-50 border-slate-200' : 'border-slate-200'
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="font-black text-sm text-slate-900">+ {ex.name}</p>
                        <p className="text-xs font-bold text-brand-flame-600 mt-0.5">
                          ${getExtraPriceUSD(ex).toFixed(2)} · Bs{' '}
                          {getExtraPriceVES(ex).toLocaleString('es-VE', { minimumFractionDigits: 2 })}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-1">
                          Costo: ${(ex.costUSD || 0).toFixed(2)}
                          {ing ? ` · Descuenta ${ex.ingredientQty || 1} × ${ing.name}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => toggleExtraAvailable(ex.id, !ex.available)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-black ${
                          ex.available
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-rose-600 text-white'
                        }`}
                      >
                        {ex.available ? 'Disponible' : 'Agotado'}
                      </button>
                      <div className="flex items-center space-x-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingExtra(ex);
                            setExtraModalOpen(true);
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteExtra(ex.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* SUBTAB 3: CATEGORIES */}
        {subTab === 'categories' && (
          <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4 max-w-2xl">
            <form onSubmit={handleAddCategory} className="flex items-center gap-2 text-xs">
              <input
                type="text"
                value={catEmoji}
                onChange={(e) => setCatEmoji(e.target.value)}
                className="w-14 text-center py-2.5 rounded-xl border border-slate-300 text-lg"
                maxLength={4}
              />
              <input
                type="text"
                required
                placeholder="Nueva categoría (ej. Arepas, Pollos, Tequeños...)"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
              />
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-brand-flame-600 hover:bg-brand-flame-700 text-white font-black"
              >
                + Crear
              </button>
            </form>

            <div className="divide-y divide-slate-100">
              {categories.map((c) => {
                const count = menuItems.filter((m) => m.categoryId === c.id).length;
                return (
                  <div key={c.id} className="py-3 flex items-center justify-between">
                    <div className="flex items-center space-x-2.5">
                      <span className="text-xl">{c.emoji || '🍽️'}</span>
                      <div>
                        <p className="font-bold text-sm text-slate-900">{c.name}</p>
                        <p className="text-[11px] text-slate-500">{count} producto(s)</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (count > 0) {
                          showToast('Reasigna o elimina primero los platos de esta categoría.');
                          return;
                        }
                        deleteCategory(c.id);
                      }}
                      className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Modals */}
      <MenuItemModal
        key={editingItem?.id || (itemModalOpen ? 'new' : 'closed')}
        isOpen={itemModalOpen}
        onClose={() => setItemModalOpen(false)}
        editing={editingItem}
        categories={categories}
        ingredients={ingredients}
        extras={extras}
        allMenuItems={menuItems}
        onSave={async (data) => {
          if (editingItem) {
            await updateMenuItem(editingItem.id, data);
            showToast('Plato actualizado.');
          } else {
            await addMenuItem(data);
            showToast('Plato agregado al Menú.');
          }
        }}
      />

      <ExtraModal
        key={editingExtra?.id || (extraModalOpen ? 'new' : 'closed')}
        isOpen={extraModalOpen}
        onClose={() => setExtraModalOpen(false)}
        editing={editingExtra}
        ingredients={ingredients}
        categories={categories}
        onSave={async (data) => {
          if (editingExtra) {
            await updateExtra(editingExtra.id, data);
            showToast('Extra actualizado.');
          } else {
            await addExtra(data);
            showToast('Extra creado.');
          }
        }}
      />
    </div>
  );
};
