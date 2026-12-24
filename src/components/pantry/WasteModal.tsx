import React, { useState } from 'react';
import { X, AlertTriangle } from 'lucide-react';
import { Ingredient, WasteReason } from '../../types';

interface WasteModalProps {
  isOpen: boolean;
  onClose: () => void;
  ingredients: Ingredient[];
  preselectedIngredient?: Ingredient | null;
  onSave: (input: {
    itemType: 'menu_item' | 'ingredient';
    itemId: string;
    itemName: string;
    quantity: number;
    unit?: string;
    costUSD: number;
    reason: WasteReason;
    notes?: string;
  }) => Promise<void>;
}

export const WASTE_REASONS: { value: WasteReason; label: string }[] = [
  { value: 'comida_personal', label: '🍽️ Comida del personal (cena / turno)' },
  { value: 'error_cocina', label: '🔥 Error de cocina / se quemó' },
  { value: 'cortesia', label: '🎁 Cortesía / degustación' },
  { value: 'danado', label: '⚠️ Dañado / derrame' },
  { value: 'vencido', label: '📅 Vencido / mal estado' },
  { value: 'otro', label: '📝 Otro motivo' },
];

export const WasteModal: React.FC<WasteModalProps> = ({
  isOpen,
  onClose,
  ingredients,
  preselectedIngredient,
  onSave,
}) => {
  const [ingId, setIngId] = useState(preselectedIngredient?.id || ingredients[0]?.id || '');
  const [quantity, setQuantity] = useState('1');
  const [reason, setReason] = useState<WasteReason>('comida_personal');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  if (!isOpen) return null;

  const selectedIng = ingredients.find((i) => i.id === ingId);
  const parsedQty = Math.max(0.01, parseFloat(quantity) || 0);
  const estimatedCost = selectedIng ? Math.round(selectedIng.costUSD * parsedQty * 100) / 100 : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedIng) return;
    setSaving(true);
    try {
      await onSave({
        itemType: 'ingredient',
        itemId: selectedIng.id,
        itemName: selectedIng.name,
        quantity: parsedQty,
        unit: selectedIng.unit,
        costUSD: estimatedCost,
        reason,
        notes: notes.trim() || undefined,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden">
        <div className="bg-rose-950 text-white p-5 flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <AlertTriangle className="w-5 h-5 text-rose-400" />
            <h3 className="font-black text-base">Registrar Merma / Consumo</h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-rose-200 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          <div className="space-y-1">
            <label className="font-bold text-slate-800">Insumo / Bebida *</label>
            <select
              value={ingId}
              onChange={(e) => setIngId(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 font-bold bg-white"
            >
              {ingredients.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} (Stock: {i.stock} {i.unit})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="font-bold text-slate-800">Cantidad ({selectedIng?.unit || 'u'})</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-black"
              />
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-800">Costo descontado</label>
              <div className="px-3 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-sm font-black text-rose-700">
                -${estimatedCost.toFixed(2)}
              </div>
            </div>
          </div>

          <div className="space-y-1">
            <label className="font-bold text-slate-800">Motivo</label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value as WasteReason)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 font-bold bg-white"
            >
              {WASTE_REASONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="font-bold text-slate-800">Observación (opcional)</label>
            <input
              type="text"
              maxLength={250}
              placeholder="Ej. Cena del equipo de plancha"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300"
            />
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
              disabled={saving || !selectedIng}
              className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black transition disabled:opacity-50"
            >
              {saving ? 'Registrando...' : 'Descontar Merma'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
