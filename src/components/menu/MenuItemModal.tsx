import React, { useState, useMemo } from 'react';
import {
  X,
  UtensilsCrossed,
  Upload,
  Link as LinkIcon,
  Plus,
  Trash2,
  DollarSign,
  Banknote,
  Box,
  Layers,
  Flame,
  ShoppingBag,
} from 'lucide-react';
import {
  Category,
  ComboComponent,
  Extra,
  Ingredient,
  MenuItem,
  MenuItemType,
  PriceAnchor,
  RecipeEntry,
} from '../../types';
import { useCurrency } from '../../context/CurrencyContext';
import { useAuth } from '../../context/AuthContext';
import { compressImageToWebpDataUrl, isValidImageInput } from '../../services/imageCompressor';

interface MenuItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  editing?: MenuItem | null;
  categories: Category[];
  ingredients: Ingredient[];
  extras: Extra[];
  allMenuItems: MenuItem[];
  onSave: (data: Omit<MenuItem, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
}

const MENU_EMOJIS = ['🌭', '🍔', '🍟', '🥖', '🍗', '🫓', '🍕', '🌮', '🥩', '🔥', '🥤', '🍺', '🧃', '🍰', '🥗'];

export const MenuItemModal: React.FC<MenuItemModalProps> = ({
  isOpen,
  onClose,
  editing,
  categories,
  ingredients,
  extras,
  allMenuItems,
  onSave,
}) => {
  const { toVES, toUSD } = useCurrency();
  const { settings } = useAuth();

  const [itemType, setItemType] = useState<MenuItemType>(editing?.itemType || 'prepared');
  const [name, setName] = useState(editing?.name || '');
  const [description, setDescription] = useState(editing?.description || '');
  const [categoryId, setCategoryId] = useState(editing?.categoryId || categories[0]?.id || '');
  const [priceAnchor, setPriceAnchor] = useState<PriceAnchor>(editing?.priceAnchor || 'USD');
  const [priceUSD, setPriceUSD] = useState(editing ? editing.priceUSD.toString() : '');
  const [priceVES, setPriceVES] = useState(editing?.priceVES ? editing.priceVES.toString() : '');
  const [manualCostUSD, setManualCostUSD] = useState(
    editing?.manualCostUSD !== undefined ? editing.manualCostUSD.toString() : ''
  );

  // Direct sale ingredient
  const [directIngredientId, setDirectIngredientId] = useState(
    editing?.directIngredientId ||
      ingredients.find((i) => i.isDirectSale)?.id ||
      ingredients[0]?.id ||
      ''
  );

  // Optional recipe & packaging
  const [recipe, setRecipe] = useState<RecipeEntry[]>(editing?.recipe || []);
  const [packagingRecipe, setPackagingRecipe] = useState<RecipeEntry[]>(
    editing?.packagingRecipe || []
  );
  const [comboItems, setComboItems] = useState<ComboComponent[]>(editing?.comboItems || []);

  // Row pickers
  const [recIngId, setRecIngId] = useState(
    ingredients.find((i) => !i.isPackaging && !i.isDirectSale)?.id || ingredients[0]?.id || ''
  );
  const [recQty, setRecQty] = useState('1');
  const [packIngId, setPackIngId] = useState(
    ingredients.find((i) => i.isPackaging)?.id || ingredients[0]?.id || ''
  );
  const [packQty, setPackQty] = useState('1');
  const [comboMenuId, setComboMenuId] = useState(
    allMenuItems.find((m) => m.itemType !== 'combo' && m.id !== editing?.id)?.id || ''
  );
  const [comboQty, setComboQty] = useState('1');

  // Extras & removals
  const [extraIds, setExtraIds] = useState<string[]>(editing?.extraIds || []);
  const [quickRemovals, setQuickRemovals] = useState<string[]>(
    editing?.quickRemovals || settings.quickRemovalsDefault.slice(0, 4)
  );

  // Visuals
  const [emoji, setEmoji] = useState(editing?.emoji || '🍔');
  const [imageWebp, setImageWebp] = useState(editing?.imageWebp || '');
  const [imageUrlMode, setImageUrlMode] = useState(false);
  const [imgError, setImgError] = useState<string | null>(null);
  const [compressing, setCompressing] = useState(false);

  const [kitchenStation, setKitchenStation] = useState(editing?.kitchenStation || 'Plancha');
  const [showInPublicMenu, setShowInPublicMenu] = useState(editing?.showInPublicMenu !== false);
  const [saving, setSaving] = useState(false);

  // Live cost & margin preview
  const effectivePriceUSD = useMemo(() => {
    if (priceAnchor === 'VES') return toUSD(parseFloat(priceVES) || 0);
    return parseFloat(priceUSD) || 0;
  }, [priceAnchor, priceUSD, priceVES, toUSD]);

  const previewCost = useMemo(() => {
    let base = 0;
    if (itemType === 'direct_sale') {
      const ing = ingredients.find((i) => i.id === directIngredientId);
      base = ing ? ing.costUSD : parseFloat(manualCostUSD) || 0;
    } else if (itemType === 'combo' && comboItems.length > 0) {
      base = comboItems.reduce((sum, c) => {
        const sub = allMenuItems.find((m) => m.id === c.menuItemId);
        if (!sub) return sum;
        const subCost =
          sub.recipe && sub.recipe.length > 0
            ? sub.recipe.reduce((s, r) => {
                const ing = ingredients.find((i) => i.id === r.ingredientId);
                return s + (ing ? ing.costUSD * r.qty : 0);
              }, 0)
            : sub.manualCostUSD || 0;
        return sum + subCost * c.qty;
      }, 0);
    } else if (recipe.length > 0) {
      base = recipe.reduce((sum, r) => {
        const ing = ingredients.find((i) => i.id === r.ingredientId);
        return sum + (ing ? ing.costUSD * r.qty : 0);
      }, 0);
    } else {
      base = parseFloat(manualCostUSD) || 0;
    }

    const pack = packagingRecipe.reduce((sum, r) => {
      const ing = ingredients.find((i) => i.id === r.ingredientId);
      return sum + (ing ? ing.costUSD * r.qty : 0);
    }, 0);

    return {
      base: Math.round(base * 100) / 100,
      withPack: Math.round((base + pack) * 100) / 100,
    };
  }, [itemType, directIngredientId, recipe, packagingRecipe, comboItems, manualCostUSD, ingredients, allMenuItems]);

  const marginPercent =
    effectivePriceUSD > 0
      ? Math.round(((effectivePriceUSD - previewCost.base) / effectivePriceUSD) * 1000) / 10
      : null;

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImgError(null);
    setCompressing(true);
    try {
      const dataUrl = await compressImageToWebpDataUrl(file);
      setImageWebp(dataUrl);
    } catch (err) {
      setImgError(err instanceof Error ? err.message : 'Error comprimiendo imagen');
    } finally {
      setCompressing(false);
    }
  };

  const addRecipeRow = () => {
    const ing = ingredients.find((i) => i.id === recIngId);
    const q = parseFloat(recQty);
    if (!ing || !(q > 0)) return;
    setRecipe((prev) => [
      ...prev.filter((r) => r.ingredientId !== ing.id),
      { ingredientId: ing.id, ingredientName: ing.name, qty: q, unit: ing.unit },
    ]);
    setRecQty('1');
  };

  const addPackRow = () => {
    const ing = ingredients.find((i) => i.id === packIngId);
    const q = parseFloat(packQty);
    if (!ing || !(q > 0)) return;
    setPackagingRecipe((prev) => [
      ...prev.filter((r) => r.ingredientId !== ing.id),
      { ingredientId: ing.id, ingredientName: ing.name, qty: q, unit: ing.unit },
    ]);
    setPackQty('1');
  };

  const addComboRow = () => {
    const item = allMenuItems.find((m) => m.id === comboMenuId);
    const q = parseInt(comboQty, 10);
    if (!item || !(q > 0)) return;
    setComboItems((prev) => [
      ...prev.filter((c) => c.menuItemId !== item.id),
      { menuItemId: item.id, menuItemName: item.name, qty: q },
    ]);
    setComboQty('1');
  };

  const toggleExtra = (id: string) => {
    setExtraIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleRemoval = (rem: string) => {
    setQuickRemovals((prev) => (prev.includes(rem) ? prev.filter((x) => x !== rem) : [...prev, rem]));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !categoryId) return;
    if (imageWebp && !isValidImageInput(imageWebp)) {
      setImgError('La URL debe empezar con https:// o ser una foto comprimida válida (< 45 KB).');
      return;
    }

    const finalUSD = priceAnchor === 'USD' ? parseFloat(priceUSD) || 0 : toUSD(parseFloat(priceVES) || 0);
    const finalVES = priceAnchor === 'VES' ? parseFloat(priceVES) || 0 : toVES(finalUSD);
    const cat = categories.find((c) => c.id === categoryId);

    setSaving(true);
    try {
      await onSave({
        name: name.trim(),
        description: description.trim() || undefined,
        categoryId,
        categoryName: cat?.name || 'General',
        itemType,
        priceAnchor,
        priceUSD: Math.max(0, finalUSD),
        priceVES: Math.max(0, finalVES),
        manualCostUSD:
          manualCostUSD !== '' ? Math.max(0, parseFloat(manualCostUSD) || 0) : previewCost.base,
        computedCostUSD: previewCost.base,
        directIngredientId: itemType === 'direct_sale' ? directIngredientId || undefined : undefined,
        recipe: itemType === 'prepared' ? recipe : undefined,
        packagingRecipe: itemType !== 'direct_sale' ? packagingRecipe : undefined,
        comboItems: itemType === 'combo' ? comboItems : undefined,
        extraIds: itemType !== 'direct_sale' ? extraIds : undefined,
        quickRemovals,
        emoji,
        imageWebp: imageWebp.trim() || '',
        available: editing ? editing.available : true,
        showInPublicMenu,
        kitchenStation: kitchenStation.trim() || 'Plancha',
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-2xl w-full max-h-[92vh] flex flex-col overflow-hidden">
        <div className="bg-brand-slate-900 text-white p-5 flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="w-10 h-10 rounded-xl bg-brand-flame-500/20 text-brand-flame-400 flex items-center justify-center text-xl">
              {emoji}
            </div>
            <div>
              <h3 className="font-black text-base">
                {editing ? 'Editar Plato / Artículo' : 'Nuevo Artículo del Menú'}
              </h3>
              <p className="text-[11px] text-slate-400">
                Configura precio USD/Bs, receta opcional de insumos y foto ligera WebP
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4 text-xs">
          {/* Tipo de artículo */}
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'prepared' as MenuItemType, label: 'Plato Preparado', icon: UtensilsCrossed },
              { id: 'direct_sale' as MenuItemType, label: 'Bebida / Directo', icon: ShoppingBag },
              { id: 'combo' as MenuItemType, label: 'Combo / Promo', icon: Flame },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setItemType(t.id)}
                  className={`p-2.5 rounded-xl border font-bold flex flex-col items-center space-y-1 transition ${
                    itemType === t.id
                      ? 'bg-brand-flame-50 border-brand-flame-500 text-brand-flame-700'
                      : 'bg-slate-50 border-slate-200 text-slate-600'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {/* Nombre, categoría, estación */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-6 space-y-1">
              <label className="font-bold text-slate-800">Nombre en Menú *</label>
              <input
                type="text"
                required
                maxLength={100}
                placeholder="Ej. Hamburguesa Doble Carne"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-brand-flame-500"
              />
            </div>
            <div className="sm:col-span-4 space-y-1">
              <label className="font-bold text-slate-800">Categoría *</label>
              <select
                required
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 font-bold bg-white"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.emoji} {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2 space-y-1">
              <label className="font-bold text-slate-800">Estación</label>
              <input
                type="text"
                value={kitchenStation}
                onChange={(e) => setKitchenStation(e.target.value)}
                placeholder="Plancha"
                className="w-full px-2.5 py-2.5 rounded-xl border border-slate-300 font-semibold"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="font-bold text-slate-800">Descripción corta (visible en Menú Digital)</label>
            <input
              type="text"
              maxLength={300}
              placeholder="Ej. Pan artesanal, carne 150g, queso amarillo fundido, papitas y salsas."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300"
            />
          </div>

          {/* Precio con Doble Anclaje + Costo/Margen en vivo */}
          <div className="p-3.5 rounded-2xl bg-amber-50/60 border border-amber-200 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-black text-amber-950">Precio de Venta (Doble Anclaje)</span>
              {marginPercent !== null && (
                <span
                  className={`px-2.5 py-0.5 rounded-full font-black text-[11px] ${
                    marginPercent < settings.lowMarginAlertPercent
                      ? 'bg-rose-100 text-rose-700'
                      : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  Margen: {marginPercent}% (Costo ${previewCost.base.toFixed(2)}
                  {previewCost.withPack > previewCost.base
                    ? ` / Llevar $${previewCost.withPack.toFixed(2)}`
                    : ''}
                  )
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="flex rounded-xl overflow-hidden border border-slate-300 bg-white">
                <button
                  type="button"
                  onClick={() => setPriceAnchor('USD')}
                  className={`flex-1 py-2 font-bold flex items-center justify-center space-x-1 ${
                    priceAnchor === 'USD' ? 'bg-brand-slate-900 text-white' : 'text-slate-600'
                  }`}
                >
                  <DollarSign className="w-3.5 h-3.5" />
                  <span>USD</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPriceAnchor('VES')}
                  className={`flex-1 py-2 font-bold flex items-center justify-center space-x-1 ${
                    priceAnchor === 'VES' ? 'bg-brand-slate-900 text-white' : 'text-slate-600'
                  }`}
                >
                  <Banknote className="w-3.5 h-3.5" />
                  <span>Fijo Bs</span>
                </button>
              </div>

              {priceAnchor === 'USD' ? (
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  placeholder="Precio en $"
                  value={priceUSD}
                  onChange={(e) => setPriceUSD(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-300 text-sm font-black bg-white"
                />
              ) : (
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  placeholder="Precio fijo en Bs"
                  value={priceVES}
                  onChange={(e) => setPriceVES(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-300 text-sm font-black bg-white"
                />
              )}

              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="Costo estimado $ (sin receta)"
                value={manualCostUSD}
                onChange={(e) => setManualCostUSD(e.target.value)}
                disabled={itemType === 'direct_sale' || recipe.length > 0}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white disabled:bg-slate-100 disabled:text-slate-400"
                title="Si agregas insumos de receta abajo, el costo se calcula automáticamente."
              />
            </div>
          </div>

          {/* Vínculo según tipo */}
          {itemType === 'direct_sale' && (
            <div className="p-3.5 rounded-2xl bg-sky-50 border border-sky-200 space-y-2">
              <label className="font-black text-sky-900 block">
                Artículo vinculado en Despensa (descuenta 1 a 1)
              </label>
              <select
                value={directIngredientId}
                onChange={(e) => setDirectIngredientId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-sky-300 font-bold bg-white"
              >
                <option value="">-- Selecciona bebida o producto --</option>
                {ingredients.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name} · Stock: {i.stock} {i.unit} · Costo: ${i.costUSD.toFixed(2)}
                  </option>
                ))}
              </select>
            </div>
          )}

          {itemType === 'prepared' && (
            <div className="space-y-3">
              {/* Receta opcional de insumos críticos */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-black text-slate-800 flex items-center space-x-1.5">
                    <Layers className="w-4 h-4 text-brand-flame-600" />
                    <span>Receta de Insumos Críticos (Opcional)</span>
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Ej. 1 pan + 1 carne + 1 queso
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={recIngId}
                    onChange={(e) => setRecIngId(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-300 font-bold bg-white"
                  >
                    {ingredients
                      .filter((i) => !i.isPackaging)
                      .map((i) => (
                        <option key={i.id} value={i.id}>
                          {i.name} (${i.costUSD.toFixed(2)}/{i.unit})
                        </option>
                      ))}
                  </select>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={recQty}
                    onChange={(e) => setRecQty(e.target.value)}
                    className="w-20 px-2.5 py-2 rounded-xl border border-slate-300 font-bold bg-white"
                  />
                  <button
                    type="button"
                    onClick={addRecipeRow}
                    className="px-3 py-2 rounded-xl bg-brand-slate-900 text-white font-bold"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                {recipe.length > 0 && (
                  <div className="space-y-1">
                    {recipe.map((r) => (
                      <div
                        key={r.ingredientId}
                        className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-white border border-slate-200"
                      >
                        <span className="font-bold text-slate-800">
                          {r.qty} {r.unit || 'u'} × {r.ingredientName}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setRecipe((prev) => prev.filter((x) => x.ingredientId !== r.ingredientId))
                          }
                          className="text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Empaques opcionales (solo Para llevar / Delivery) */}
              <div className="p-3.5 rounded-2xl bg-amber-50/40 border border-amber-200/80 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-black text-amber-950 flex items-center space-x-1.5">
                    <Box className="w-4 h-4 text-amber-600" />
                    <span>Empaque automático (solo Para llevar / Delivery)</span>
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={packIngId}
                    onChange={(e) => setPackIngId(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-300 font-bold bg-white"
                  >
                    {ingredients.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name} {i.isPackaging ? '📦' : ''} (${i.costUSD.toFixed(2)})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    step="1"
                    min="1"
                    value={packQty}
                    onChange={(e) => setPackQty(e.target.value)}
                    className="w-20 px-2.5 py-2 rounded-xl border border-slate-300 font-bold bg-white"
                  />
                  <button
                    type="button"
                    onClick={addPackRow}
                    className="px-3 py-2 rounded-xl bg-amber-600 text-white font-bold"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                {packagingRecipe.length > 0 && (
                  <div className="space-y-1">
                    {packagingRecipe.map((r) => (
                      <div
                        key={r.ingredientId}
                        className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-white border border-amber-200"
                      >
                        <span className="font-bold text-slate-800">
                          {r.qty} × {r.ingredientName}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setPackagingRecipe((prev) =>
                              prev.filter((x) => x.ingredientId !== r.ingredientId)
                            )
                          }
                          className="text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {itemType === 'combo' && (
            <div className="p-3.5 rounded-2xl bg-orange-50/70 border border-orange-200 space-y-2.5">
              <p className="font-black text-orange-950">Platos incluidos en el Combo</p>
              <div className="flex items-center gap-2">
                <select
                  value={comboMenuId}
                  onChange={(e) => setComboMenuId(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-300 font-bold bg-white"
                >
                  <option value="">-- Selecciona un plato o bebida --</option>
                  {allMenuItems
                    .filter((m) => m.itemType !== 'combo' && m.id !== editing?.id)
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.emoji} {m.name} (${m.priceUSD.toFixed(2)})
                      </option>
                    ))}
                </select>
                <input
                  type="number"
                  min="1"
                  value={comboQty}
                  onChange={(e) => setComboQty(e.target.value)}
                  className="w-20 px-2.5 py-2 rounded-xl border border-slate-300 font-bold bg-white"
                />
                <button
                  type="button"
                  onClick={addComboRow}
                  className="px-3 py-2 rounded-xl bg-brand-flame-600 text-white font-bold"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              {comboItems.map((c) => (
                <div
                  key={c.menuItemId}
                  className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-white border border-orange-200"
                >
                  <span className="font-bold text-slate-800">
                    {c.qty} × {c.menuItemName}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setComboItems((prev) => prev.filter((x) => x.menuItemId !== c.menuItemId))
                    }
                    className="text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Extras y Exclusiones */}
          {itemType !== 'direct_sale' && extras.length > 0 && (
            <div className="space-y-1.5">
              <label className="font-bold text-slate-800">Extras / Toppings permitidos</label>
              <div className="flex flex-wrap gap-1.5">
                {extras.map((ex) => {
                  const active = extraIds.includes(ex.id);
                  return (
                    <button
                      key={ex.id}
                      type="button"
                      onClick={() => toggleExtra(ex.id)}
                      className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition ${
                        active
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      + {ex.name} (${ex.priceUSD.toFixed(2)})
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="font-bold text-slate-800">Exclusiones rápidas ("Sin...")</label>
            <div className="flex flex-wrap gap-1.5">
              {settings.quickRemovalsDefault.map((rem) => {
                const active = quickRemovals.includes(rem);
                return (
                  <button
                    key={rem}
                    type="button"
                    onClick={() => toggleRemoval(rem)}
                    className={`px-2.5 py-1 rounded-full border text-[11px] font-bold transition ${
                      active
                        ? 'bg-rose-600 text-white border-rose-600'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    {rem}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Visual: Emoji + Foto ligera WebP / URL */}
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-black text-slate-800">Ícono o Foto del Plato (Optimización automática)</span>
              <button
                type="button"
                onClick={() => setImageUrlMode(!imageUrlMode)}
                className="text-[11px] font-bold text-brand-flame-600 hover:underline flex items-center space-x-1"
              >
                <LinkIcon className="w-3 h-3" />
                <span>{imageUrlMode ? 'Subir foto WebP' : 'Pegar URL https://'}</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {MENU_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setEmoji(em)}
                  className={`w-9 h-9 rounded-xl text-lg flex items-center justify-center border ${
                    emoji === em
                      ? 'bg-brand-flame-100 border-brand-flame-500 scale-105'
                      : 'bg-white border-slate-200'
                  }`}
                >
                  {em}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3">
              {imageWebp && (
                <div className="relative w-16 h-16 rounded-2xl overflow-hidden border border-slate-300 shrink-0">
                  <img src={imageWebp} alt={name} className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setImageWebp('')}
                    className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-slate-900/80 text-white text-[10px] font-black"
                    title="Quitar foto"
                  >
                    ×
                  </button>
                </div>
              )}

              {imageUrlMode ? (
                <input
                  type="url"
                  placeholder="https://... (imagen opcional)"
                  value={imageWebp}
                  onChange={(e) => setImageWebp(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                />
              ) : (
                <label className="flex-1 cursor-pointer py-2.5 px-4 rounded-xl border border-dashed border-slate-400 bg-white hover:bg-slate-50 text-center font-bold text-slate-700 flex items-center justify-center space-x-2">
                  <Upload className="w-4 h-4 text-brand-flame-600" />
                  <span>
                    {compressing
                      ? 'Comprimiendo a WebP...'
                      : imageWebp
                      ? 'Cambiar foto (auto WebP < 35KB)'
                      : 'Subir foto opcional (auto WebP < 35KB)'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
              )}
            </div>
            {imgError && <p className="text-rose-600 font-bold">{imgError}</p>}
          </div>

          <label className="flex items-center space-x-2 cursor-pointer font-bold text-slate-700">
            <input
              type="checkbox"
              checked={showInPublicMenu}
              onChange={(e) => setShowInPublicMenu(e.target.checked)}
            />
            <span>Mostrar en el Menú Digital QR público</span>
          </label>

          <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-300 font-bold text-slate-700"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-xl bg-brand-flame-600 hover:bg-brand-flame-700 text-white font-black shadow-lg shadow-brand-flame-600/20 disabled:opacity-50"
            >
              {saving ? 'Guardando...' : editing ? 'Guardar Cambios' : 'Crear en Menú'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
