import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ChefHat,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  Power,
  X,
  Flame,
  CheckCircle2,
  Clock,
  ShoppingBag,
  Utensils,
  Bike,
  Printer,
  MessageCircle,
  RotateCcw,
  PackageCheck,
} from 'lucide-react';
import { KitchenStatus, Order, OrderModality } from '../../types';
import { useOperations } from '../../context/OperationsContext';
import { useMenu } from '../../context/MenuContext';
import { useAuth } from '../../context/AuthContext';
import { printKitchenComanda } from '../../services/foodPrinter';
import { buildOrderReadyWhatsApp, openWhatsApp } from '../../services/whatsappFood';

type ModalityFilter = 'all' | OrderModality;

function playKitchenBell() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const playTone = (freq: number, startOffset: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);
      gain.gain.setValueAtTime(0.22, ctx.currentTime + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + startOffset);
      osc.stop(ctx.currentTime + startOffset + duration);
    };
    playTone(880, 0, 0.25);
    playTone(1318.5, 0.18, 0.38);
  } catch {
    // Autoplay policy safe
  }
}

function getElapsedMinutes(ts: number, nowMs: number): number {
  return Math.max(0, Math.floor((nowMs - ts) / 60000));
}

function formatTimer(ts: number, nowMs: number): string {
  const secs = Math.max(0, Math.floor((nowMs - ts) / 1000));
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const KDSView: React.FC = () => {
  const { orders, updateOrderKitchenStatus } = useOperations();
  const { menuItems, extras, toggleItemAvailable, toggleExtraAvailable } = useMenu();
  const { tenant, isKitchen } = useAuth();

  const [modFilter, setModFilter] = useState<ModalityFilter>('all');
  const [statusTab, setStatusTab] = useState<'active' | 'listo' | 'entregado'>('active');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [is86Open, setIs86Open] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const prevPendingIdsRef = useRef<Set<string> | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Reloj vivo cada 10 segundos para cronómetros semáforo
  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 10000);
    return () => clearInterval(t);
  }, []);

  // Órdenes relevantes de cocina (últimas 18 horas, excluyendo anuladas)
  const kdsOrders = useMemo(() => {
    const cutoff = nowMs - 18 * 60 * 60 * 1000;
    return orders.filter(
      (o) =>
        o.paymentStatus !== 'anulada' &&
        (o.kitchenStatus !== 'entregado' || o.createdAt >= cutoff)
    );
  }, [orders, nowMs]);

  // Sonido automático cuando entra una nueva comanda pendiente
  useEffect(() => {
    const currentPendingIds = new Set(
      kdsOrders.filter((o) => o.kitchenStatus === 'pendiente').map((o) => o.id)
    );

    if (prevPendingIdsRef.current !== null && soundEnabled) {
      let hasNew = false;
      currentPendingIds.forEach((id) => {
        if (!prevPendingIdsRef.current?.has(id)) hasNew = true;
      });
      if (hasNew) playKitchenBell();
    }
    prevPendingIdsRef.current = currentPendingIds;
  }, [kdsOrders, soundEnabled]);

  const counts = useMemo(() => {
    let pendiente = 0;
    let preparando = 0;
    let listo = 0;
    let entregado = 0;
    for (const o of kdsOrders) {
      if (o.kitchenStatus === 'pendiente') pendiente++;
      else if (o.kitchenStatus === 'preparando') preparando++;
      else if (o.kitchenStatus === 'listo') listo++;
      else if (o.kitchenStatus === 'entregado') entregado++;
    }
    return { pendiente, preparando, listo, entregado };
  }, [kdsOrders]);

  const visibleOrders = useMemo(() => {
    return kdsOrders
      .filter((o) => {
        if (modFilter !== 'all' && o.modality !== modFilter) return false;
        if (statusTab === 'active') {
          return o.kitchenStatus === 'pendiente' || o.kitchenStatus === 'preparando';
        }
        return o.kitchenStatus === statusTab;
      })
      // FIFO: la más antigua primero para atender en orden de llegada
      .sort((a, b) =>
        statusTab === 'entregado' ? b.createdAt - a.createdAt : a.createdAt - b.createdAt
      );
  }, [kdsOrders, modFilter, statusTab]);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await (containerRef.current || document.documentElement).requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // Browser fullscreen fallback
    }
  };

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleAdvanceStatus = async (order: Order, nextStatus: KitchenStatus) => {
    try {
      await updateOrderKitchenStatus(order.id, nextStatus);
    } catch (err) {
      console.error('[KDS] Error actualizando estado:', err);
    }
  };

  return (
    <div
      ref={containerRef}
      className="h-[calc(100vh-4rem)] bg-brand-slate-950 text-white flex flex-col overflow-hidden pb-16 md:pb-0"
    >
      {/* Top Bar KDS */}
      <div className="bg-brand-slate-900 border-b border-slate-800 px-3 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
        <div className="flex items-center space-x-2.5">
          <div className="w-9 h-9 rounded-xl bg-brand-flame-600/20 border border-brand-flame-500/40 text-brand-flame-400 flex items-center justify-center">
            <ChefHat className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-black text-sm sm:text-base leading-tight">
              Pantalla de Cocina (KDS)
            </h1>
            <p className="text-[11px] text-slate-400">
              En vivo · {counts.pendiente} pendiente(s) · {counts.preparando} en plancha
            </p>
          </div>
        </div>

        {/* Status tabs */}
        <div className="flex items-center bg-brand-slate-950 p-1 rounded-xl border border-slate-800 text-xs">
          <button
            type="button"
            onClick={() => setStatusTab('active')}
            className={`px-3 py-1.5 rounded-lg font-black transition ${
              statusTab === 'active'
                ? 'bg-brand-flame-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            En Cola ({counts.pendiente + counts.preparando})
          </button>
          <button
            type="button"
            onClick={() => setStatusTab('listo')}
            className={`px-3 py-1.5 rounded-lg font-black transition ${
              statusTab === 'listo'
                ? 'bg-brand-emerald-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Listos ({counts.listo})
          </button>
          <button
            type="button"
            onClick={() => setStatusTab('entregado')}
            className={`px-3 py-1.5 rounded-lg font-bold transition ${
              statusTab === 'entregado'
                ? 'bg-slate-700 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Historial ({counts.entregado})
          </button>
        </div>

        {/* Controls */}
        <div className="flex items-center space-x-1.5">
          <button
            type="button"
            onClick={() => setIs86Open(true)}
            className="px-3 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/40 text-rose-300 font-black text-xs flex items-center space-x-1.5"
            title="Marcar plato o extra agotado"
          >
            <Power className="w-3.5 h-3.5" />
            <span>Agotado (86)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !soundEnabled;
              setSoundEnabled(next);
              if (next) playKitchenBell();
            }}
            className={`p-2 rounded-xl border transition ${
              soundEnabled
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-slate-800 border-slate-700 text-slate-400'
            }`}
            title={soundEnabled ? 'Silenciar alerta sonora' : 'Activar alerta sonora'}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="hidden sm:flex p-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200"
            title="Pantalla completa"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Modality filter bar */}
      <div className="px-3 sm:px-5 py-2 bg-brand-slate-900/60 border-b border-slate-800/80 flex items-center space-x-2 overflow-x-auto shrink-0 text-xs">
        {[
          { id: 'all' as ModalityFilter, label: 'Todas las modalidades' },
          { id: 'para_llevar' as ModalityFilter, label: '🛍️ Para llevar' },
          { id: 'comer_aqui' as ModalityFilter, label: '🍽️ Comer aquí / Mesas' },
          { id: 'delivery' as ModalityFilter, label: '🛵 Delivery' },
        ].map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setModFilter(f.id)}
            className={`px-3 py-1 rounded-lg font-bold whitespace-nowrap border transition ${
              modFilter === f.id
                ? 'bg-white text-brand-slate-950 border-white'
                : 'bg-brand-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Board */}
      <div className="flex-1 overflow-y-auto p-3 sm:p-5">
        {visibleOrders.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center text-slate-500 space-y-2">
            <ChefHat className="w-14 h-14 text-slate-700" />
            <p className="text-base font-black text-slate-300">
              {statusTab === 'active'
                ? '¡Plancha despejada! Sin comandas pendientes.'
                : statusTab === 'listo'
                ? 'No hay pedidos esperando entrega.'
                : 'Sin historial reciente.'}
            </p>
            <p className="text-xs text-slate-500 max-w-sm">
              Cada pedido cobrado o abierto en Caja o desde el celular del Mesonero aparecerá aquí automáticamente con alerta sonora.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 items-start">
            {visibleOrders.map((order) => {
              const mins = getElapsedMinutes(order.createdAt, nowMs);
              const isLate = order.kitchenStatus !== 'listo' && order.kitchenStatus !== 'entregado' && mins >= 15;
              const isWarn = order.kitchenStatus !== 'listo' && order.kitchenStatus !== 'entregado' && mins >= 8 && mins < 15;

              const headerColor =
                order.kitchenStatus === 'listo'
                  ? 'bg-emerald-600'
                  : order.kitchenStatus === 'entregado'
                  ? 'bg-slate-700'
                  : isLate
                  ? 'bg-rose-600 animate-pulse'
                  : isWarn
                  ? 'bg-amber-600'
                  : order.kitchenStatus === 'preparando'
                  ? 'bg-brand-flame-600'
                  : 'bg-slate-800';

              const modInfo =
                order.modality === 'delivery'
                  ? { label: 'DELIVERY', icon: Bike, cls: 'bg-amber-400 text-slate-950' }
                  : order.modality === 'comer_aqui'
                  ? {
                      label: order.tableName ? order.tableName.toUpperCase() : 'COMER AQUÍ',
                      icon: Utensils,
                      cls: 'bg-sky-400 text-slate-950',
                    }
                  : { label: 'PARA LLEVAR', icon: ShoppingBag, cls: 'bg-white text-slate-950' };

              const ModIcon = modInfo.icon;

              return (
                <div
                  key={order.id}
                  className={`rounded-2xl overflow-hidden border flex flex-col shadow-xl bg-brand-slate-900 ${
                    isLate
                      ? 'border-rose-500 ring-2 ring-rose-500/40'
                      : order.kitchenStatus === 'preparando'
                      ? 'border-brand-flame-500'
                      : order.kitchenStatus === 'listo'
                      ? 'border-emerald-500'
                      : 'border-slate-700'
                  }`}
                >
                  {/* Card Header */}
                  <div className={`${headerColor} px-4 py-3 flex items-center justify-between gap-2`}>
                    <div className="flex items-center space-x-2">
                      <span className="text-2xl font-black tracking-tight text-white">
                        #{order.orderNumber}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-lg text-[11px] font-black inline-flex items-center space-x-1 ${modInfo.cls}`}
                      >
                        <ModIcon className="w-3 h-3" />
                        <span>{modInfo.label}</span>
                      </span>
                    </div>

                    <div className="flex items-center space-x-1 text-xs font-black bg-black/25 px-2 py-1 rounded-lg">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{formatTimer(order.createdAt, nowMs)}</span>
                    </div>
                  </div>

                  {/* Customer / Source subbar */}
                  {(order.customerName || order.notes) && (
                    <div className="px-4 py-2 bg-slate-800/80 border-b border-slate-800 text-xs space-y-0.5">
                      {order.customerName && (
                        <p className="font-bold text-slate-200 truncate">
                          Cliente: {order.customerName}
                        </p>
                      )}
                      {order.notes && (
                        <p className="text-amber-300 font-bold">📝 {order.notes}</p>
                      )}
                    </div>
                  )}

                  {/* Items (NO PRICES!) */}
                  <div className="p-4 space-y-3 flex-1">
                    {order.items.map((it) => (
                      <div
                        key={it.lineId}
                        className="pb-2.5 border-b border-slate-800 last:border-b-0 last:pb-0 space-y-1.5"
                      >
                        <div className="flex items-start space-x-2.5">
                          <span className="px-2 py-0.5 rounded-lg bg-brand-flame-600 text-white font-black text-base leading-none shrink-0">
                            {it.quantity}×
                          </span>
                          <span className="font-black text-base text-white leading-tight">
                            {it.name}
                          </span>
                        </div>

                        {it.extras.length > 0 && (
                          <div className="pl-9 flex flex-wrap gap-1.5">
                            {it.extras.map((e, idx) => (
                              <span
                                key={idx}
                                className="px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-black"
                              >
                                + {e.name.toUpperCase()}
                              </span>
                            ))}
                          </div>
                        )}

                        {it.removals.length > 0 && (
                          <div className="pl-9 flex flex-wrap gap-1.5">
                            {it.removals.map((r, idx) => (
                              <span
                                key={idx}
                                className="px-2 py-0.5 rounded-md bg-rose-600 text-white text-xs font-black uppercase"
                              >
                                ✕ {r}
                              </span>
                            ))}
                          </div>
                        )}

                        {it.notes && (
                          <p className="pl-9 text-xs font-bold text-amber-300">
                            📝 {it.notes}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Card Actions */}
                  <div className="p-3 bg-brand-slate-950/60 border-t border-slate-800 space-y-2">
                    {order.kitchenStatus === 'pendiente' && (
                      <button
                        type="button"
                        onClick={() => handleAdvanceStatus(order, 'preparando')}
                        className="w-full py-3 rounded-xl bg-brand-flame-600 hover:bg-brand-flame-700 active:scale-[0.98] text-white font-black text-sm flex items-center justify-center space-x-2 transition"
                      >
                        <Flame className="w-5 h-5" />
                        <span>Empezar en Plancha</span>
                      </button>
                    )}

                    {order.kitchenStatus === 'preparando' && (
                      <button
                        type="button"
                        onClick={() => handleAdvanceStatus(order, 'listo')}
                        className="w-full py-3 rounded-xl bg-brand-emerald-600 hover:bg-brand-emerald-700 active:scale-[0.98] text-white font-black text-sm flex items-center justify-center space-x-2 transition"
                      >
                        <CheckCircle2 className="w-5 h-5" />
                        <span>Marcar LISTO ✓</span>
                      </button>
                    )}

                    {order.kitchenStatus === 'listo' && (
                      <div className="space-y-2">
                        {!isKitchen ? (
                          <button
                            type="button"
                            onClick={() => handleAdvanceStatus(order, 'entregado')}
                            className="w-full py-3 rounded-xl bg-white hover:bg-slate-100 text-brand-slate-950 font-black text-sm flex items-center justify-center space-x-2 transition"
                          >
                            <PackageCheck className="w-5 h-5 text-emerald-600" />
                            <span>Entregado / Despachado</span>
                          </button>
                        ) : (
                          <div className="py-2 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-center text-xs font-black">
                            ✓ LISTO PARA DESPACHO
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => handleAdvanceStatus(order, 'preparando')}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-bold flex items-center space-x-1"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Devolver</span>
                          </button>

                          {!isKitchen && order.customerPhone && (
                            <button
                              type="button"
                              onClick={() =>
                                openWhatsApp(
                                  order.customerPhone!,
                                  buildOrderReadyWhatsApp(order, tenant?.name || 'ComercioPro Food')
                                )
                              }
                              className="flex-1 py-1.5 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black flex items-center justify-center space-x-1"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>Avisar WhatsApp</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() =>
                              printKitchenComanda(order, {
                                storeName: tenant?.name || 'ComercioPro Food',
                                storePhone: tenant?.phone,
                              })
                            }
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                            title="Imprimir comanda"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Quick 86 / Agotado Drawer from Kitchen */}
      {is86Open && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex justify-end">
          <div className="bg-brand-slate-900 text-white w-full max-w-md h-full border-l border-slate-800 flex flex-col overflow-hidden">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="font-black text-base flex items-center space-x-2">
                  <Power className="w-5 h-5 text-rose-400" />
                  <span>Control Rápido Agotado (86)</span>
                </h3>
                <p className="text-[11px] text-slate-400">
                  Bloquea platos o extras al instante en Caja y Menú Digital
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIs86Open(false)}
                className="p-1.5 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-5 text-xs">
              <div className="space-y-2">
                <p className="font-black text-slate-400 uppercase tracking-wider text-[11px]">
                  Platos y Bebidas ({menuItems.length})
                </p>
                <div className="space-y-2">
                  {menuItems.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => toggleItemAvailable(m.id, !m.available)}
                      className={`w-full p-3 rounded-xl border flex items-center justify-between text-left transition ${
                        m.available
                          ? 'bg-slate-800/70 border-slate-700 hover:border-slate-500'
                          : 'bg-rose-950/70 border-rose-500/60'
                      }`}
                    >
                      <span className="font-bold text-sm flex items-center space-x-2">
                        <span>{m.emoji || '🍔'}</span>
                        <span>{m.name}</span>
                      </span>
                      <span
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-black ${
                          m.available ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
                        }`}
                      >
                        {m.available ? 'DISPONIBLE' : 'AGOTADO'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {extras.length > 0 && (
                <div className="space-y-2">
                  <p className="font-black text-slate-400 uppercase tracking-wider text-[11px]">
                    Extras / Toppings ({extras.length})
                  </p>
                  <div className="space-y-2">
                    {extras.map((ex) => (
                      <button
                        key={ex.id}
                        type="button"
                        onClick={() => toggleExtraAvailable(ex.id, !ex.available)}
                        className={`w-full p-3 rounded-xl border flex items-center justify-between text-left transition ${
                          ex.available
                            ? 'bg-slate-800/70 border-slate-700'
                            : 'bg-rose-950/70 border-rose-500/60'
                        }`}
                      >
                        <span className="font-bold text-sm">+ {ex.name}</span>
                        <span
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-black ${
                            ex.available ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
                          }`}
                        >
                          {ex.available ? 'DISPONIBLE' : 'AGOTADO'}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
