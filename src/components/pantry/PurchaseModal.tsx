import React, { useState } from 'react';
import { X, Truck, Plus, Trash2 } from 'lucide-react';
import { Ingredient, PurchaseItem, Supplier } from '../../types';

interface PurchaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  ingredients: Ingredient[];
  suppliers: Supplier[];
  onSave: (input: {
    supplierId?: string;
    supplierName: string;
    invoiceRef?: string;
    items: PurchaseItem[];
    paidUSD: number;
    paymentMethod?: string;
    notes?: string;
  }) => Promise<void>;
}

export const PurchaseModal: React.FC<PurchaseModalProps> = ({
  isOpen,
  onClose,
  ingredients,
  suppliers,
  onSave,
}) => {
  const [supplierId, setSupplierId] = useState(suppliers[0]?.id || '');
  const [customSupplier, setCustomSupplier] = useState('');
  const [invoiceRef, setInvoiceRef] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('usd_cash');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<PurchaseItem[]>([]);

  // Row builder
  const [selIngId, setSelIngId] = useState(ingredients[0]?.id || '');
  const [qty, setQty] = useState('1');
  const [isPack, setIsPack] = useState(false);
  const [packSize, setPackSize] = useState('20');
  const [unitCost, setUnitCost] = useState('');

  const [paidMode, setPaidMode] = useState<'pagada' | 'parcial' | 'credito'>('pagada');
  const [partialPaid, setPartialPaid] = useState('');
  const [saving, setSaving] = useState(false);

  if (!isOpen) return null;

  const totalUSD =
    Math.round(items.reduce((acc, it) => acc + it.quantity * it.unitCostUSD, 0) * 100) / 100;

  const handleSelectIng = (id: string) => {
    setSelIngId(id);
    const ing = ingredients.find((i) => i.id === id);
    if (ing) {
      if (ing.packSize && ing.packSize > 0) {
        setIsPack(true);
        setPackSize(ing.packSize.toString());
        setUnitCost((ing.packCostUSD ?? ing.costUSD * ing.packSize).toFixed(2));
      } else {
        setIsPack(false);
        setUnitCost(ing.costUSD.toFixed(2));
      }
    }
  };

  const handleAddRow = () => {
    const ing = ingredients.find((i) => i.id === selIngId);
    const q = parseFloat(qty);
    const c = parseFloat(unitCost);
    if (!ing || !(q > 0) || isNaN(c) || c < 0) return;

    setItems((prev) => [
      ...prev,
      {
        ingredientId: ing.id,
        ingredientName: ing.name,
        quantity: q,
        unitCostUSD: c,
        isPack,
        packSize: isPack ? Math.max(0.01, parseFloat(packSize) || 1) : undefined,
      },
    ]);
    setQty('1');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) return;

    const chosenSup = suppliers.find((s) => s.id === supplierId);
    const supplierName = chosenSup?.name || customSupplier.trim() || 'Mercado / Compra Directa';
    const paidUSD =
      paidMode === 'pagada'
        ? totalUSD
        : paidMode === 'credito'
        ? 0
        : Math.min(totalUSD, Math.max(0, parseFloat(partialPaid) || 0));

    setSaving(true);
    try {
      await onSave({
        supplierId: chosenSup?.id,
        supplierName,
        invoiceRef: invoiceRef.trim() || undefined,
        items,
        paidUSD,
        paymentMethod,
        notes: notes.trim() || undefined,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-2xl w-full max-h-[92vh] flex flex-col overflow-hidden">
        <div className="bg-brand-slate-900 text-white p-5 flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-brand-emerald-500/20 text-brand-emerald-400 flex items-center justify-center">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-base">Registrar Compra de Despensa</h3>
              <p className="text-[11px] text-slate-400">
                Actualiza stock y último costo automáticamente (recalcula márgenes del Menú)
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="font-bold text-slate-800">Proveedor</label>
              <select
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold bg-white"
              >
                <option value="">-- Compra directa / Mercado --</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            {!supplierId && (
              <div className="space-y-1">
                <label className="font-bold text-slate-800">Nombre proveedor / mercado</label>
                <input
                  type="text"
                  placeholder="Ej. Panadería Central"
                  value={customSupplier}
                  onChange={(e) => setCustomSupplier(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
                />
              </div>
            )}
            <div className="space-y-1">
              <label className="font-bold text-slate-800">Factura / Nota (opcional)</label>
              <input
                type="text"
                placeholder="Ej. FAC-0024"
                value={invoiceRef}
                onChange={(e) => setInvoiceRef(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
              />
            </div>
          </div>

          {/* Add line */}
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
            <p className="font-black text-slate-800">Agregar insumo o bebida a la compra</p>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <select
                value={selIngId}
                onChange={(e) => handleSelectIng(e.target.value)}
                className="sm:col-span-5 px-3 py-2 rounded-xl border border-slate-300 font-bold bg-white"
              >
                {ingredients.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name} ({i.unit})
                  </option>
                ))}
              </select>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                placeholder="Cant."
                className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-300 font-bold bg-white"
              />
              <input
                type="number"
                step="0.01"
                min="0"
                value={unitCost}
                onChange={(e) => setUnitCost(e.target.value)}
                placeholder={isPack ? 'Costo paq $' : 'Costo $'}
                className="sm:col-span-3 px-3 py-2 rounded-xl border border-slate-300 font-bold bg-white"
              />
              <button
                type="button"
                onClick={handleAddRow}
                className="sm:col-span-2 py-2 px-3 rounded-xl bg-brand-slate-900 hover:bg-brand-slate-800 text-white font-bold flex items-center justify-center space-x-1"
              >
                <Plus className="w-4 h-4" />
                <span>Sumar</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center space-x-1.5 cursor-pointer font-bold text-slate-700">
                <input
                  type="checkbox"
                  checked={isPack}
                  onChange={(e) => setIsPack(e.target.checked)}
                />
                <span>Es por paquete/bulto</span>
              </label>
              {isPack && (
                <div className="flex items-center space-x-1.5">
                  <span className="text-slate-500 font-semibold">Unidades por paquete:</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={packSize}
                    onChange={(e) => setPackSize(e.target.value)}
                    className="w-20 px-2 py-1 rounded-lg border border-slate-300 font-bold bg-white"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Items list */}
          {items.length > 0 && (
            <div className="border border-slate-200 rounded-2xl divide-y divide-slate-100 overflow-hidden">
              {items.map((it, idx) => (
                <div key={idx} className="p-3 flex items-center justify-between bg-white">
                  <div>
                    <p className="font-bold text-slate-900">{it.ingredientName}</p>
                    <p className="text-[11px] text-slate-500">
                      {it.quantity} {it.isPack ? `paq. (×${it.packSize} u)` : 'u'} × $
                      {it.unitCostUSD.toFixed(2)}
                    </p>
                  </div>
                  <div className="flex items-center space-x-3">
                    <span className="font-black text-slate-900">
                      ${(it.quantity * it.unitCostUSD).toFixed(2)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
              <div className="p-3 bg-slate-50 flex items-center justify-between font-black text-sm">
                <span>TOTAL COMPRA</span>
                <span className="text-brand-flame-600">${totalUSD.toFixed(2)}</span>
              </div>
            </div>
          )}

          {/* Pago */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="font-bold text-slate-800">Estado de Pago</label>
              <select
                value={paidMode}
                onChange={(e) => setPaidMode(e.target.value as 'pagada' | 'parcial' | 'credito')}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold bg-white"
              >
                <option value="pagada">Pagada de contado</option>
                <option value="parcial">Abono parcial</option>
                <option value="credito">A crédito (por pagar)</option>
              </select>
            </div>
            {paidMode === 'parcial' && (
              <div className="space-y-1">
                <label className="font-bold text-slate-800">Abonado hoy ($)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max={totalUSD}
                  value={partialPaid}
                  onChange={(e) => setPartialPaid(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                />
              </div>
            )}
            <div className="space-y-1">
              <label className="font-bold text-slate-800">Método usado</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold bg-white"
              >
                <option value="usd_cash">Efectivo $</option>
                <option value="ves_cash">Efectivo Bs</option>
                <option value="pago_movil">Pago Móvil</option>
                <option value="zelle">Zelle</option>
                <option value="binance_usdt">Binance / USDT</option>
              </select>
            </div>
          </div>

          <input
            type="text"
            placeholder="Notas adicionales (opcional)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300"
          />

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
              disabled={saving || items.length === 0}
              className="px-5 py-2.5 rounded-xl bg-brand-emerald-600 hover:bg-brand-emerald-700 text-white font-black transition disabled:opacity-50"
            >
              {saving ? 'Guardando...' : `Registrar Compra ($${totalUSD.toFixed(2)})`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
