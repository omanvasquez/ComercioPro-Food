import React, { useState } from 'react';
import {
  X,
  Plus,
  CreditCard,
  Split,
  ChefHat,
  MessageCircle,
  Trash2,
  Check,
  Clock,
} from 'lucide-react';
import { Order, OrderItemSnapshot } from '../../types';
import { useOperations } from '../../context/OperationsContext';
import { useAuth } from '../../context/AuthContext';
import { useCurrency } from '../../context/CurrencyContext';
import { printKitchenComanda } from '../../services/foodPrinter';
import { buildOrderReadyWhatsApp, openWhatsApp } from '../../services/whatsappFood';

interface OpenOrdersDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectForRound: (order: Order) => void;
  onPayFullOrder: (order: Order) => void;
  onPaySplitOrder: (
    order: Order,
    selectedItems: OrderItemSnapshot[],
    remainingItems: OrderItemSnapshot[]
  ) => void;
}

const KITCHEN_BADGES: Record<string, { label: string; cls: string }> = {
  pendiente: { label: 'Pendiente', cls: 'bg-amber-100 text-amber-800' },
  preparando: { label: 'En Plancha 🔥', cls: 'bg-orange-100 text-orange-800' },
  listo: { label: 'LISTO ✓', cls: 'bg-emerald-100 text-emerald-800' },
  entregado: { label: 'Entregado', cls: 'bg-slate-100 text-slate-600' },
};

export const OpenOrdersDrawer: React.FC<OpenOrdersDrawerProps> = ({
  isOpen,
  onClose,
  onSelectForRound,
  onPayFullOrder,
  onPaySplitOrder,
}) => {
  const { openOrders, cancelOpenOrder } = useOperations();
  const { tenant, isOwner, isWaiter } = useAuth();
  const { toVES } = useCurrency();

  const [splittingOrderId, setSplittingOrderId] = useState<string | null>(null);
  const [selectedLineIds, setSelectedLineIds] = useState<string[]>([]);

  if (!isOpen) return null;

  const startSplit = (order: Order) => {
    setSplittingOrderId(order.id);
    setSelectedLineIds([]);
  };

  const toggleLine = (lineId: string) => {
    setSelectedLineIds((prev) =>
      prev.includes(lineId) ? prev.filter((x) => x !== lineId) : [...prev, lineId]
    );
  };

  const confirmSplit = (order: Order) => {
    const selected = order.items.filter((i) => selectedLineIds.includes(i.lineId));
    const remaining = order.items.filter((i) => !selectedLineIds.includes(i.lineId));
    if (selected.length === 0) return;
    setSplittingOrderId(null);
    setSelectedLineIds([]);
    if (remaining.length === 0) {
      onPayFullOrder(order);
    } else {
      onPaySplitOrder(order, selected, remaining);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex justify-end">
      <div className="bg-white w-full max-w-md h-full shadow-2xl flex flex-col overflow-hidden">
        <div className="bg-brand-slate-900 text-white p-4 flex items-center justify-between">
          <div>
            <h3 className="font-black text-base">
              Cuentas Abiertas / Pedidos Activos ({openOrders.length})
            </h3>
            <p className="text-[11px] text-slate-400">
              Agrega rondas, divide cuentas o cobra mesas/clientes pendientes
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50">
          {openOrders.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-400">
              No hay cuentas abiertas en este turno. Usa "Abrir Cuenta" en el POS para mesas o clientes que pagan al final.
            </div>
          ) : (
            openOrders.map((order) => {
              const badge = KITCHEN_BADGES[order.kitchenStatus] || KITCHEN_BADGES.pendiente;
              const isSplitting = splittingOrderId === order.id;
              const mins = Math.max(1, Math.floor((Date.now() - order.createdAt) / 60000));

              return (
                <div
                  key={order.id}
                  className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-3 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center space-x-2">
                        <span className="font-black text-base text-brand-slate-900">
                          #{order.orderNumber}
                        </span>
                        <span className="font-bold text-slate-800">
                          {order.tableName || order.customerName || 'Cuenta abierta'}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 flex items-center space-x-1.5 mt-0.5">
                        <Clock className="w-3 h-3" />
                        <span>Hace {mins} min</span>
                        <span>·</span>
                        <span className="uppercase font-bold">
                          {order.modality === 'delivery'
                            ? 'Delivery'
                            : order.modality === 'comer_aqui'
                            ? 'Comer aquí'
                            : 'Para llevar'}
                        </span>
                        {order.paymentStatus === 'parcial' && (
                          <span className="px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 font-bold text-[10px]">
                            Pago parcial
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-base font-black text-brand-flame-600">
                        ${order.totalUSD.toFixed(2)}
                      </p>
                      <p className="text-[10px] font-bold text-slate-400">
                        Bs {toVES(order.totalUSD).toLocaleString('es-VE', { minimumFractionDigits: 2 })}
                      </p>
                    </div>
                  </div>

                  {/* Items list (selectable when splitting) */}
                  <div className="bg-slate-50 rounded-xl p-2.5 space-y-1.5 border border-slate-100">
                    {isSplitting && (
                      <p className="text-[11px] font-black text-brand-flame-600 mb-1">
                        Toca los platos que van a pagar en esta parte:
                      </p>
                    )}
                    {order.items.map((it) => {
                      const picked = selectedLineIds.includes(it.lineId);
                      return (
                        <div
                          key={it.lineId}
                          onClick={() => isSplitting && toggleLine(it.lineId)}
                          className={`flex items-start justify-between gap-2 rounded-lg p-1.5 ${
                            isSplitting
                              ? picked
                                ? 'bg-brand-flame-100 border border-brand-flame-400 cursor-pointer'
                                : 'bg-white border border-slate-200 cursor-pointer'
                              : ''
                          }`}
                        >
                          <div className="flex items-start space-x-2">
                            {isSplitting && (
                              <span
                                className={`w-4 h-4 rounded flex items-center justify-center mt-0.5 ${
                                  picked
                                    ? 'bg-brand-flame-600 text-white'
                                    : 'border border-slate-300'
                                }`}
                              >
                                {picked && <Check className="w-3 h-3" />}
                              </span>
                            )}
                            <div>
                              <span className="font-bold text-slate-800">
                                {it.quantity}× {it.name}
                              </span>
                              {it.extras.length > 0 && (
                                <p className="text-[10px] text-emerald-700 font-semibold">
                                  + {it.extras.map((e) => e.name).join(', ')}
                                </p>
                              )}
                              {it.removals.length > 0 && (
                                <p className="text-[10px] text-rose-600 font-semibold">
                                  {it.removals.join(', ')}
                                </p>
                              )}
                            </div>
                          </div>
                          <span className="font-bold text-slate-700">${it.lineTotalUSD.toFixed(2)}</span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Actions */}
                  {isSplitting ? (
                    <div className="flex items-center justify-end space-x-2">
                      <button
                        type="button"
                        onClick={() => setSplittingOrderId(null)}
                        className="px-3 py-2 rounded-xl border border-slate-300 font-bold text-slate-600"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        disabled={selectedLineIds.length === 0}
                        onClick={() => confirmSplit(order)}
                        className="px-4 py-2 rounded-xl bg-brand-flame-600 text-white font-black disabled:opacity-40"
                      >
                        Cobrar Seleccionados ({selectedLineIds.length})
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1">
                      <div className="flex items-center space-x-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectForRound(order);
                            onClose();
                          }}
                          className="px-2.5 py-1.5 rounded-xl bg-brand-slate-900 text-white font-bold flex items-center space-x-1"
                        >
                          <Plus className="w-3.5 h-3.5 text-brand-flame-400" />
                          <span>Ronda</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            printKitchenComanda(order, {
                              storeName: tenant?.name || 'ComercioPro Food',
                              storePhone: tenant?.phone,
                            })
                          }
                          className="p-1.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100"
                          title="Reimprimir comanda"
                        >
                          <ChefHat className="w-4 h-4" />
                        </button>
                        {order.customerPhone && (
                          <button
                            type="button"
                            onClick={() =>
                              openWhatsApp(
                                order.customerPhone!,
                                buildOrderReadyWhatsApp(order, tenant?.name || 'ComercioPro Food')
                              )
                            }
                            className="p-1.5 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                            title="Avisar por WhatsApp"
                          >
                            <MessageCircle className="w-4 h-4" />
                          </button>
                        )}
                        {isOwner && (
                          <button
                            type="button"
                            onClick={() => {
                              if (confirm(`¿Anular la cuenta #${order.orderNumber}?`)) {
                                cancelOpenOrder(order.id);
                              }
                            }}
                            className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                            title="Anular cuenta"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      {!isWaiter && (
                        <div className="flex items-center space-x-1.5">
                          {order.items.length > 1 && (
                            <button
                              type="button"
                              onClick={() => startSplit(order)}
                              className="px-2.5 py-1.5 rounded-xl border border-brand-flame-300 bg-brand-flame-50 text-brand-flame-700 font-bold flex items-center space-x-1"
                            >
                              <Split className="w-3.5 h-3.5" />
                              <span>Dividir</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onPayFullOrder(order)}
                            className="px-3 py-1.5 rounded-xl bg-brand-emerald-600 hover:bg-brand-emerald-700 text-white font-black flex items-center space-x-1"
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            <span>Cobrar</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
