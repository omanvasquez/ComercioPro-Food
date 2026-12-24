import React, { useState } from 'react';
import { X, PlusCircle } from 'lucide-react';
import { Category, Extra, Ingredient } from '../../types';

interface ExtraModalProps {
  isOpen: boolean;
  onClose: () => void;
  editing?: Extra | null;
  ingredients: Ingredient[];
  categories: Category[];
  onSave: (data: Omit<Extra, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
}

export const ExtraModal: React.FC<ExtraModalProps> = ({
  isOpen,
  onClose,
  editing,
  ingredients,
  categories,
  onSave,
}) => {
  const [name, setName] = useState(editing?.name || '');
  const [priceUSD, setPriceUSD] = useState(editing ? editing.priceUSD.toString() : '');
  const [costUSD, setCostUSD] = useState(editing?.costUSD !== undefined ? editing.costUSD.toString() : '0');
  const [ingredientId, setIngredientId] = useState(editing?.ingredientId || '');
  const [ingredientQty, setIngredientQty] = useState(
    editing?.ingredientQty !== undefined ? editing.ingredientQty.toString() : '1'
  );
  const [categoryIds, setCategoryIds] = useState<string[]>(editing?.categoryIds || []);
  const [saving, setSaving] = useState(false);

  if (!isOpen) return null;

  const handleIngredientSelect = (id: string) => {
    setIngredientId(id);
    const ing = ingredients.find((i) => i.id === id);
    if (ing) {
      const q = parseFloat(ingredientQty) || 1;
      setCostUSD((ing.costUSD * q).toFixed(2));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onSave({
        name: name.trim(),
        priceAnchor: 'USD',
        priceUSD: Math.max(0, parseFloat(priceUSD) || 0),
        costUSD: Math.max(0, parseFloat(costUSD) || 0),
        ingredientId: ingredientId || undefined,
        ingredientQty: ingredientId ? Math.max(0.01, parseFloat(ingredientQty) || 1) : undefined,
        categoryIds,
        available: editing ? editing.available : true,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden">
        <div className="bg-brand-slate-900 text-white p-5 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <PlusCircle className="w-5 h-5 text-brand-flame-400" />
            <h3 className="font-black text-base">
              {editing ? 'Editar Extra / Topping' : 'Nuevo Extra / Topping'}
            </h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          <div className="space-y-1">
            <label className="font-bold text-slate-800">Nombre del Extra *</label>
            <input
              type="text"
              required
              maxLength={80}
              placeholder="Ej. Extra Tocineta, Doble Carne, Huevo Frito..."
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="font-bold text-slate-800">Precio venta ($)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={priceUSD}
                onChange={(e) => setPriceUSD(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-black"
              />
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-800">Costo ($)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={costUSD}
                onChange={(e) => setCostUSD(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
              />
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
            <label className="font-bold text-slate-800 block">
              Descontar insumo de Despensa (Opcional)
            </label>
            <div className="flex gap-2">
              <select
                value={ingredientId}
                onChange={(e) => handleIngredientSelect(e.target.value)}
                className="flex-1 px-3 py-2 rounded-xl border border-slate-300 font-bold bg-white"
              >
                <option value="">-- Sin vínculo a stock --</option>
                {ingredients.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name} (${i.costUSD.toFixed(2)}/{i.unit})
                  </option>
                ))}
              </select>
              {ingredientId && (
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={ingredientQty}
                  onChange={(e) => setIngredientQty(e.target.value)}
                  className="w-20 px-2.5 py-2 rounded-xl border border-slate-300 font-bold bg-white"
                />
              )}
            </div>
          </div>

          {categories.length > 0 && (
            <div className="space-y-1.5">
              <label className="font-bold text-slate-800">Sugerido para categorías:</label>
              <div className="flex flex-wrap gap-1.5">
                {categories.map((c) => {
                  const active = categoryIds.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() =>
                        setCategoryIds((prev) =>
                          prev.includes(c.id) ? prev.filter((x) => x !== c.id) : [...prev, c.id]
                        )
                      }
                      className={`px-2.5 py-1 rounded-full border font-bold text-[11px] ${
                        active
                          ? 'bg-brand-slate-900 text-white border-brand-slate-900'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      {c.emoji} {c.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex items-center justify-end space-x-2 pt-2">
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
              className="px-5 py-2.5 rounded-xl bg-brand-flame-600 hover:bg-brand-flame-700 text-white font-black"
            >
              {saving ? 'Guardando...' : 'Guardar Extra'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
