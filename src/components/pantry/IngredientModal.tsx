import React, { useState } from 'react';
import { X, PackagePlus, Box, ShoppingBag, Layers } from 'lucide-react';
import { Ingredient, IngredientUnit } from '../../types';

interface IngredientModalProps {
  isOpen: boolean;
  onClose: () => void;
  editing?: Ingredient | null;
  onSave: (data: Omit<Ingredient, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
}

const UNITS: { value: IngredientUnit; label: string }[] = [
  { value: 'unidad', label: 'Unidad (pan, salchicha, lata...)' },
  { value: 'porcion', label: 'Porción (carne, tocineta, papas...)' },
  { value: 'kg', label: 'Kilogramos (kg)' },
  { value: 'g', label: 'Gramos (g)' },
  { value: 'litro', label: 'Litros (L)' },
  { value: 'ml', label: 'Mililitros (ml)' },
  { value: 'paquete', label: 'Paquete' },
  { value: 'caja', label: 'Caja / Bulto' },
];

export const IngredientModal: React.FC<IngredientModalProps> = ({
  isOpen,
  onClose,
  editing,
  onSave,
}) => {
  const [name, setName] = useState(editing?.name || '');
  const [category, setCategory] = useState(editing?.category || 'Insumos');
  const [unit, setUnit] = useState<IngredientUnit>(editing?.unit || 'unidad');
  const [stock, setStock] = useState(editing ? editing.stock.toString() : '0');
  const [minStock, setMinStock] = useState(editing?.minStock?.toString() || '10');
  const [costUSD, setCostUSD] = useState(editing ? editing.costUSD.toString() : '');
  const [hasPack, setHasPack] = useState(Boolean(editing?.packSize));
  const [packSize, setPackSize] = useState(editing?.packSize?.toString() || '');
  const [packCostUSD, setPackCostUSD] = useState(editing?.packCostUSD?.toString() || '');
  const [isDirectSale, setIsDirectSale] = useState(Boolean(editing?.isDirectSale));
  const [isPackaging, setIsPackaging] = useState(Boolean(editing?.isPackaging));
  const [saving, setSaving] = useState(false);

  if (!isOpen) return null;

  const handlePackCalc = (sizeStr: string, packCostStr: string) => {
    setPackSize(sizeStr);
    setPackCostUSD(packCostStr);
    const s = parseFloat(sizeStr);
    const c = parseFloat(packCostStr);
    if (s > 0 && c >= 0) {
      setCostUSD((c / s).toFixed(4));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const parsedPackSize = hasPack ? parseFloat(packSize) : undefined;
      const parsedPackCost = hasPack ? parseFloat(packCostUSD) : undefined;
      await onSave({
        name: name.trim(),
        category: category.trim() || 'Insumos',
        unit,
        stock: Math.max(0, parseFloat(stock) || 0),
        minStock: Math.max(0, parseFloat(minStock) || 0),
        costUSD: Math.max(0, parseFloat(costUSD) || 0),
        packSize: parsedPackSize && parsedPackSize > 0 ? parsedPackSize : undefined,
        packCostUSD: parsedPackCost !== undefined && !isNaN(parsedPackCost) ? parsedPackCost : undefined,
        isDirectSale,
        isPackaging,
        active: true,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-lg w-full max-h-[90vh] flex flex-col overflow-hidden">
        <div className="bg-brand-slate-900 text-white p-5 flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-brand-flame-500/20 text-brand-flame-400 flex items-center justify-center">
              <PackagePlus className="w-5 h-5" />
            </div>
            <h3 className="font-black text-base">
              {editing ? 'Editar Insumo / Bebida' : 'Nuevo Artículo en Despensa'}
            </h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4 text-xs">
          <div className="space-y-1">
            <label className="font-bold text-slate-800">Nombre *</label>
            <input
              type="text"
              required
              maxLength={100}
              placeholder="Ej. Pan de perro, Carne 150g, Envase anime, Refresco Lata..."
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-brand-flame-500"
            />
          </div>

          {/* Clasificación rápida */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                setIsDirectSale(false);
                setIsPackaging(false);
              }}
              className={`p-2.5 rounded-xl border text-center font-bold transition ${
                !isDirectSale && !isPackaging
                  ? 'bg-brand-flame-50 border-brand-flame-500 text-brand-flame-700'
                  : 'bg-slate-50 border-slate-200 text-slate-600'
              }`}
            >
              <Layers className="w-4 h-4 mx-auto mb-1" />
              <span>Insumo Receta</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIsDirectSale(true);
                setIsPackaging(false);
                setCategory('Bebidas');
              }}
              className={`p-2.5 rounded-xl border text-center font-bold transition ${
                isDirectSale
                  ? 'bg-sky-50 border-sky-500 text-sky-700'
                  : 'bg-slate-50 border-slate-200 text-slate-600'
              }`}
            >
              <ShoppingBag className="w-4 h-4 mx-auto mb-1" />
              <span>Bebida / Directo</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIsDirectSale(false);
                setIsPackaging(true);
                setCategory('Empaques');
              }}
              className={`p-2.5 rounded-xl border text-center font-bold transition ${
                isPackaging
                  ? 'bg-amber-50 border-amber-500 text-amber-800'
                  : 'bg-slate-50 border-slate-200 text-slate-600'
              }`}
            >
              <Box className="w-4 h-4 mx-auto mb-1" />
              <span>Empaque / Bolsa</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="font-bold text-slate-800">Grupo / Categoría</label>
              <input
                type="text"
                maxLength={60}
                placeholder="Ej. Panes, Proteínas, Bebidas, Empaques"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 font-semibold"
              />
            </div>

            <div className="space-y-1">
              <label className="font-bold text-slate-800">Unidad de control</label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value as IngredientUnit)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 font-semibold bg-white"
              >
                {UNITS.map((u) => (
                  <option key={u.value} value={u.value}>
                    {u.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="font-bold text-slate-800">Stock actual</label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-black"
              />
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-800">Alerta mínimo</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={minStock}
                onChange={(e) => setMinStock(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
              />
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-800">Costo unit. ($)</label>
              <input
                type="number"
                step="0.0001"
                min="0"
                required
                placeholder="0.00"
                value={costUSD}
                onChange={(e) => setCostUSD(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-black text-brand-emerald-700"
              />
            </div>
          </div>

          {/* Compra por paquete / bulto */}
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
            <label className="flex items-center space-x-2 cursor-pointer">
              <input
                type="checkbox"
                checked={hasPack}
                onChange={(e) => setHasPack(e.target.checked)}
                className="rounded text-brand-flame-600 focus:ring-brand-flame-500"
              />
              <span className="font-bold text-slate-800">
                Lo compro por paquete / bulto / caja (prorrateo automático)
              </span>
            </label>

            {hasPack && (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-slate-600">Unidades por paquete</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    placeholder="Ej. 20 panes o 24 latas"
                    value={packSize}
                    onChange={(e) => handlePackCalc(e.target.value, packCostUSD)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-600">Costo del paquete ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="Ej. 3.60"
                    value={packCostUSD}
                    onChange={(e) => handlePackCalc(packSize, e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold bg-white"
                  />
                </div>
              </div>
            )}
          </div>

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
              className="px-5 py-2.5 rounded-xl bg-brand-flame-600 hover:bg-brand-flame-700 text-white font-black transition disabled:opacity-60"
            >
              {saving ? 'Guardando...' : editing ? 'Guardar Cambios' : 'Agregar a Despensa'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
