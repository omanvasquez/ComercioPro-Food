import React, { useState, useMemo } from 'react';
import {
  BarChart3,
  FileDown,
  FileSpreadsheet,
  MessageCircle,
  Bike,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Printer,
  Ban,
  Flame,
  TrendingUp,
  ShoppingBag,
  Utensils,
} from 'lucide-react';
import { PaymentMethod } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { useShift } from '../../context/ShiftContext';
import { useOperations } from '../../context/OperationsContext';
import { usePantry } from '../../context/PantryContext';
import { computeFoodReport } from '../../services/foodAnalytics';
import {
  buildReportWhatsAppText,
  exportFoodReportCsv,
  exportFoodReportPdf,
} from '../../services/foodReportsExport';
import { printCustomerTicket } from '../../services/foodPrinter';
import { openWhatsApp } from '../../services/whatsappFood';

type ReportTab = 'shift' | 'weekly' | 'monthly';

export const ReportsView: React.FC = () => {
  const { tenant, isOwner, isCashier } = useAuth();
  const { shifts, activeShift } = useShift();
  const { sales, expenses, drivers, voidSale } = useOperations();
  const { wastes, ingredients } = usePantry();

  const [tab, setTab] = useState<ReportTab>('shift');
  const [selectedShiftId, setSelectedShiftId] = useState<string>(
    activeShift?.id || shifts[0]?.id || ''
  );
  const [expandedChannel, setExpandedChannel] = useState<PaymentMethod | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);

  const hideProfit = isCashier && !isOwner;

  // Asegurar turno seleccionado válido (cajero siempre ve solo turno activo)
  const effectiveShiftId = hideProfit
    ? activeShift?.id || ''
    : selectedShiftId || activeShift?.id || shifts[0]?.id || '';

  const selectedShift = useMemo(
    () => shifts.find((s) => s.id === effectiveShiftId) || null,
    [shifts, effectiveShiftId]
  );

  // Filtrado de datos según pestaña
  const scoped = useMemo(() => {
    const now = Date.now();
    if (tab === 'shift' || hideProfit) {
      if (!effectiveShiftId) {
        return { sales: [], expenses: [], wastes: [], title: 'Cierre de Turno', subtitle: 'Sin turno seleccionado' };
      }
      const sSales = sales.filter((s) => s.shiftId === effectiveShiftId);
      const sExp = expenses.filter((e) => e.shiftId === effectiveShiftId);
      const sWst = wastes.filter((w) => w.shiftId === effectiveShiftId);
      const startStr = selectedShift
        ? new Date(selectedShift.openedAt).toLocaleString('es-VE', {
            dateStyle: 'short',
            timeStyle: 'short',
          })
        : '';
      return {
        sales: sSales,
        expenses: sExp,
        wastes: sWst,
        title: selectedShift ? `Cierre · ${selectedShift.name}` : 'Cierre de Turno',
        subtitle: selectedShift
          ? `Inicio: ${startStr} · Estado: ${selectedShift.status.toUpperCase()}`
          : '',
      };
    }

    if (tab === 'weekly') {
      const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;
      return {
        sales: sales.filter((s) => s.timestamp >= sevenDaysAgo),
        expenses: expenses.filter((e) => e.timestamp >= sevenDaysAgo),
        wastes: wastes.filter((w) => w.timestamp >= sevenDaysAgo),
        title: 'Reporte Semanal (Últimos 7 Días)',
        subtitle: `Corte al ${new Date().toLocaleDateString('es-VE')}`,
      };
    }

    // Monthly (mes calendario actual)
    const d = new Date();
    const startOfMonth = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
    const monthName = d.toLocaleDateString('es-VE', { month: 'long', year: 'numeric' });
    return {
      sales: sales.filter((s) => s.timestamp >= startOfMonth),
      expenses: expenses.filter((e) => e.timestamp >= startOfMonth),
      wastes: wastes.filter((w) => w.timestamp >= startOfMonth),
      title: `Reporte Mensual · ${monthName.charAt(0).toUpperCase() + monthName.slice(1)}`,
      subtitle: `Acumulado del mes en curso`,
    };
  }, [tab, hideProfit, effectiveShiftId, selectedShift, sales, expenses, wastes]);

  const report = useMemo(
    () => computeFoodReport(scoped.sales, scoped.expenses, scoped.wastes, ingredients),
    [scoped, ingredients]
  );

  const exportMeta = {
    storeName: tenant?.name || 'ComercioPro Food',
    periodTitle: scoped.title,
    subtitle: scoped.subtitle,
    hideProfit,
    includeInventoryAlerts: tab === 'weekly' || tab === 'monthly',
  };

  const handleExportPdf = async () => {
    setExportingPdf(true);
    try {
      await exportFoodReportPdf(report, scoped.expenses, scoped.wastes, exportMeta);
    } finally {
      setExportingPdf(false);
    }
  };

  const handleShareWhatsApp = () => {
    const text = buildReportWhatsAppText(report, exportMeta);
    openWhatsApp(tenant?.phone || '', text);
  };

  const maxBar = Math.max(1, ...report.dailyBars.map((b) => b.totalUSD));

  return (
    <div className="h-[calc(100vh-4rem)] overflow-y-auto p-4 sm:p-6 pb-24 md:pb-8">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Header + Export buttons */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-brand-slate-900 flex items-center space-x-2">
              <BarChart3 className="w-6 h-6 text-brand-flame-600" />
              <span>Reportes, Cierre de Turno y Motorizados</span>
            </h1>
            <p className="text-xs text-slate-500">
              {scoped.title} · {scoped.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleShareWhatsApp}
              className="px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center space-x-1.5 shadow-sm"
            >
              <MessageCircle className="w-4 h-4" />
              <span>WhatsApp</span>
            </button>
            <button
              type="button"
              disabled={exportingPdf}
              onClick={handleExportPdf}
              className="px-3.5 py-2.5 rounded-xl bg-brand-slate-900 hover:bg-brand-slate-800 text-white font-black text-xs flex items-center space-x-1.5"
            >
              <FileDown className="w-4 h-4 text-brand-flame-400" />
              <span>{exportingPdf ? 'Generando...' : 'PDF (IA)'}</span>
            </button>
            <button
              type="button"
              onClick={() => exportFoodReportCsv(report, exportMeta)}
              className="px-3.5 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 font-bold text-xs flex items-center space-x-1.5"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              <span>CSV / Excel</span>
            </button>
          </div>
        </div>

        {/* Period Tabs + Shift Selector */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={() => setTab('shift')}
              className={`px-4 py-2 rounded-xl text-xs font-black transition ${
                tab === 'shift'
                  ? 'bg-brand-flame-600 text-white'
                  : 'bg-white border border-slate-200 text-slate-600'
              }`}
            >
              {hideProfit ? 'Turno Actual' : 'Por Turno'}
            </button>
            {!hideProfit && (
              <>
                <button
                  type="button"
                  onClick={() => setTab('weekly')}
                  className={`px-4 py-2 rounded-xl text-xs font-black transition ${
                    tab === 'weekly'
                      ? 'bg-brand-flame-600 text-white'
                      : 'bg-white border border-slate-200 text-slate-600'
                  }`}
                >
                  Semanal (7d)
                </button>
                <button
                  type="button"
                  onClick={() => setTab('monthly')}
                  className={`px-4 py-2 rounded-xl text-xs font-black transition ${
                    tab === 'monthly'
                      ? 'bg-brand-flame-600 text-white'
                      : 'bg-white border border-slate-200 text-slate-600'
                  }`}
                >
                  Mensual
                </button>
              </>
            )}
          </div>

          {tab === 'shift' && !hideProfit && shifts.length > 0 && (
            <select
              value={effectiveShiftId}
              onChange={(e) => setSelectedShiftId(e.target.value)}
              className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800"
            >
              {shifts.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.status === 'abierto' ? '🟢 ' : '⚪ '}
                  {s.name} ({new Date(s.openedAt).toLocaleDateString('es-VE')})
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Unverified Pago Movil Warning */}
        {report.unverifiedPaymentsCount > 0 && (
          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-bold flex items-center space-x-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              Atención: hay {report.unverifiedPaymentsCount} ticket(s) con Pago Móvil marcado como "Por verificar ⏳". Confírmalos en tu banco antes de cuadrar.
            </span>
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-brand-slate-900 text-white p-4 rounded-2xl shadow-sm">
            <p className="text-[10px] font-bold uppercase text-slate-400">Ventas Comida (Neto)</p>
            <p className="text-2xl font-black text-brand-gold-400 mt-1">
              ${report.foodSalesUSD.toFixed(2)}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {report.ticketsCount} ticket(s) · Prom. ${report.averageTicketUSD.toFixed(2)}
            </p>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-slate-200">
            <p className="text-[10px] font-bold uppercase text-slate-400">Total Recaudado</p>
            <p className="text-2xl font-black text-slate-900 mt-1">
              ${report.grandTotalUSD.toFixed(2)}
            </p>
            <p className="text-[11px] font-bold text-brand-flame-600 mt-0.5">
              Bs {report.grandTotalVES.toLocaleString('es-VE', { minimumFractionDigits: 2 })}
            </p>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-slate-200">
            <p className="text-[10px] font-bold uppercase text-slate-400">
              Delivery (Motorizados)
            </p>
            <p className="text-2xl font-black text-amber-600 mt-1">
              ${report.deliveryUSD.toFixed(2)}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {report.byModality.delivery.count} carrera(s) separadas de comida
            </p>
          </div>

          {!hideProfit ? (
            <div className="bg-emerald-50 p-4 rounded-2xl border border-emerald-200">
              <p className="text-[10px] font-bold uppercase text-emerald-700 flex items-center space-x-1">
                <TrendingUp className="w-3.5 h-3.5" />
                <span>Ganancia Neta Real</span>
              </p>
              <p
                className={`text-2xl font-black mt-1 ${
                  report.netProfitUSD >= 0 ? 'text-emerald-800' : 'text-rose-700'
                }`}
              >
                ${report.netProfitUSD.toFixed(2)}
              </p>
              <p className="text-[11px] font-bold text-emerald-700 mt-0.5">
                Margen: {report.marginPercent.toFixed(1)}% · Gastos: -${(report.expensesUSD + report.wastesUSD).toFixed(2)}
              </p>
            </div>
          ) : (
            <div className="bg-white p-4 rounded-2xl border border-slate-200">
              <p className="text-[10px] font-bold uppercase text-slate-400">Gastos y Mermas</p>
              <p className="text-2xl font-black text-rose-600 mt-1">
                -${(report.expensesUSD + report.wastesUSD).toFixed(2)}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {scoped.expenses.length} gasto(s) · {scoped.wastes.length} merma(s)
              </p>
            </div>
          )}
        </div>

        {/* 7-Day Bar Chart in Weekly tab */}
        {tab === 'weekly' && (
          <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
            <h3 className="font-black text-sm text-slate-900">
              Tendencia de Ventas (Últimos 7 Días)
            </h3>
            <div className="grid grid-cols-7 gap-2 items-end h-36 pt-4">
              {report.dailyBars.map((b) => {
                const pct = Math.max(6, Math.round((b.totalUSD / maxBar) * 100));
                return (
                  <div key={b.dateKey} className="flex flex-col items-center h-full justify-end">
                    <span className="text-[10px] font-black text-slate-700 mb-1">
                      ${b.totalUSD.toFixed(0)}
                    </span>
                    <div
                      style={{ height: `${pct}%` }}
                      className="w-full max-w-[44px] rounded-t-xl bg-gradient-to-t from-brand-flame-600 to-brand-gold-400 transition-all"
                      title={`${b.label}: $${b.totalUSD.toFixed(2)} (${b.tickets} tickets)`}
                    />
                    <span className="text-[10px] font-bold text-slate-500 mt-1.5 capitalize">
                      {b.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Two columns: Arqueo por Canal + Liquidación Motorizados */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Arqueo por canal con desplegable de tickets */}
          <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
            <h3 className="font-black text-sm text-slate-900">
              Arqueo de Gaveta y Bancos (Toca un canal para ver tickets)
            </h3>
            <div className="divide-y divide-slate-100">
              {report.channels.map((ch) => {
                const isExp = expandedChannel === ch.method;
                const matchingTickets = scoped.sales.filter(
                  (s) =>
                    s.status === 'completada' &&
                    s.payments.some((p) => p.method === ch.method && p.amountUSD > 0)
                );

                return (
                  <div key={ch.method} className="py-2">
                    <button
                      type="button"
                      onClick={() => setExpandedChannel(isExp ? null : ch.method)}
                      className="w-full flex items-center justify-between py-1.5 text-left hover:bg-slate-50 rounded-xl px-2 transition"
                    >
                      <div className="flex items-center space-x-2">
                        <span className="font-bold text-xs text-slate-800">{ch.label}</span>
                        {ch.ticketsCount > 0 && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                            {ch.ticketsCount}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center space-x-2">
                        <div className="text-right">
                          <span className="font-black text-sm text-slate-900 block">
                            ${ch.amountUSD.toFixed(2)}
                          </span>
                          <span className="text-[10px] font-semibold text-slate-400">
                            Bs {ch.amountVES.toLocaleString('es-VE', { minimumFractionDigits: 2 })}
                          </span>
                        </div>
                        {isExp ? (
                          <ChevronUp className="w-4 h-4 text-slate-400" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-slate-400" />
                        )}
                      </div>
                    </button>

                    {isExp && (
                      <div className="mt-1.5 ml-2 pl-3 border-l-2 border-brand-flame-300 space-y-1.5 text-[11px]">
                        {matchingTickets.length === 0 ? (
                          <p className="text-slate-400 py-1">Sin movimientos en este canal.</p>
                        ) : (
                          matchingTickets.map((t) => {
                            const split = t.payments.find((p) => p.method === ch.method);
                            return (
                              <div
                                key={t.id}
                                className="p-2 rounded-xl bg-slate-50 flex items-center justify-between gap-2"
                              >
                                <div>
                                  <span className="font-black text-slate-800">
                                    Ticket #{t.ticketNumber}
                                  </span>
                                  {split?.reference && (
                                    <span className="ml-1.5 font-mono text-brand-flame-700">
                                      Ref: {split.reference}
                                    </span>
                                  )}
                                  {split?.verified === false && (
                                    <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold text-[10px]">
                                      Por verificar
                                    </span>
                                  )}
                                  <p className="text-slate-500">
                                    {t.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                                  </p>
                                </div>
                                <span className="font-black text-slate-900 shrink-0">
                                  ${(split?.amountUSD || 0).toFixed(2)}
                                </span>
                              </div>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right column: Motorizados + Modalidades */}
          <div className="lg:col-span-5 space-y-5">
            {/* Liquidación Motorizados */}
            <div className="bg-white rounded-3xl border border-amber-200 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-black text-sm text-slate-900 flex items-center space-x-2">
                  <Bike className="w-4 h-4 text-brand-flame-600" />
                  <span>Liquidación de Motorizados</span>
                </h3>
                <span className="text-xs font-black text-amber-700">
                  Total: ${report.deliveryUSD.toFixed(2)}
                </span>
              </div>

              {report.driverPayouts.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">
                  No se registraron carreras de delivery en este período.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {report.driverPayouts.map((row) => {
                    const drv = drivers.find((d) => d.id === row.driverId);
                    return (
                      <div key={row.driverId} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                        <div>
                          <p className="font-black text-slate-900">{row.driverName}</p>
                          <p className="text-[11px] text-slate-500">{row.deliveries} carrera(s)</p>
                        </div>
                        <div className="flex items-center space-x-2">
                          <div className="text-right">
                            <p className="font-black text-amber-700">${row.totalUSD.toFixed(2)}</p>
                            <p className="text-[10px] text-slate-400">
                              Bs {row.totalVES.toFixed(2)}
                            </p>
                          </div>
                          {drv?.phone && (
                            <button
                              type="button"
                              onClick={() =>
                                openWhatsApp(
                                  drv.whatsapp || drv.phone || '',
                                  `🛵 *Liquidación Delivery — ${tenant?.name || 'ComercioPro Food'}*\nHola ${row.driverName}, resumen de tus carreras (${scoped.title}):\n• Total carreras: ${row.deliveries}\n• Total a pagar: *$${row.totalUSD.toFixed(2)}* (Ref. Bs ${row.totalVES.toFixed(2)})`
                                )
                              }
                              className="p-2 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                              title="Enviar liquidación por WhatsApp"
                            >
                              <MessageCircle className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Modalidades */}
            <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
              <h3 className="font-black text-sm text-slate-900">Ventas por Modalidad</h3>
              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                  <ShoppingBag className="w-4 h-4 text-brand-flame-600 mx-auto mb-1" />
                  <p className="font-bold text-slate-600">Llevar</p>
                  <p className="text-base font-black text-slate-900">
                    {report.byModality.para_llevar.count}
                  </p>
                  <p className="text-[10px] font-bold text-slate-500">
                    ${report.byModality.para_llevar.totalUSD.toFixed(2)}
                  </p>
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                  <Utensils className="w-4 h-4 text-sky-600 mx-auto mb-1" />
                  <p className="font-bold text-slate-600">Aquí</p>
                  <p className="text-base font-black text-slate-900">
                    {report.byModality.comer_aqui.count}
                  </p>
                  <p className="text-[10px] font-bold text-slate-500">
                    ${report.byModality.comer_aqui.totalUSD.toFixed(2)}
                  </p>
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                  <Bike className="w-4 h-4 text-amber-600 mx-auto mb-1" />
                  <p className="font-bold text-slate-600">Delivery</p>
                  <p className="text-base font-black text-slate-900">
                    {report.byModality.delivery.count}
                  </p>
                  <p className="text-[10px] font-bold text-slate-500">
                    ${report.byModality.delivery.totalUSD.toFixed(2)}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Top Platos & Top Extras */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
            <h3 className="font-black text-sm text-slate-900 flex items-center space-x-2">
              <Flame className="w-4 h-4 text-brand-flame-600" />
              <span>Top Platos y Bebidas</span>
            </h3>
            {report.topItems.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-4">Sin ventas aún.</p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {report.topItems.slice(0, 10).map((p, idx) => (
                  <div key={p.name} className="py-2 flex items-center justify-between">
                    <span className="font-bold text-slate-800">
                      {idx + 1}. {p.name}{' '}
                      <span className="text-slate-400 font-semibold">({p.quantity} u.)</span>
                    </span>
                    <span className="font-black text-slate-900">${p.totalUSD.toFixed(2)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
            <h3 className="font-black text-sm text-slate-900">Top Extras / Toppings</h3>
            {report.topExtras.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-4">
                Sin extras vendidos en este período.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {report.topExtras.slice(0, 10).map((e, idx) => (
                  <div key={e.name} className="py-2 flex items-center justify-between">
                    <span className="font-bold text-slate-800">
                      {idx + 1}. + {e.name}{' '}
                      <span className="text-slate-400 font-semibold">({e.quantity}×)</span>
                    </span>
                    <span className="font-black text-emerald-700">${e.totalUSD.toFixed(2)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Tickets list with Reprint & Owner Void */}
        <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
          <h3 className="font-black text-sm text-slate-900">
            Tickets del Período ({scoped.sales.length})
          </h3>
          {scoped.sales.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-6">
              No hay tickets registrados en este rango.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {scoped.sales.slice(0, 30).map((s) => (
                <div
                  key={s.id}
                  className={`py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                    s.status === 'anulada' ? 'opacity-55 line-through' : ''
                  }`}
                >
                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="font-black text-slate-900">Ticket #{s.ticketNumber}</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 uppercase">
                        {s.modality === 'delivery'
                          ? 'Delivery'
                          : s.modality === 'comer_aqui'
                          ? s.tableName || 'Aquí'
                          : 'Llevar'}
                      </span>
                      {s.status === 'anulada' && (
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">
                          ANULADO
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {new Date(s.timestamp).toLocaleString('es-VE', {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })}{' '}
                      · {s.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                    </p>
                  </div>

                  <div className="flex items-center space-x-2">
                    <span className="font-black text-sm text-slate-900">
                      ${s.totalUSD.toFixed(2)}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        printCustomerTicket(s, {
                          storeName: tenant?.name || 'ComercioPro Food',
                          storePhone: tenant?.phone,
                        })
                      }
                      className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                      title="Reimprimir ticket"
                    >
                      <Printer className="w-4 h-4" />
                    </button>
                    {isOwner && s.status === 'completada' && (
                      <button
                        type="button"
                        onClick={() => {
                          const reason = prompt(`Motivo para anular Ticket #${s.ticketNumber}:`);
                          if (reason !== null) voidSale(s.id, reason);
                        }}
                        className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                        title="Anular ticket (solo Dueño)"
                      >
                        <Ban className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
