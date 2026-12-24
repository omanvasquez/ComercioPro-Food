import React, { useState, useMemo } from 'react';
import {
  Search,
  ShoppingBag,
  Utensils,
  Bike,
  Plus,
  Minus,
  Trash2,
  Edit3,
  Clock,
  ClipboardList,
  MinusCircle,
  Flame,
  CreditCard,
  ChefHat,
  X,
  Sparkles,
  Globe,
} from 'lucide-react';
import { ActiveTab, MenuItem, Order, OrderItemSnapshot, OrderModality } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { useCurrency } from '../../context/CurrencyContext';
import { useShift } from '../../context/ShiftContext';
import { useMenu } from '../../context/MenuContext';
import { useOperations } from '../../context/OperationsContext';
import { useWebOrders } from '../../context/WebOrdersContext';
import { ItemCustomizeModal } from './ItemCustomizeModal';
import { CheckoutModal } from './CheckoutModal';
import { OpenOrdersDrawer } from './OpenOrdersDrawer';
import { ExpenseQuickModal } from './ExpenseQuickModal';
import { DriversModal } from './DriversModal';
import { printKitchenComanda } from '../../services/foodPrinter';

interface POSViewProps {
  onNavigateTab: (tab: ActiveTab) => void;
}

export const POSView: React.FC<POSViewProps> = ({ onNavigateTab }) => {
  const { tenant, settings, isWaiter, isOwner } = useAuth();
  const { toVES } = useCurrency();
  const { activeShift } = useShift();
  const {
    categories,
    menuItems,
    getItemPriceUSD,
    getItemCostUSD,
    getAvailableServings,
    seedStarterTemplate,
  } = useMenu();
  const { orders, openOrders, drivers, createOrder, addRoundToOrder } = useOperations();
  const { pendingWebOrders } = useWebOrders();
  const readyOrdersCount = useMemo(
    () => orders.filter((o) => o.paymentStatus !== 'anulada' && o.kitchenStatus === 'listo').length,
    [orders]
  );

  // Catalog filter
  const [search, setSearch] = useState('');
  const [selectedCatId, setSelectedCatId] = useState<string>('all');

  // Cart & order metadata
  const [cart, setCart] = useState<OrderItemSnapshot[]>([]);
  const [modality, setModality] = useState<OrderModality>('para_llevar');
  const [tableName, setTableName] = useState<string>(settings.tablesList[0] || 'Mesa 1');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [selectedDriverId, setSelectedDriverId] = useState('');
  const [deliveryFeeUSD, setDeliveryFeeUSD] = useState<string>(
    (settings.deliveryZones[0]?.feeUSD ?? 1.5).toString()
  );
  const [orderNotes, setOrderNotes] = useState('');

  // Adding round to an existing open order
  const [roundTargetOrder, setRoundTargetOrder] = useState<Order | null>(null);

  // Modals & drawers
  const [customizingItem, setCustomizingItem] = useState<MenuItem | null>(null);
  const [editingLine, setEditingLine] = useState<OrderItemSnapshot | null>(null);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [checkoutOverride, setCheckoutOverride] = useState<{
    existingOrder: Order;
    items: OrderItemSnapshot[];
    isPartialSplit?: boolean;
    remainingItemsOnOrder?: OrderItemSnapshot[];
  } | null>(null);
  const [isOpenOrdersOpen, setIsOpenOrdersOpen] = useState(false);
  const [isExpenseOpen, setIsExpenseOpen] = useState(false);
  const [isDriversOpen, setIsDriversOpen] = useState(false);
  const [isMobileCartOpen, setIsMobileCartOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const filteredItems = useMemo(() => {
    return menuItems.filter((item) => {
      const matchSearch =
        item.name.toLowerCase().includes(search.toLowerCase()) ||
        (item.barcode && item.barcode.includes(search));
      const matchCat = selectedCatId === 'all' || item.categoryId === selectedCatId;
      return matchSearch && matchCat;
    });
  }, [menuItems, search, selectedCatId]);

  const subtotalUSD = useMemo(
    () => Math.round(cart.reduce((s, i) => s + i.lineTotalUSD, 0) * 100) / 100,
    [cart]
  );
  const parsedDeliveryUSD = modality === 'delivery' ? Math.max(0, parseFloat(deliveryFeeUSD) || 0) : 0;
  const grandTotalUSD = Math.round((subtotalUSD + parsedDeliveryUSD) * 100) / 100;
  const totalQty = useMemo(() => cart.reduce((s, i) => s + i.quantity, 0), [cart]);

  const activeDrivers = useMemo(() => drivers.filter((d) => d.active), [drivers]);

  // Quick 1-tap add (no extras/removals)
  const addPlainToCart = (item: MenuItem) => {
    if (!item.available) return;
    const price = getItemPriceUSD(item);
    const cost = getItemCostUSD(item, modality);

    setCart((prev) => {
      const idx = prev.findIndex(
        (l) =>
          l.menuItemId === item.id &&
          l.extras.length === 0 &&
          l.removals.length === 0 &&
          !l.notes
      );
      if (idx >= 0) {
        const copy = [...prev];
        const nextQty = copy[idx].quantity + 1;
        copy[idx] = {
          ...copy[idx],
          quantity: nextQty,
          lineTotalUSD: Math.round(copy[idx].unitPriceUSD * nextQty * 100) / 100,
        };
        return copy;
      }
      return [
        ...prev,
        {
          lineId: 'line_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 5),
          menuItemId: item.id,
          name: item.name,
          quantity: 1,
          unitPriceUSD: price,
          unitCostUSD: cost,
          extras: [],
          removals: [],
          lineTotalUSD: price,
        },
      ];
    });
  };

  const handleCardTap = (item: MenuItem) => {
    if (!item.available) return;
    if (item.itemType === 'direct_sale') {
      addPlainToCart(item);
    } else {
      setEditingLine(null);
      setCustomizingItem(item);
    }
  };

  const handleConfirmCustomized = (line: OrderItemSnapshot) => {
    setCart((prev) => {
      if (editingLine) {
        return prev.map((l) => (l.lineId === editingLine.lineId ? line : l));
      }
      return [...prev, line];
    });
    setEditingLine(null);
  };

  const updateLineQty = (lineId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((l) => {
          if (l.lineId !== lineId) return l;
          const nextQty = l.quantity + delta;
          if (nextQty <= 0) return null;
          const extrasUnit = l.extras.reduce((s, e) => s + e.priceUSD, 0);
          return {
            ...l,
            quantity: nextQty,
            lineTotalUSD: Math.round((l.unitPriceUSD + extrasUnit) * nextQty * 100) / 100,
          };
        })
        .filter((x): x is OrderItemSnapshot => x !== null)
    );
  };

  const resetCartAndMeta = () => {
    setCart([]);
    setCustomerName('');
    setCustomerPhone('');
    setCustomerAddress('');
    setOrderNotes('');
    setRoundTargetOrder(null);
    setIsMobileCartOpen(false);
  };

  const handleSendOpenOrderOrRound = async () => {
    if (!activeShift) {
      showToast('Primero abre un turno para tomar pedidos.');
      return;
    }
    if (cart.length === 0) return;

    try {
      if (roundTargetOrder) {
        const updated = await addRoundToOrder(roundTargetOrder.id, cart);
        if (updated && settings.printKitchenCopy) {
          printKitchenComanda(
            updated,
            { storeName: tenant?.name || 'ComercioPro Food', storePhone: tenant?.phone },
            cart
          );
        }
        showToast(`Ronda agregada a Orden #${roundTargetOrder.orderNumber} y enviada a Cocina 🔥`);
        resetCartAndMeta();
        return;
      }

      const driverObj = activeDrivers.find((d) => d.id === selectedDriverId);
      const created = await createOrder({
        modality,
        tableName: modality === 'comer_aqui' && settings.tablesEnabled ? tableName : undefined,
        customerName: customerName.trim() || undefined,
        customerPhone: customerPhone.trim() || undefined,
        customerAddress: modality === 'delivery' ? customerAddress.trim() || undefined : undefined,
        driverId: modality === 'delivery' ? driverObj?.id : undefined,
        driverName: modality === 'delivery' ? driverObj?.name : undefined,
        deliveryFeeUSD: parsedDeliveryUSD,
        items: cart,
        notes: orderNotes.trim() || undefined,
        initialPaymentStatus: 'abierta',
      });

      showToast(`Cuenta #${created.orderNumber} abierta y enviada a Cocina (KDS) 🔥`);
      resetCartAndMeta();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error enviando pedido.');
    }
  };

  const handleOpenCheckoutDirect = () => {
    if (!activeShift) {
      showToast('Abre un turno primero para poder cobrar.');
      return;
    }
    if (cart.length === 0) return;
    setCheckoutOverride(null);
    setIsCheckoutOpen(true);
  };

  const selectedDriverObj = activeDrivers.find((d) => d.id === selectedDriverId);

  const CartPanelContent = (
    <div className="flex flex-col h-full bg-white">
      {/* Banner si agregamos ronda */}
      {roundTargetOrder ? (
        <div className="p-3 bg-brand-flame-600 text-white flex items-center justify-between text-xs">
          <div>
            <p className="font-black">
              + Agregando Ronda a Orden #{roundTargetOrder.orderNumber}
            </p>
            <p className="text-[11px] text-orange-100">
              {roundTargetOrder.tableName || roundTargetOrder.customerName || 'Cuenta abierta'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setRoundTargetOrder(null)}
            className="p-1 rounded-lg bg-white/20 hover:bg-white/30"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : (
        /* Modality selector */
        <div className="p-3 border-b border-slate-200 space-y-2.5 bg-slate-50">
          <div className="grid grid-cols-3 gap-1.5 text-xs">
            {[
              { id: 'para_llevar' as OrderModality, label: 'Llevar', icon: ShoppingBag },
              { id: 'comer_aqui' as OrderModality, label: 'Aquí', icon: Utensils },
              { id: 'delivery' as OrderModality, label: 'Delivery', icon: Bike },
            ].map((m) => {
              const Icon = m.icon;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setModality(m.id)}
                  className={`py-2 px-2 rounded-xl font-black flex items-center justify-center space-x-1 border transition ${
                    modality === m.id
                      ? 'bg-brand-slate-900 text-white border-brand-slate-900'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>

          {/* Fields per modality */}
          <div className="space-y-1.5 text-xs">
            {modality === 'comer_aqui' && settings.tablesEnabled && (
              <select
                value={tableName}
                onChange={(e) => setTableName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold"
              >
                {settings.tablesList.map((t) => (
                  <option key={t} value={t}>
                    🍽️ {t}
                  </option>
                ))}
              </select>
            )}

            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="text"
                placeholder={modality === 'comer_aqui' ? 'Nombre / Turno' : 'Nombre cliente'}
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white font-semibold"
              />
              <input
                type="tel"
                placeholder="WhatsApp (opc.)"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white font-semibold"
              />
            </div>

            {modality === 'delivery' && (
              <div className="space-y-1.5 pt-0.5">
                <input
                  type="text"
                  placeholder="Dirección y punto de referencia *"
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-xl border border-amber-300 bg-amber-50/40 font-semibold"
                />
                <div className="grid grid-cols-2 gap-1.5">
                  <select
                    value={selectedDriverId}
                    onChange={(e) => setSelectedDriverId(e.target.value)}
                    className="px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white font-bold"
                  >
                    <option value="">🛵 Sin motorizado</option>
                    {activeDrivers.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                  <div className="flex items-center space-x-1">
                    <span className="text-[11px] font-bold text-slate-500">Envío $</span>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      value={deliveryFeeUSD}
                      onChange={(e) => setDeliveryFeeUSD(e.target.value)}
                      className="flex-1 min-w-0 px-2 py-1.5 rounded-xl border border-slate-300 bg-white font-black text-right"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Cart lines */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {cart.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center text-slate-400 p-6">
            <Flame className="w-10 h-10 text-slate-200 mb-2" />
            <p className="text-xs font-bold text-slate-500">Comanda vacía</p>
            <p className="text-[11px] mt-0.5">
              Toca un plato para personalizar extras / "sin..." o pulsa + para agregar rápido.
            </p>
          </div>
        ) : (
          cart.map((line) => {
            const sourceItem = menuItems.find((m) => m.id === line.menuItemId);
            return (
              <div
                key={line.lineId}
                className="p-2.5 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-1.5 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-black text-slate-900 leading-tight">{line.name}</p>
                    {line.extras.length > 0 && (
                      <p className="text-[11px] font-bold text-emerald-700 mt-0.5">
                        + {line.extras.map((e) => e.name).join(', ')}
                      </p>
                    )}
                    {line.removals.length > 0 && (
                      <p className="text-[11px] font-bold text-rose-600">
                        {line.removals.join(' · ')}
                      </p>
                    )}
                    {line.notes && (
                      <p className="text-[10px] italic text-slate-500">"{line.notes}"</p>
                    )}
                  </div>
                  <span className="font-black text-slate-900 shrink-0">
                    ${line.lineTotalUSD.toFixed(2)}
                  </span>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <div className="flex items-center space-x-1.5">
                    <button
                      type="button"
                      onClick={() => updateLineQty(line.lineId, -1)}
                      className="w-7 h-7 rounded-lg bg-white border border-slate-300 flex items-center justify-center"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="font-black w-5 text-center">{line.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateLineQty(line.lineId, 1)}
                      className="w-7 h-7 rounded-lg bg-brand-slate-900 text-white flex items-center justify-center"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center space-x-1">
                    {sourceItem && sourceItem.itemType !== 'direct_sale' && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingLine(line);
                          setCustomizingItem(sourceItem);
                        }}
                        className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200"
                        title="Editar extras / sin..."
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setCart((prev) => prev.filter((l) => l.lineId !== line.lineId))}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Footer Totals & Actions */}
      <div className="p-3.5 border-t border-slate-200 bg-slate-50 space-y-2.5">
        <div className="space-y-0.5">
          {parsedDeliveryUSD > 0 && !roundTargetOrder && (
            <div className="flex justify-between text-[11px] font-bold text-slate-500">
              <span>Comida: ${subtotalUSD.toFixed(2)}</span>
              <span>Delivery: +${parsedDeliveryUSD.toFixed(2)}</span>
            </div>
          )}
          <div className="flex items-baseline justify-between">
            <span className="text-xs font-black uppercase text-slate-600">Total</span>
            <div className="text-right">
              <span className="text-xl font-black text-brand-slate-900">
                ${(roundTargetOrder ? subtotalUSD : grandTotalUSD).toFixed(2)}
              </span>
              <span className="ml-1.5 text-xs font-bold text-brand-flame-600">
                Bs {toVES(roundTargetOrder ? subtotalUSD : grandTotalUSD).toLocaleString('es-VE', { minimumFractionDigits: 2 })}
              </span>
            </div>
          </div>
        </div>

        {roundTargetOrder ? (
          <button
            type="button"
            disabled={cart.length === 0}
            onClick={handleSendOpenOrderOrRound}
            className="w-full py-3.5 rounded-2xl bg-brand-flame-600 hover:bg-brand-flame-700 text-white font-black text-sm shadow-lg flex items-center justify-center space-x-2 disabled:opacity-40"
          >
            <ChefHat className="w-5 h-5" />
            <span>Enviar Ronda a Cocina 🔥</span>
          </button>
        ) : isWaiter ? (
          <button
            type="button"
            disabled={cart.length === 0 || !activeShift}
            onClick={handleSendOpenOrderOrRound}
            className="w-full py-3.5 rounded-2xl bg-brand-flame-600 hover:bg-brand-flame-700 text-white font-black text-sm shadow-lg flex items-center justify-center space-x-2 disabled:opacity-40"
          >
            <ChefHat className="w-5 h-5" />
            <span>Enviar a Cocina / Abrir Cuenta 🔥</span>
          </button>
        ) : (
          <div className="grid grid-cols-12 gap-2">
            <button
              type="button"
              disabled={cart.length === 0 || !activeShift}
              onClick={handleSendOpenOrderOrRound}
              className="col-span-5 py-3 px-2 rounded-2xl bg-brand-slate-900 hover:bg-brand-slate-800 text-white font-bold text-xs flex items-center justify-center space-x-1 disabled:opacity-40"
              title="Abre cuenta y envía a Cocina sin cobrar todavía"
            >
              <ChefHat className="w-4 h-4 text-brand-gold-400" />
              <span>Abrir Cuenta</span>
            </button>
            <button
              type="button"
              disabled={cart.length === 0 || !activeShift}
              onClick={handleOpenCheckoutDirect}
              className="col-span-7 py-3 px-3 rounded-2xl bg-brand-flame-600 hover:bg-brand-flame-700 text-white font-black text-sm shadow-lg shadow-brand-flame-600/25 flex items-center justify-center space-x-1.5 disabled:opacity-40"
            >
              <CreditCard className="w-4 h-4" />
              <span>Cobrar + Cocina</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="h-[calc(100vh-4rem)] flex overflow-hidden relative">
      {toast && (
        <div className="fixed top-20 right-5 z-50 px-4 py-3 rounded-2xl bg-brand-slate-900 text-white text-xs font-bold shadow-2xl border border-brand-flame-500">
          {toast}
        </div>
      )}

      {/* LEFT: Catalog */}
      <div className="flex-1 flex flex-col overflow-hidden pb-28 md:pb-0">
        {/* No Shift warning */}
        {!activeShift && (
          <div className="bg-rose-600 text-white px-4 py-2.5 flex items-center justify-between gap-2 text-xs font-bold shrink-0">
            <div className="flex items-center space-x-2">
              <Clock className="w-4 h-4 shrink-0" />
              <span>No hay un turno abierto. Abre un turno para tomar pedidos y cobrar.</span>
            </div>
            {!isWaiter && (
              <button
                type="button"
                onClick={() => onNavigateTab('shifts')}
                className="px-3 py-1 rounded-lg bg-white text-rose-700 font-black whitespace-nowrap"
              >
                Abrir Turno
              </button>
            )}
          </div>
        )}

        {/* Toolbar */}
        <div className="p-3 bg-white border-b border-slate-200 space-y-2.5 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar perro, hamburguesa, combo, bebida..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-brand-flame-500"
              />
            </div>

            {!isWaiter && pendingWebOrders.length > 0 && (
              <button
                type="button"
                onClick={() => onNavigateTab('web_orders')}
                className="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs flex items-center space-x-1.5 animate-pulse shadow-sm"
                title="Pedidos entrantes desde el Menú Digital"
              >
                <Globe className="w-4 h-4" />
                <span>{pendingWebOrders.length} Web</span>
              </button>
            )}

            {readyOrdersCount > 0 && (
              <button
                type="button"
                onClick={() => onNavigateTab('kds')}
                className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center space-x-1.5 animate-pulse shadow-sm"
                title="Pedidos listos en cocina para entregar"
              >
                <ChefHat className="w-4 h-4" />
                <span>{readyOrdersCount} Listo(s) ✓</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsOpenOrdersOpen(true)}
              className={`px-3 py-2 rounded-xl font-black text-xs flex items-center space-x-1.5 border transition ${
                openOrders.length > 0
                  ? 'bg-amber-50 border-amber-400 text-amber-900'
                  : 'bg-slate-50 border-slate-200 text-slate-700'
              }`}
            >
              <ClipboardList className="w-4 h-4 text-brand-flame-600" />
              <span>Cuentas ({openOrders.length})</span>
            </button>

            {!isWaiter && (
              <>
                <button
                  type="button"
                  onClick={() => setIsExpenseOpen(true)}
                  className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-bold text-xs flex items-center space-x-1"
                  title="Registrar gasto / salida de caja"
                >
                  <MinusCircle className="w-4 h-4" />
                  <span className="hidden sm:inline">Gasto</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsDriversOpen(true)}
                  className="px-3 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 font-bold text-xs flex items-center space-x-1"
                  title="Motorizados"
                >
                  <Bike className="w-4 h-4 text-brand-flame-600" />
                  <span className="hidden sm:inline">Motos ({activeDrivers.length})</span>
                </button>
              </>
            )}
          </div>

          {/* Categories strip */}
          <div className="flex items-center space-x-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => setSelectedCatId('all')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-black whitespace-nowrap transition ${
                selectedCatId === 'all'
                  ? 'bg-brand-flame-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Todos
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCatId(cat.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                  selectedCatId === cat.id
                    ? 'bg-brand-flame-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {cat.emoji} {cat.name}
              </button>
            ))}
          </div>
        </div>

        {/* Grid of tactile menu items */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4">
          {menuItems.length === 0 ? (
            <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center max-w-md mx-auto mt-8 space-y-3">
              <p className="text-base font-black text-slate-800">Aún no tienes platos en tu Menú</p>
              <p className="text-xs text-slate-500">
                Carga la plantilla venezolana de Perros & Burgers para probar Caja y Cocina en segundos.
              </p>
              {isOwner && (
                <button
                  type="button"
                  onClick={async () => {
                    await seedStarterTemplate();
                    showToast('Plantilla Comida VE cargada.');
                  }}
                  className="px-4 py-2.5 rounded-xl bg-brand-gold-500 hover:bg-brand-gold-600 text-brand-slate-950 font-black text-xs inline-flex items-center space-x-1.5"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Cargar Plantilla Perros & Burgers</span>
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3">
              {filteredItems.map((item) => {
                const pUSD = getItemPriceUSD(item);
                const pVES = toVES(pUSD);
                const servings = getAvailableServings(item);
                const disabled = !item.available;

                return (
                  <div
                    key={item.id}
                    onClick={() => handleCardTap(item)}
                    className={`rounded-2xl border p-3 flex flex-col justify-between gap-2 relative select-none transition ${
                      disabled
                        ? 'bg-slate-100 border-slate-200 opacity-55 cursor-not-allowed'
                        : 'bg-white border-slate-200 hover:border-brand-flame-400 hover:shadow-md active:scale-[0.98] cursor-pointer'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      {item.imageWebp ? (
                        <img
                          src={item.imageWebp}
                          alt={item.name}
                          className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-xl bg-brand-slate-900 text-2xl flex items-center justify-center shrink-0">
                          {item.emoji || '🍔'}
                        </div>
                      )}

                      {!disabled && item.itemType !== 'direct_sale' && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            addPlainToCart(item);
                          }}
                          className="w-8 h-8 rounded-xl bg-brand-flame-50 hover:bg-brand-flame-600 hover:text-white text-brand-flame-600 border border-brand-flame-200 flex items-center justify-center transition"
                          title="Agregar rápido sin cambios"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    <div>
                      <p className="font-black text-xs sm:text-sm text-slate-900 leading-tight line-clamp-2">
                        {item.name}
                      </p>
                      <div className="flex items-baseline justify-between mt-1.5">
                        <span className="text-sm sm:text-base font-black text-brand-flame-600">
                          ${pUSD.toFixed(2)}
                        </span>
                        <span className="text-[10px] font-bold text-slate-400">
                          Bs {pVES.toFixed(0)}
                        </span>
                      </div>
                      {disabled ? (
                        <span className="mt-1 inline-block px-2 py-0.5 rounded bg-rose-600 text-white text-[9px] font-black">
                          AGOTADO
                        </span>
                      ) : servings !== null && servings <= 10 ? (
                        <span className="mt-1 inline-block px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-bold">
                          Quedan {servings}
                        </span>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* RIGHT: Desktop Cart */}
      <div className="hidden md:flex w-96 border-l border-slate-200 shrink-0 flex-col">
        {CartPanelContent}
      </div>

      {/* MOBILE: Sticky Bottom Cart Bar */}
      {cart.length > 0 && (
        <div className="md:hidden fixed bottom-14 inset-x-3 z-30">
          <button
            type="button"
            onClick={() => setIsMobileCartOpen(true)}
            className="w-full py-3.5 px-4 rounded-2xl bg-brand-flame-600 text-white shadow-2xl shadow-brand-flame-600/40 flex items-center justify-between font-black text-sm"
          >
            <span className="flex items-center space-x-2">
              <span className="px-2 py-0.5 rounded-lg bg-white/20 text-xs">{totalQty}</span>
              <span>{roundTargetOrder ? `Ronda #${roundTargetOrder.orderNumber}` : 'Ver Comanda'}</span>
            </span>
            <span>
              ${(roundTargetOrder ? subtotalUSD : grandTotalUSD).toFixed(2)} · Bs{' '}
              {toVES(roundTargetOrder ? subtotalUSD : grandTotalUSD).toFixed(0)}
            </span>
          </button>
        </div>
      )}

      {/* MOBILE: Cart Drawer */}
      {isMobileCartOpen && (
        <div className="md:hidden fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex flex-col justify-end">
          <div className="bg-white rounded-t-3xl h-[86vh] flex flex-col overflow-hidden">
            <div className="bg-brand-slate-900 text-white px-4 py-3 flex items-center justify-between">
              <span className="font-black text-sm">Comanda Actual ({totalQty})</span>
              <button type="button" onClick={() => setIsMobileCartOpen(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-hidden">{CartPanelContent}</div>
          </div>
        </div>
      )}

      {/* Modals */}
      <ItemCustomizeModal
        key={customizingItem?.id + '_' + (editingLine?.lineId || 'new')}
        isOpen={Boolean(customizingItem)}
        onClose={() => {
          setCustomizingItem(null);
          setEditingLine(null);
        }}
        item={customizingItem}
        modality={modality}
        editingLine={editingLine}
        onConfirm={handleConfirmCustomized}
      />

      <CheckoutModal
        key={isCheckoutOpen ? 'open_' + (checkoutOverride?.existingOrder.id || 'direct') : 'closed'}
        isOpen={isCheckoutOpen}
        onClose={() => {
          setIsCheckoutOpen(false);
          setCheckoutOverride(null);
        }}
        existingOrder={checkoutOverride?.existingOrder || null}
        modality={checkoutOverride?.existingOrder.modality || modality}
        tableName={
          checkoutOverride?.existingOrder.tableName ||
          (modality === 'comer_aqui' && settings.tablesEnabled ? tableName : undefined)
        }
        customerName={checkoutOverride?.existingOrder.customerName || customerName}
        customerPhone={checkoutOverride?.existingOrder.customerPhone || customerPhone}
        customerAddress={checkoutOverride?.existingOrder.customerAddress || customerAddress}
        driverId={checkoutOverride?.existingOrder.driverId || selectedDriverObj?.id}
        driverName={checkoutOverride?.existingOrder.driverName || selectedDriverObj?.name}
        deliveryFeeUSD={
          checkoutOverride
            ? checkoutOverride.isPartialSplit
              ? 0
              : checkoutOverride.existingOrder.deliveryFeeUSD || 0
            : parsedDeliveryUSD
        }
        items={checkoutOverride ? checkoutOverride.items : cart}
        notes={checkoutOverride?.existingOrder.notes || orderNotes}
        isPartialSplit={checkoutOverride?.isPartialSplit}
        remainingItemsOnOrder={checkoutOverride?.remainingItemsOnOrder}
        onCompleted={() => {
          if (!checkoutOverride) {
            resetCartAndMeta();
          }
        }}
      />

      <OpenOrdersDrawer
        isOpen={isOpenOrdersOpen}
        onClose={() => setIsOpenOrdersOpen(false)}
        onSelectForRound={(ord) => {
          setRoundTargetOrder(ord);
          setCart([]);
        }}
        onPayFullOrder={(ord) => {
          setIsOpenOrdersOpen(false);
          setCheckoutOverride({ existingOrder: ord, items: ord.items });
          setIsCheckoutOpen(true);
        }}
        onPaySplitOrder={(ord, selectedItems, remainingItems) => {
          setIsOpenOrdersOpen(false);
          setCheckoutOverride({
            existingOrder: ord,
            items: selectedItems,
            isPartialSplit: true,
            remainingItemsOnOrder: remainingItems,
          });
          setIsCheckoutOpen(true);
        }}
      />

      <ExpenseQuickModal isOpen={isExpenseOpen} onClose={() => setIsExpenseOpen(false)} />
      <DriversModal isOpen={isDriversOpen} onClose={() => setIsDriversOpen(false)} />
    </div>
  );
};
