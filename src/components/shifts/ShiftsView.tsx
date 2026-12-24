import React, { useState, useEffect } from 'react';
import {
  Clock,
  PlayCircle,
  StopCircle,
  DollarSign,
  Banknote,
  Calendar,
  CheckCircle2,
  Moon,
  User,
  FileText,
  X,
} from 'lucide-react';
import { useShift, suggestDefaultShiftName } from '../../context/ShiftContext';
import { useCurrency } from '../../context/CurrencyContext';
import { useAuth } from '../../context/AuthContext';
import { useOperations } from '../../context/OperationsContext';
import { usePantry } from '../../context/PantryContext';
import { computeFoodReport, toShiftSummary } from '../../services/foodAnalytics';

function formatElapsed(startMs: number, endMs: number = Date.now()): string {
  const diffSec = Math.max(0, Math.floor((endMs - startMs) / 1000));
  const hrs = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  if (hrs > 0) return `${hrs}h ${mins}m`;
  return `${mins} min`;
}

export const ShiftsView: React.FC = () => {
  const { activeShift, closedShifts, openShift, closeShift } = useShift();
  const { effectiveRate } = useCurrency();
  const { user } = useAuth();
  const { activeShiftSales, activeShiftExpenses } = useOperations();
  const { wastes } = usePantry();

  // Open shift form
  const [shiftName, setShiftName] = useState(suggestDefaultShiftName);
  const [openingUSD, setOpeningUSD] = useState('0');
  const [openingVES, setOpeningVES] = useState('0');
  const [openingNotes, setOpeningNotes] = useState('');
  const [isOpening, setIsOpening] = useState(false);

  // Close shift modal
  const [isCloseModalOpen, setIsCloseModalOpen] = useState(false);
  const [closingUSD, setClosingUSD] = useState('');
  const [closingVES, setClosingVES] = useState('');
  const [closingNotes, setClosingNotes] = useState('');
  const [isClosing, setIsClosing] = useState(false);

  // Live timer tick
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!activeShift) return;
    const interval = setInterval(() => setTick((t) => t + 1), 30000);
    return () => clearInterval(interval);
  }, [activeShift]);

  const handleOpenShift = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsOpening(true);
    try {
      await openShift({
        name: shiftName,
        openingCashUSD: parseFloat(openingUSD) || 0,
        openingCashVES: parseFloat(openingVES) || 0,
        notes: openingNotes,
      });
      setOpeningNotes('');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'No se pudo abrir el turno.');
    } finally {
      setIsOpening(false);
    }
  };

  const handleCloseShift = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsClosing(true);
    try {
      const shiftWastes = activeShift
        ? wastes.filter((w) => w.shiftId === activeShift.id)
        : [];
      const liveReport = computeFoodReport(activeShiftSales, activeShiftExpenses, shiftWastes);
      await closeShift({
        closingCashUSD: parseFloat(closingUSD) || 0,
        closingCashVES: parseFloat(closingVES) || 0,
        notes: closingNotes,
        summary: toShiftSummary(liveReport),
      });
      setIsCloseModalOpen(false);
      setClosingUSD('');
      setClosingVES('');
      setClosingNotes('');
      setShiftName(suggestDefaultShiftName());
    } catch (err) {
      alert(err instanceof Error ? err.message : 'No se pudo cerrar el turno.');
    } finally {
      setIsClosing(false);
    }
  };

  return (
    <div className="h-[calc(100vh-4rem)] overflow-y-auto p-4 sm:p-6 pb-24 md:pb-8">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Title */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-brand-slate-900 flex items-center space-x-2">
              <Moon className="w-6 h-6 text-brand-flame-600" />
              <span>Turnos Nocturnos / Jornadas de Caja</span>
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Opera toda la noche sin partir el cuadre a las 12:00 AM. Controla fondo inicial y cierre por jornada.
            </p>
          </div>
        </div>

        {/* Active Shift OR Open Shift Card */}
        {activeShift ? (
          <div className="bg-brand-slate-900 text-white rounded-3xl p-6 shadow-xl border border-slate-800 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="inline-flex items-center space-x-2 px-2.5 py-1 rounded-full bg-brand-emerald-500/20 border border-brand-emerald-500/40 text-emerald-300 text-[11px] font-bold">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span>TURNO EN CURSO · {formatElapsed(activeShift.openedAt)}</span>
                </div>
                <h2 className="text-2xl font-black tracking-tight">{activeShift.name}</h2>
                <p className="text-xs text-slate-400 flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="inline-flex items-center space-x-1">
                    <User className="w-3.5 h-3.5" />
                    <span>Abierto por: {activeShift.openedByName}</span>
                  </span>
                  <span className="inline-flex items-center space-x-1">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>
                      Inicio:{' '}
                      {new Date(activeShift.openedAt).toLocaleString('es-VE', {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })}
                    </span>
                  </span>
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setClosingUSD(activeShift.openingCashUSD.toFixed(2));
                  setClosingVES(activeShift.openingCashVES.toFixed(2));
                  setIsCloseModalOpen(true);
                }}
                className="px-5 py-3 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-black text-sm flex items-center justify-center space-x-2 shadow-lg shadow-rose-900/30 transition"
              >
                <StopCircle className="w-5 h-5" />
                <span>Cerrar Turno</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-800">
              <div className="p-3.5 rounded-2xl bg-brand-slate-800/80 border border-slate-700">
                <p className="text-[11px] text-slate-400 font-bold uppercase">Fondo Inicial USD</p>
                <p className="text-xl font-black text-brand-gold-400 mt-0.5">
                  ${activeShift.openingCashUSD.toFixed(2)}
                </p>
              </div>
              <div className="p-3.5 rounded-2xl bg-brand-slate-800/80 border border-slate-700">
                <p className="text-[11px] text-slate-400 font-bold uppercase">Fondo Inicial Bs</p>
                <p className="text-xl font-black text-white mt-0.5">
                  Bs {activeShift.openingCashVES.toLocaleString('es-VE', { minimumFractionDigits: 2 })}
                </p>
              </div>
              <div className="p-3.5 rounded-2xl bg-brand-slate-800/80 border border-slate-700">
                <p className="text-[11px] text-slate-400 font-bold uppercase">Tasa de Apertura</p>
                <p className="text-xl font-black text-brand-flame-400 mt-0.5">
                  Bs {(activeShift.exchangeRate || effectiveRate).toFixed(2)}/$
                </p>
              </div>
            </div>

            {activeShift.notes && (
              <div className="p-3 rounded-xl bg-brand-slate-800/60 border border-slate-700/80 text-xs text-slate-300 flex items-start space-x-2">
                <FileText className="w-4 h-4 text-brand-flame-400 shrink-0 mt-0.5" />
                <span>{activeShift.notes}</span>
              </div>
            )}
          </div>
        ) : (
          <form
            onSubmit={handleOpenShift}
            className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200 space-y-4"
          >
            <div className="flex items-center space-x-3">
              <div className="w-11 h-11 rounded-2xl bg-brand-flame-100 text-brand-flame-600 flex items-center justify-center">
                <PlayCircle className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-base font-black text-slate-900">Abrir Nuevo Turno de Trabajo</h2>
                <p className="text-xs text-slate-500">
                  Indica el sencillo con el que arrancas la gaveta (para dar vueltos en $ y Bs).
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="sm:col-span-2 space-y-1.5">
                <label className="font-bold text-slate-700">Nombre de la Jornada *</label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={shiftName}
                  onChange={(e) => setShiftName(e.target.value)}
                  placeholder="Ej. Turno Noche · Viernes"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-brand-flame-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 flex items-center space-x-1">
                  <DollarSign className="w-3.5 h-3.5 text-brand-emerald-600" />
                  <span>Fondo Inicial Efectivo ($)</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={openingUSD}
                  onChange={(e) => setOpeningUSD(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-brand-flame-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 flex items-center space-x-1">
                  <Banknote className="w-3.5 h-3.5 text-sky-600" />
                  <span>Fondo Inicial Efectivo (Bs)</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={openingVES}
                  onChange={(e) => setOpeningVES(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-brand-flame-500"
                />
              </div>

              <div className="sm:col-span-2 space-y-1.5">
                <label className="font-bold text-slate-700">Notas de apertura (Opcional)</label>
                <input
                  type="text"
                  maxLength={500}
                  placeholder="Ej. Arrancamos con 80 panes de perro y 40 de hamburguesa..."
                  value={openingNotes}
                  onChange={(e) => setOpeningNotes(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-brand-flame-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-slate-500">
                Responsable: <strong className="text-slate-800">{user?.name}</strong> · Tasa:{' '}
                <strong className="text-brand-flame-600">Bs {effectiveRate.toFixed(2)}</strong>
              </span>
              <button
                type="submit"
                disabled={isOpening}
                className="px-6 py-3 rounded-2xl bg-brand-flame-600 hover:bg-brand-flame-700 text-white font-black text-sm shadow-lg shadow-brand-flame-600/25 flex items-center space-x-2 transition disabled:opacity-60"
              >
                <PlayCircle className="w-4 h-4" />
                <span>{isOpening ? 'Abriendo...' : 'Abrir Turno Ahora'}</span>
              </button>
            </div>
          </form>
        )}

        {/* History */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="font-black text-sm text-slate-900 flex items-center space-x-2">
              <Clock className="w-4 h-4 text-brand-flame-600" />
              <span>Historial de Turnos Cerrados ({closedShifts.length})</span>
            </h3>
          </div>

          {closedShifts.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              Aún no hay turnos cerrados. Cuando cierres tu primera jornada aparecerá aquí el arqueo histórico.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {closedShifts.map((sh) => (
                <div
                  key={sh.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center space-x-2">
                      <CheckCircle2 className="w-4 h-4 text-brand-emerald-600 shrink-0" />
                      <span className="font-bold text-sm text-slate-900">{sh.name}</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                        {formatElapsed(sh.openedAt, sh.closedAt || sh.openedAt)}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 pl-6">
                      {new Date(sh.openedAt).toLocaleString('es-VE', {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })}{' '}
                      →{' '}
                      {sh.closedAt
                        ? new Date(sh.closedAt).toLocaleString('es-VE', {
                            dateStyle: 'short',
                            timeStyle: 'short',
                          })
                        : '—'}{' '}
                      · Abrió: {sh.openedByName} / Cerró: {sh.closedByName || '—'}
                    </p>
                  </div>

                  <div className="flex items-center space-x-4 pl-6 sm:pl-0 text-xs">
                    <div className="text-right">
                      <p className="text-[10px] text-slate-400 font-bold uppercase">Fondo → Cierre $</p>
                      <p className="font-black text-slate-800">
                        ${sh.openingCashUSD.toFixed(2)} → ${(sh.closingCashUSD ?? 0).toFixed(2)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] text-slate-400 font-bold uppercase">Cierre Bs</p>
                      <p className="font-black text-slate-800">
                        Bs {(sh.closingCashVES ?? 0).toLocaleString('es-VE', { minimumFractionDigits: 2 })}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Close Shift Modal */}
      {isCloseModalOpen && activeShift && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden">
            <div className="bg-brand-slate-900 text-white p-5 flex items-center justify-between">
              <div>
                <h3 className="font-black text-base">Cerrar Turno</h3>
                <p className="text-xs text-slate-400">{activeShift.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setIsCloseModalOpen(false)}
                className="p-1 text-slate-400 hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCloseShift} className="p-5 space-y-4 text-xs">
              <p className="text-slate-600">
                Cuenta el efectivo físico que quedó en gaveta al terminar la jornada (incluyendo el fondo inicial):
              </p>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-slate-800">Efectivo contado ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={closingUSD}
                    onChange={(e) => setClosingUSD(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-black focus:outline-none focus:ring-2 focus:ring-brand-flame-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-800">Efectivo contado (Bs)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={closingVES}
                    onChange={(e) => setClosingVES(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-black focus:outline-none focus:ring-2 focus:ring-brand-flame-500"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-800">Observaciones de cierre</label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={closingNotes}
                  onChange={(e) => setClosingNotes(e.target.value)}
                  placeholder="Ej. Sobraron 12 panes, pago a motorizado cuadrado..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-brand-flame-500"
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCloseModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 font-bold text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isClosing}
                  className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black transition disabled:opacity-60"
                >
                  {isClosing ? 'Cerrando...' : 'Confirmar Cierre'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
