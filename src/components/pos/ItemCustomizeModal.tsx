import React, { useState, useMemo } from 'react';
import { X, Plus, Minus, Check, Flame } from 'lucide-react';
import { Extra, MenuItem, OrderItemSnapshot, OrderModality, SelectedExtraSnapshot } from '../../types';
import { useMenu } from '../../context/MenuContext';
import { useCurrency } from '../../context/CurrencyContext';
import { useAuth } from '../../context/AuthContext';

interface ItemCustomizeModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: MenuItem | null;
  modality: OrderModality;
  editingLine?: OrderItemSnapshot | null;
  onConfirm: (line: OrderItemSnapshot) => void;
}

export const ItemCustomizeModal: React.FC<ItemCustomizeModalProps> = ({
  isOpen,
  onClose,
  item,
  modality,
  editingLine,
  onConfirm,
}) => {
  const { extras, getItemPriceUSD, getExtraPriceUSD, getItemCostUSD } = useMenu();
  const { toVES } = useCurrency();
  const { settings } = useAuth();

  const [quantity, setQuantity] = useState<number>(editingLine?.quantity || 1);
  const [selectedExtraIds, setSelectedExtraIds] = useState<string[]>(
    editingLine ? editingLine.extras.map((e) => e.extraId) : []
  );
  const [removals, setRemovals] = useState<string[]>(editingLine?.removals || []);
  const [notes, setNotes] = useState<string>(editingLine?.notes || '');

  const availableExtras = useMemo(() => {
    if (!item) return [];
    const allowedIds = item.extraIds || [];
    return extras.filter(
      (ex) =>
        ex.available &&
        (allowedIds.includes(ex.id) ||
          (allowedIds.length === 0 &&
            (ex.categoryIds || []).includes(item.categoryId)))
    );
  }, [item, extras]);

  const removalOptions = useMemo(() => {
    if (!item) return settings.quickRemovalsDefault;
    return item.quickRemovals && item.quickRemovals.length > 0
      ? item.quickRemovals
      : settings.quickRemovalsDefault;
  }, [item, settings.quickRemovalsDefault]);

  if (!isOpen || !item) return null;

  const basePriceUSD = getItemPriceUSD(item);
  const baseCostUSD = getItemCostUSD(item, modality);

  const selectedExtrasList: SelectedExtraSnapshot[] = availableExtras
    .filter((ex) => selectedExtraIds.includes(ex.id))
    .map((ex: Extra) => ({
      extraId: ex.id,
      name: ex.name,
      priceUSD: getExtraPriceUSD(ex),
      costUSD: ex.costUSD || 0,
    }));

  const extrasUnitUSD = selectedExtrasList.reduce((s, e) => s + e.priceUSD, 0);
  const unitFinalUSD = Math.round((basePriceUSD + extrasUnitUSD) * 100) / 100;
  const lineTotalUSD = Math.round(unitFinalUSD * quantity * 100) / 100;

  const toggleExtra = (id: string) => {
    setSelectedExtraIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleRemoval = (r: string) => {
    setRemovals((prev) => (prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r]));
  };

  const handleConfirm = () => {
    onConfirm({
      lineId: editingLine?.lineId || 'line_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 5),
      menuItemId: item.id,
      name: item.name,
      quantity,
      unitPriceUSD: basePriceUSD,
      unitCostUSD: baseCostUSD,
      extras: selectedExtrasList,
      removals,
      notes: notes.trim() || undefined,
      lineTotalUSD,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 max-w-lg w-full max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-brand-slate-900 text-white p-4 sm:p-5 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            {item.imageWebp ? (
              <img
                src={item.imageWebp}
                alt={item.name}
                className="w-11 h-11 rounded-xl object-cover border border-slate-700"
              />
            ) : (
              <div className="w-11 h-11 rounded-xl bg-brand-flame-500/20 text-2xl flex items-center justify-center">
                {item.emoji || '🍔'}
              </div>
            )}
            <div>
              <h3 className="font-black text-base leading-tight">{item.name}</h3>
              <p className="text-xs text-brand-gold-400 font-bold">
                Base: ${basePriceUSD.toFixed(2)} · Bs {toVES(basePriceUSD).toLocaleString('es-VE', { minimumFractionDigits: 2 })}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-5 text-xs">
          {/* Cantidad */}
          <div className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-2xl p-3">
            <span className="font-black text-slate-800 text-sm">Cantidad</span>
            <div className="flex items-center space-x-3">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="w-10 h-10 rounded-xl bg-white border border-slate-300 flex items-center justify-center text-slate-700 hover:bg-slate-100"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="text-xl font-black w-8 text-center">{quantity}</span>
              <button
                type="button"
                onClick={() => setQuantity((q) => q + 1)}
                className="w-10 h-10 rounded-xl bg-brand-slate-900 text-white flex items-center justify-center"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Extras pagados */}
          {availableExtras.length > 0 && (
            <div className="space-y-2">
              <p className="font-black text-slate-800 uppercase tracking-wider text-[11px]">
                Agregar Extras / Toppings (por unidad)
              </p>
              <div className="grid grid-cols-2 gap-2">
                {availableExtras.map((ex) => {
                  const active = selectedExtraIds.includes(ex.id);
                  const exPrice = getExtraPriceUSD(ex);
                  return (
                    <button
                      key={ex.id}
                      type="button"
                      onClick={() => toggleExtra(ex.id)}
                      className={`p-3 rounded-2xl border text-left flex items-center justify-between transition ${
                        active
                          ? 'bg-emerald-50 border-emerald-500 text-emerald-900 ring-1 ring-emerald-400'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0 pr-1">
                        <p className="font-bold truncate">{ex.name}</p>
                        <p className="text-[11px] font-black text-emerald-700">
                          +${exPrice.toFixed(2)}
                        </p>
                      </div>
                      <div
                        className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                          active ? 'bg-emerald-600 text-white' : 'border border-slate-300'
                        }`}
                      >
                        {active && <Check className="w-3.5 h-3.5" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Exclusiones rápidas */}
          {removalOptions.length > 0 && (
            <div className="space-y-2">
              <p className="font-black text-slate-800 uppercase tracking-wider text-[11px]">
                Quitar / Instrucciones de Plancha
              </p>
              <div className="flex flex-wrap gap-2">
                {removalOptions.map((rem) => {
                  const active = removals.includes(rem);
                  return (
                    <button
                      key={rem}
                      type="button"
                      onClick={() => toggleRemoval(rem)}
                      className={`px-3 py-2 rounded-xl border font-bold text-xs transition ${
                        active
                          ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-rose-300'
                      }`}
                    >
                      {rem}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Nota libre */}
          <div className="space-y-1.5">
            <label className="font-black text-slate-800 uppercase tracking-wider text-[11px]">
              Nota especial para cocina (opcional)
            </label>
            <input
              type="text"
              maxLength={120}
              placeholder="Ej. Picar por la mitad, carne bien cocida, extra salsa de ajo..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-brand-flame-500"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase text-slate-500">Total ítem</p>
            <p className="text-xl font-black text-brand-slate-900">
              ${lineTotalUSD.toFixed(2)}{' '}
              <span className="text-xs font-bold text-slate-500">
                (Bs {toVES(lineTotalUSD).toLocaleString('es-VE', { minimumFractionDigits: 2 })})
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={handleConfirm}
            className="px-6 py-3.5 rounded-2xl bg-brand-flame-600 hover:bg-brand-flame-700 text-white font-black text-sm shadow-lg shadow-brand-flame-600/25 flex items-center space-x-2"
          >
            <Flame className="w-4 h-4" />
            <span>{editingLine ? 'Actualizar' : 'Agregar'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
