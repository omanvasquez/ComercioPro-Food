import React, { useState } from 'react';
import { X, MinusCircle } from 'lucide-react';
import { ExpenseCategory } from '../../types';
import { useOperations } from '../../context/OperationsContext';
import { useCurrency } from '../../context/CurrencyContext';

interface ExpenseQuickModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const FOOD_EXPENSE_CATEGORIES: { value: ExpenseCategory; label: string }[] = [
  { value: 'gas_bombona', label: '🔥 Gas / Bombona' },
  { value: 'hielo', label: '🧊 Hielo' },
  { value: 'mercado_dia', label: '🥬 Mercado / Verduras del día' },
  { value: 'empaques', label: '📦 Empaques / Bolsas / Servilletas' },
  { value: 'motorizados', label: '🛵 Pago a Motorizados' },
  { value: 'personal', label: '👥 Personal / Ayudantes' },
  { value: 'gasolina_planta', label: '⛽ Gasolina / Planta eléctrica' },
  { value: 'proveedor', label: '🚚 Proveedor' },
  { value: 'servicios', label: '⚡ Servicios (Luz, Agua, Internet)' },
  { value: 'mantenimiento', label: '🔧 Mantenimiento' },
  { value: 'otro', label: '📝 Otro gasto' },
];

export const ExpenseQuickModal: React.FC<ExpenseQuickModalProps> = ({ isOpen, onClose }) => {
  const { recordExpense } = useOperations();
  const { toUSD } = useCurrency();

  const [category, setCategory] = useState<ExpenseCategory>('mercado_dia');
  const [description, setDescription] = useState('');
  const [currency, setCurrency] = useState<'USD' | 'VES'>('USD');
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('usd_cash');
  const [saving, setSaving] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = parseFloat(amount);
    if (!description.trim() || !(raw > 0)) return;
    const amountUSD = currency === 'USD' ? raw : toUSD(raw);

    setSaving(true);
    try {
      await recordExpense({
        category,
        description: description.trim(),
        amountUSD,
        currency,
        paymentMethod,
      });
      setDescription('');
      setAmount('');
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden">
        <div className="bg-brand-slate-900 text-white p-4 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <MinusCircle className="w-5 h-5 text-rose-400" />
            <h3 className="font-black text-base">Salida / Gasto de Caja del Turno</h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 text-xs">
          <div className="space-y-1">
            <label className="font-bold text-slate-800">Categoría</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 font-bold bg-white"
            >
              {FOOD_EXPENSE_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="font-bold text-slate-800">Descripción *</label>
            <input
              type="text"
              required
              maxLength={200}
              placeholder="Ej. 2 bolsas de hielo, 1 bombona 10kg, cebolla..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 font-semibold"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="font-bold text-slate-800">Moneda</label>
              <select
                value={currency}
                onChange={(e) => {
                  const cur = e.target.value as 'USD' | 'VES';
                  setCurrency(cur);
                  setPaymentMethod(cur === 'USD' ? 'usd_cash' : 'pago_movil');
                }}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 font-bold bg-white"
              >
                <option value="USD">Dólares ($)</option>
                <option value="VES">Bolívares (Bs)</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-800">Monto ({currency}) *</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-black"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="font-bold text-slate-800">Salió de</label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 font-bold bg-white"
            >
              <option value="usd_cash">Gaveta Efectivo $</option>
              <option value="ves_cash">Gaveta Efectivo Bs</option>
              <option value="pago_movil">Pago Móvil</option>
              <option value="zelle">Zelle</option>
              <option value="binance_usdt">Binance / USDT</option>
            </select>
          </div>

          <div className="flex justify-end space-x-2 pt-2">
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
              className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black"
            >
              {saving ? 'Guardando...' : 'Registrar Salida'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
