import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import {
  Customer,
  Driver,
  Expense,
  ExpenseCategory,
  KitchenStatus,
  Order,
  OrderItemSnapshot,
  OrderModality,
  PaymentSplit,
  SaleTicket,
} from '../types';
import { useAuth } from './AuthContext';
import { useCurrency } from './CurrencyContext';
import { useShift } from './ShiftContext';
import { useMenu } from './MenuContext';
import { usePantry } from './PantryContext';
import { db } from '../services/firebase';
import { foodLocalDb } from '../services/localDatabase';
import { nowTimestamp, toMillis } from '../services/firestoreDates';
import {
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  DocumentData,
} from 'firebase/firestore';

export interface CreateOrderInput {
  modality: OrderModality;
  tableName?: string;
  customerName?: string;
  customerPhone?: string;
  customerAddress?: string;
  driverId?: string;
  driverName?: string;
  deliveryFeeUSD?: number;
  items: OrderItemSnapshot[];
  tipUSD?: number;
  notes?: string;
  source?: 'pos' | 'mesonero' | 'web';
  webOrderId?: string;
  initialPaymentStatus?: 'abierta' | 'pagada';
}

export interface CompleteSaleInput {
  existingOrder?: Order | null;
  modality: OrderModality;
  tableName?: string;
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  customerAddress?: string;
  driverId?: string;
  driverName?: string;
  deliveryFeeUSD?: number;
  items: OrderItemSnapshot[];
  discountUSD?: number;
  tipUSD?: number;
  payments: PaymentSplit[];
  changeUSD?: number;
  changeVES?: number;
  notes?: string;
  isPartialSplit?: boolean;
  remainingItemsOnOrder?: OrderItemSnapshot[];
}

interface OperationsContextType {
  orders: Order[];
  activeShiftOrders: Order[];
  openOrders: Order[];
  sales: SaleTicket[];
  activeShiftSales: SaleTicket[];
  drivers: Driver[];
  expenses: Expense[];
  activeShiftExpenses: Expense[];
  customers: Customer[];
  createOrder: (input: CreateOrderInput) => Promise<Order>;
  addRoundToOrder: (orderId: string, newItems: OrderItemSnapshot[]) => Promise<Order | null>;
  updateOrderKitchenStatus: (orderId: string, status: KitchenStatus) => Promise<void>;
  cancelOpenOrder: (orderId: string) => Promise<void>;
  voidSale: (saleId: string, reason: string) => Promise<void>;
  completeSale: (input: CompleteSaleInput) => Promise<{ sale: SaleTicket; order: Order }>;
  addDriver: (data: Omit<Driver, 'id' | 'createdAt' | 'updatedAt'>) => Promise<Driver>;
  toggleDriverActive: (id: string, active: boolean) => Promise<void>;
  deleteDriver: (id: string) => Promise<void>;
  recordExpense: (input: {
    category: ExpenseCategory;
    description: string;
    amountUSD: number;
    currency: 'USD' | 'VES';
    paymentMethod: string;
    notes?: string;
  }) => Promise<Expense>;
  deleteExpense: (id: string) => Promise<void>;
  addCustomer: (data: {
    name: string;
    phone?: string;
    address?: string;
    deliveryZone?: string;
  }) => Promise<Customer>;
}

const OperationsContext = createContext<OperationsContextType | undefined>(undefined);

function normOrder(id: string, raw: DocumentData): Order {
  return {
    id: raw.id || id,
    orderNumber: Number(raw.orderNumber ?? 1),
    shiftId: raw.shiftId || '',
    modality: raw.modality || 'para_llevar',
    tableName: raw.tableName || undefined,
    customerName: raw.customerName || undefined,
    customerPhone: raw.customerPhone || undefined,
    customerAddress: raw.customerAddress || undefined,
    driverId: raw.driverId || undefined,
    driverName: raw.driverName || undefined,
    deliveryFeeUSD: raw.deliveryFeeUSD !== undefined ? Number(raw.deliveryFeeUSD) : 0,
    deliveryFeeVES: raw.deliveryFeeVES !== undefined ? Number(raw.deliveryFeeVES) : 0,
    items: Array.isArray(raw.items) ? raw.items : [],
    subtotalUSD: Number(raw.subtotalUSD ?? 0),
    tipUSD: raw.tipUSD !== undefined ? Number(raw.tipUSD) : 0,
    totalUSD: Number(raw.totalUSD ?? 0),
    exchangeRate: raw.exchangeRate ? Number(raw.exchangeRate) : undefined,
    kitchenStatus: raw.kitchenStatus || 'pendiente',
    paymentStatus: raw.paymentStatus || 'abierta',
    source: raw.source || 'pos',
    webOrderId: raw.webOrderId || undefined,
    saleIds: Array.isArray(raw.saleIds) ? raw.saleIds : [],
    notes: raw.notes || undefined,
    createdByUid: raw.createdByUid || '',
    createdByName: raw.createdByName || undefined,
    createdByRole: raw.createdByRole || undefined,
    createdAt: toMillis(raw.createdAt) || Date.now(),
    kitchenUpdatedAt: toMillis(raw.kitchenUpdatedAt),
    updatedAt: toMillis(raw.updatedAt),
  };
}

function normSale(id: string, raw: DocumentData): SaleTicket {
  return {
    id: raw.id || id,
    ticketNumber: Number(raw.ticketNumber ?? 1),
    shiftId: raw.shiftId || '',
    orderId: raw.orderId || undefined,
    modality: raw.modality || 'para_llevar',
    items: Array.isArray(raw.items) ? raw.items : [],
    subtotalUSD: Number(raw.subtotalUSD ?? 0),
    discountUSD: raw.discountUSD !== undefined ? Number(raw.discountUSD) : 0,
    tipUSD: raw.tipUSD !== undefined ? Number(raw.tipUSD) : 0,
    deliveryFeeUSD: raw.deliveryFeeUSD !== undefined ? Number(raw.deliveryFeeUSD) : 0,
    deliveryFeeVES: raw.deliveryFeeVES !== undefined ? Number(raw.deliveryFeeVES) : 0,
    totalUSD: Number(raw.totalUSD ?? 0),
    totalVES: raw.totalVES !== undefined ? Number(raw.totalVES) : 0,
    totalCostUSD: raw.totalCostUSD !== undefined ? Number(raw.totalCostUSD) : 0,
    exchangeRate: Number(raw.exchangeRate ?? 1),
    payments: Array.isArray(raw.payments) ? raw.payments : [],
    paymentVerified: raw.paymentVerified !== false,
    changeUSD: raw.changeUSD !== undefined ? Number(raw.changeUSD) : 0,
    changeVES: raw.changeVES !== undefined ? Number(raw.changeVES) : 0,
    status: raw.status === 'anulada' ? 'anulada' : 'completada',
    voidReason: raw.voidReason || undefined,
    voidedByUid: raw.voidedByUid || undefined,
    voidedAt: toMillis(raw.voidedAt),
    driverId: raw.driverId || undefined,
    driverName: raw.driverName || undefined,
    customerId: raw.customerId || undefined,
    customerName: raw.customerName || undefined,
    customerPhone: raw.customerPhone || undefined,
    tableName: raw.tableName || undefined,
    cashierUid: raw.cashierUid || '',
    cashierName: raw.cashierName || undefined,
    notes: raw.notes || undefined,
    timestamp: toMillis(raw.timestamp) || Date.now(),
    updatedAt: toMillis(raw.updatedAt),
  };
}

function normDriver(id: string, raw: DocumentData): Driver {
  return {
    id: raw.id || id,
    name: raw.name || 'Motorizado',
    phone: raw.phone || undefined,
    whatsapp: raw.whatsapp || undefined,
    plate: raw.plate || undefined,
    type: raw.type === 'propio' ? 'propio' : 'aliado',
    notes: raw.notes || undefined,
    active: raw.active !== false,
    createdAt: toMillis(raw.createdAt),
    updatedAt: toMillis(raw.updatedAt),
  };
}

function normExpense(id: string, raw: DocumentData): Expense {
  return {
    id: raw.id || id,
    shiftId: raw.shiftId || undefined,
    category: raw.category || 'otro',
    description: raw.description || 'Gasto',
    amountUSD: Number(raw.amountUSD ?? 0),
    amountVES: raw.amountVES !== undefined ? Number(raw.amountVES) : 0,
    currency: raw.currency === 'VES' ? 'VES' : 'USD',
    paymentMethod: raw.paymentMethod || 'usd_cash',
    exchangeRate: raw.exchangeRate ? Number(raw.exchangeRate) : undefined,
    createdByUid: raw.createdByUid || '',
    createdByName: raw.createdByName || undefined,
    notes: raw.notes || undefined,
    timestamp: toMillis(raw.timestamp) || Date.now(),
    updatedAt: toMillis(raw.updatedAt),
  };
}

function normCustomer(id: string, raw: DocumentData): Customer {
  return {
    id: raw.id || id,
    name: raw.name || 'Cliente',
    phone: raw.phone || undefined,
    whatsapp: raw.whatsapp || undefined,
    address: raw.address || undefined,
    reference: raw.reference || undefined,
    deliveryZone: raw.deliveryZone || undefined,
    balanceUSD: Number(raw.balanceUSD ?? 0),
    creditLimitUSD: raw.creditLimitUSD !== undefined ? Number(raw.creditLimitUSD) : 0,
    notes: raw.notes || undefined,
    active: raw.active !== false,
    createdAt: toMillis(raw.createdAt),
    updatedAt: toMillis(raw.updatedAt),
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export const OperationsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { tenant, user, userRole, isOwner, isCashier, isKitchen } = useAuth();
  const { effectiveRate, toVES } = useCurrency();
  const { activeShift } = useShift();
  const { menuItems, extras } = useMenu();
  const { adjustStock } = usePantry();

  const [orders, setOrders] = useState<Order[]>(() => foodLocalDb.getOrders());
  const [sales, setSales] = useState<SaleTicket[]>(() => foodLocalDb.getSales());
  const [drivers, setDrivers] = useState<Driver[]>(() => foodLocalDb.getDrivers());
  const [expenses, setExpenses] = useState<Expense[]>(() => foodLocalDb.getExpenses());
  const [customers, setCustomers] = useState<Customer[]>(() => foodLocalDb.getCustomers());

  useEffect(() => {
    if (!tenant?.id || user?.isDemo || !db) return;

    const unsubs: (() => void)[] = [];

    // Orders: todos los roles (incluyendo cocina KDS y mesonero)
    unsubs.push(
      onSnapshot(
        collection(db, 'tenants', tenant.id, 'orders'),
        (snap) => {
          const list: Order[] = [];
          snap.forEach((d) => list.push(normOrder(d.id, d.data())));
          list.sort((a, b) => b.createdAt - a.createdAt);
          setOrders(list);
          foodLocalDb.saveOrders(list);
        },
        (err) => console.warn('[Ops] Error sincronizando órdenes:', err)
      )
    );

    if (!isKitchen) {
      unsubs.push(
        onSnapshot(
          collection(db, 'tenants', tenant.id, 'drivers'),
          (snap) => {
            const list: Driver[] = [];
            snap.forEach((d) => list.push(normDriver(d.id, d.data())));
            list.sort((a, b) => a.name.localeCompare(b.name));
            setDrivers(list);
            foodLocalDb.saveDrivers(list);
          },
          (err) => console.warn('[Ops] Error sincronizando motorizados:', err)
        )
      );
    }

    if (isOwner || isCashier) {
      unsubs.push(
        onSnapshot(
          collection(db, 'tenants', tenant.id, 'sales'),
          (snap) => {
            const list: SaleTicket[] = [];
            snap.forEach((d) => list.push(normSale(d.id, d.data())));
            list.sort((a, b) => b.timestamp - a.timestamp);
            setSales(list);
            foodLocalDb.saveSales(list);
          },
          (err) => console.warn('[Ops] Error sincronizando ventas:', err)
        )
      );

      unsubs.push(
        onSnapshot(
          collection(db, 'tenants', tenant.id, 'expenses'),
          (snap) => {
            const list: Expense[] = [];
            snap.forEach((d) => list.push(normExpense(d.id, d.data())));
            list.sort((a, b) => b.timestamp - a.timestamp);
            setExpenses(list);
            foodLocalDb.saveExpenses(list);
          },
          (err) => console.warn('[Ops] Error sincronizando gastos:', err)
        )
      );

      unsubs.push(
        onSnapshot(
          collection(db, 'tenants', tenant.id, 'customers'),
          (snap) => {
            const list: Customer[] = [];
            snap.forEach((d) => list.push(normCustomer(d.id, d.data())));
            list.sort((a, b) => a.name.localeCompare(b.name));
            setCustomers(list);
            foodLocalDb.saveCustomers(list);
          },
          (err) => console.warn('[Ops] Error sincronizando clientes:', err)
        )
      );
    }

    return () => unsubs.forEach((u) => u());
  }, [tenant?.id, user?.isDemo, isOwner, isCashier, isKitchen]);

  const activeShiftOrders = useMemo(
    () => (activeShift ? orders.filter((o) => o.shiftId === activeShift.id) : []),
    [orders, activeShift]
  );

  const openOrders = useMemo(
    () =>
      activeShiftOrders.filter(
        (o) => o.paymentStatus === 'abierta' || o.paymentStatus === 'parcial'
      ),
    [activeShiftOrders]
  );

  const activeShiftSales = useMemo(
    () =>
      activeShift
        ? sales.filter((s) => s.shiftId === activeShift.id && s.status === 'completada')
        : [],
    [sales, activeShift]
  );

  const activeShiftExpenses = useMemo(
    () => (activeShift ? expenses.filter((e) => e.shiftId === activeShift.id) : []),
    [expenses, activeShift]
  );

  // Descuento automático de Despensa por receta, empaques (solo Llevar/Delivery) y extras
  const deductPantryForItems = useCallback(
    async (items: OrderItemSnapshot[], modality: OrderModality) => {
      const deltas = new Map<string, number>();
      const addDelta = (ingId: string | undefined, qty: number) => {
        if (!ingId || qty <= 0) return;
        deltas.set(ingId, (deltas.get(ingId) || 0) + qty);
      };

      const processMenuItem = (menuItemId: string, qty: number) => {
        const mi = menuItems.find((m) => m.id === menuItemId);
        if (!mi) return;

        if (mi.itemType === 'direct_sale') {
          addDelta(mi.directIngredientId, qty);
        } else if (mi.itemType === 'prepared') {
          (mi.recipe || []).forEach((r) => addDelta(r.ingredientId, r.qty * qty));
          if (modality === 'para_llevar' || modality === 'delivery') {
            (mi.packagingRecipe || []).forEach((p) => addDelta(p.ingredientId, p.qty * qty));
          }
        } else if (mi.itemType === 'combo') {
          (mi.comboItems || []).forEach((c) => processMenuItem(c.menuItemId, c.qty * qty));
          if (modality === 'para_llevar' || modality === 'delivery') {
            (mi.packagingRecipe || []).forEach((p) => addDelta(p.ingredientId, p.qty * qty));
          }
        }
      };

      for (const line of items) {
        processMenuItem(line.menuItemId, line.quantity);
        for (const exSnap of line.extras) {
          const exDef = extras.find((e) => e.id === exSnap.extraId);
          if (exDef?.ingredientId) {
            addDelta(exDef.ingredientId, (exDef.ingredientQty || 1) * line.quantity);
          }
        }
      }

      for (const [ingId, usedQty] of deltas.entries()) {
        await adjustStock(ingId, -usedQty);
      }
    },
    [menuItems, extras, adjustStock]
  );

  const getNextOrderNumber = useCallback((): number => {
    const maxInShift = activeShiftOrders.reduce((max, o) => Math.max(max, o.orderNumber), 0);
    return maxInShift + 1;
  }, [activeShiftOrders]);

  const getNextTicketNumber = useCallback((): number => {
    const maxTicket = sales.reduce((max, s) => Math.max(max, s.ticketNumber), 0);
    return maxTicket + 1;
  }, [sales]);

  const createOrder = async (input: CreateOrderInput): Promise<Order> => {
    if (!user || !tenant) throw new Error('Sesión requerida.');
    if (!activeShift) throw new Error('Debes abrir un turno antes de tomar pedidos.');

    const now = Date.now();
    const id = 'ord_' + now.toString(36) + '_' + Math.random().toString(36).substring(2, 6);
    const orderNumber = getNextOrderNumber();
    const subtotalUSD = round2(input.items.reduce((s, i) => s + i.lineTotalUSD, 0));
    const deliveryFeeUSD = round2(Math.max(0, input.deliveryFeeUSD || 0));
    const deliveryFeeVES = toVES(deliveryFeeUSD);
    const tipUSD = round2(Math.max(0, input.tipUSD || 0));
    const totalUSD = round2(subtotalUSD + deliveryFeeUSD + tipUSD);
    const paymentStatus =
      userRole === 'mesonero' ? 'abierta' : input.initialPaymentStatus || 'abierta';
    const createdByRole: 'owner' | 'cajero' | 'mesonero' =
      userRole === 'mesonero' ? 'mesonero' : userRole === 'cajero' ? 'cajero' : 'owner';

    const order: Order = {
      id,
      orderNumber,
      shiftId: activeShift.id,
      modality: input.modality,
      tableName: input.tableName?.trim() || undefined,
      customerName: input.customerName?.trim() || undefined,
      customerPhone: input.customerPhone?.trim() || undefined,
      customerAddress: input.customerAddress?.trim() || undefined,
      driverId: input.driverId || undefined,
      driverName: input.driverName || undefined,
      deliveryFeeUSD,
      deliveryFeeVES,
      items: input.items.map((i) => ({ ...i, sentToKitchen: true })),
      subtotalUSD,
      tipUSD,
      totalUSD,
      exchangeRate: effectiveRate,
      kitchenStatus: 'pendiente',
      paymentStatus,
      source: input.source || (userRole === 'mesonero' ? 'mesonero' : 'pos'),
      webOrderId: input.webOrderId || undefined,
      saleIds: [],
      notes: input.notes?.trim() || undefined,
      createdByUid: user.uid,
      createdByName: user.name,
      createdByRole,
      createdAt: now,
      kitchenUpdatedAt: now,
      updatedAt: now,
    };

    const next = [order, ...orders];
    setOrders(next);
    foodLocalDb.saveOrders(next);

    if (db && !user.isDemo) {
      const payload: Record<string, unknown> = {
        id,
        orderNumber,
        shiftId: activeShift.id,
        modality: order.modality,
        deliveryFeeUSD,
        deliveryFeeVES,
        items: order.items,
        subtotalUSD,
        tipUSD,
        totalUSD,
        exchangeRate: Math.max(0.0001, effectiveRate),
        kitchenStatus: 'pendiente',
        paymentStatus,
        source: order.source,
        saleIds: [],
        createdByUid: user.uid,
        createdByName: user.name.slice(0, 100),
        createdByRole,
        createdAt: nowTimestamp(),
        kitchenUpdatedAt: nowTimestamp(),
        updatedAt: nowTimestamp(),
      };
      if (order.tableName) payload.tableName = order.tableName.slice(0, 40);
      if (order.customerName) payload.customerName = order.customerName.slice(0, 100);
      if (order.customerPhone) payload.customerPhone = order.customerPhone.slice(0, 30);
      if (order.customerAddress) payload.customerAddress = order.customerAddress.slice(0, 250);
      if (order.driverId) payload.driverId = order.driverId;
      if (order.driverName) payload.driverName = order.driverName.slice(0, 80);
      if (order.webOrderId) payload.webOrderId = order.webOrderId;
      if (order.notes) payload.notes = order.notes.slice(0, 300);

      await setDoc(doc(db, 'tenants', tenant.id, 'orders', id), payload);
    }

    return order;
  };

  const addRoundToOrder = async (
    orderId: string,
    newItems: OrderItemSnapshot[]
  ): Promise<Order | null> => {
    const existing = orders.find((o) => o.id === orderId);
    if (!existing || !tenant || !user || newItems.length === 0) return null;

    const mergedItems = [
      ...existing.items,
      ...newItems.map((i) => ({ ...i, sentToKitchen: true })),
    ].slice(0, 60);
    const subtotalUSD = round2(mergedItems.reduce((s, i) => s + i.lineTotalUSD, 0));
    const totalUSD = round2(
      subtotalUSD + (existing.deliveryFeeUSD || 0) + (existing.tipUSD || 0)
    );

    const updated: Order = {
      ...existing,
      items: mergedItems,
      subtotalUSD,
      totalUSD,
      kitchenStatus: 'pendiente',
      kitchenUpdatedAt: Date.now(),
      updatedAt: Date.now(),
    };

    const next = orders.map((o) => (o.id === orderId ? updated : o));
    setOrders(next);
    foodLocalDb.saveOrders(next);

    if (db && !user.isDemo) {
      await updateDoc(doc(db, 'tenants', tenant.id, 'orders', orderId), {
        items: mergedItems,
        subtotalUSD,
        totalUSD,
        kitchenStatus: 'pendiente',
        kitchenUpdatedAt: nowTimestamp(),
        updatedAt: nowTimestamp(),
      });
    }

    return updated;
  };

  const updateOrderKitchenStatus = async (orderId: string, status: KitchenStatus) => {
    if (!tenant || !user) return;
    const now = Date.now();
    const next = orders.map((o) =>
      o.id === orderId ? { ...o, kitchenStatus: status, kitchenUpdatedAt: now, updatedAt: now } : o
    );
    setOrders(next);
    foodLocalDb.saveOrders(next);

    if (db && !user.isDemo) {
      await updateDoc(doc(db, 'tenants', tenant.id, 'orders', orderId), {
        kitchenStatus: status,
        kitchenUpdatedAt: nowTimestamp(),
        updatedAt: nowTimestamp(),
      });
    }
  };

  const cancelOpenOrder = async (orderId: string) => {
    if (!tenant || !user) return;
    const now = Date.now();
    const next = orders.map((o) =>
      o.id === orderId ? { ...o, paymentStatus: 'anulada' as const, updatedAt: now } : o
    );
    setOrders(next);
    foodLocalDb.saveOrders(next);

    if (db && !user.isDemo) {
      await updateDoc(doc(db, 'tenants', tenant.id, 'orders', orderId), {
        paymentStatus: 'anulada',
        updatedAt: nowTimestamp(),
      });
    }
  };

  const voidSale = async (saleId: string, reason: string) => {
    if (!tenant || !user || !isOwner) return;
    const now = Date.now();
    const cleanReason = reason.trim().slice(0, 200) || 'Anulado por el dueño';

    const nextSales = sales.map((s) =>
      s.id === saleId
        ? {
            ...s,
            status: 'anulada' as const,
            voidReason: cleanReason,
            voidedByUid: user.uid,
            voidedAt: now,
            updatedAt: now,
          }
        : s
    );
    setSales(nextSales);
    foodLocalDb.saveSales(nextSales);

    if (db && !user.isDemo) {
      await updateDoc(doc(db, 'tenants', tenant.id, 'sales', saleId), {
        status: 'anulada',
        voidReason: cleanReason,
        voidedByUid: user.uid,
        voidedAt: nowTimestamp(),
        updatedAt: nowTimestamp(),
      });
    }
  };

  const completeSale = async (
    input: CompleteSaleInput
  ): Promise<{ sale: SaleTicket; order: Order }> => {
    if (!user || !tenant) throw new Error('Sesión requerida.');
    if (!activeShift) throw new Error('Debes abrir un turno para cobrar.');

    // 1. Si no existía orden previa (prepago rápido), crearla directo como pagada -> va a Cocina (KDS)
    let order = input.existingOrder || null;
    if (!order) {
      order = await createOrder({
        modality: input.modality,
        tableName: input.tableName,
        customerName: input.customerName,
        customerPhone: input.customerPhone,
        customerAddress: input.customerAddress,
        driverId: input.driverId,
        driverName: input.driverName,
        deliveryFeeUSD: input.deliveryFeeUSD,
        items: input.items,
        tipUSD: input.tipUSD,
        notes: input.notes,
        source: 'pos',
        initialPaymentStatus: 'pagada',
      });
    }

    // 2. Calcular totales y costos congelados del ticket
    const subtotalUSD = round2(input.items.reduce((s, i) => s + i.lineTotalUSD, 0));
    const discountUSD = round2(Math.max(0, input.discountUSD || 0));
    const tipUSD = round2(Math.max(0, input.tipUSD || 0));
    const deliveryFeeUSD = round2(Math.max(0, input.deliveryFeeUSD || 0));
    const deliveryFeeVES = toVES(deliveryFeeUSD);
    const totalUSD = round2(Math.max(0, subtotalUSD - discountUSD + tipUSD + deliveryFeeUSD));
    const totalVES = toVES(totalUSD);
    const totalCostUSD = round2(
      input.items.reduce((s, it) => {
        const extrasCost = it.extras.reduce((es, e) => es + e.costUSD, 0);
        return s + (it.unitCostUSD + extrasCost) * it.quantity;
      }, 0)
    );

    const now = Date.now();
    const saleId = 'sale_' + now.toString(36) + '_' + Math.random().toString(36).substring(2, 6);
    const ticketNumber = getNextTicketNumber();
    const paymentVerified = input.payments.every((p) => p.verified !== false);

    const sale: SaleTicket = {
      id: saleId,
      ticketNumber,
      shiftId: activeShift.id,
      orderId: order.id,
      modality: input.modality,
      items: input.items,
      subtotalUSD,
      discountUSD,
      tipUSD,
      deliveryFeeUSD,
      deliveryFeeVES,
      totalUSD,
      totalVES,
      totalCostUSD,
      exchangeRate: effectiveRate,
      payments: input.payments,
      paymentVerified,
      changeUSD: round2(Math.max(0, input.changeUSD || 0)),
      changeVES: round2(Math.max(0, input.changeVES || 0)),
      status: 'completada',
      driverId: input.driverId || order.driverId,
      driverName: input.driverName || order.driverName,
      customerId: input.customerId,
      customerName: input.customerName || order.customerName,
      customerPhone: input.customerPhone || order.customerPhone,
      tableName: input.tableName || order.tableName,
      cashierUid: user.uid,
      cashierName: user.name,
      notes: input.notes,
      timestamp: now,
      updatedAt: now,
    };

    const nextSales = [sale, ...sales];
    setSales(nextSales);
    foodLocalDb.saveSales(nextSales);

    if (db && !user.isDemo) {
      const salePayload: Record<string, unknown> = {
        id: saleId,
        ticketNumber,
        shiftId: activeShift.id,
        orderId: order.id,
        modality: sale.modality,
        items: sale.items,
        subtotalUSD,
        discountUSD,
        tipUSD,
        deliveryFeeUSD,
        deliveryFeeVES,
        totalUSD,
        totalVES,
        totalCostUSD,
        exchangeRate: Math.max(0.0001, effectiveRate),
        payments: sale.payments,
        paymentVerified,
        changeUSD: sale.changeUSD || 0,
        changeVES: sale.changeVES || 0,
        status: 'completada',
        cashierUid: user.uid,
        cashierName: user.name.slice(0, 100),
        timestamp: nowTimestamp(),
        updatedAt: nowTimestamp(),
      };
      if (sale.driverId) salePayload.driverId = sale.driverId;
      if (sale.driverName) salePayload.driverName = sale.driverName.slice(0, 80);
      if (sale.customerId) salePayload.customerId = sale.customerId;
      if (sale.customerName) salePayload.customerName = sale.customerName.slice(0, 100);
      if (sale.customerPhone) salePayload.customerPhone = sale.customerPhone.slice(0, 30);
      if (sale.tableName) salePayload.tableName = sale.tableName.slice(0, 40);
      if (sale.notes) salePayload.notes = sale.notes.slice(0, 300);

      await setDoc(doc(db, 'tenants', tenant.id, 'sales', saleId), salePayload);
    }

    // 3. Actualizar la Order existente (si era cuenta abierta o división parcial)
    if (input.existingOrder) {
      const nextSaleIds = [...(order.saleIds || []), saleId].slice(0, 20);
      const isPartial =
        Boolean(input.isPartialSplit) &&
        Array.isArray(input.remainingItemsOnOrder) &&
        input.remainingItemsOnOrder.length > 0;

      const updatedItems = isPartial ? input.remainingItemsOnOrder! : order.items;
      const updatedSub = round2(updatedItems.reduce((s, i) => s + i.lineTotalUSD, 0));
      const updatedTotal = round2(
        updatedSub + (order.deliveryFeeUSD || 0) + (order.tipUSD || 0)
      );
      const nextPaymentStatus: Order['paymentStatus'] = isPartial ? 'parcial' : 'pagada';

      const updatedOrder: Order = {
        ...order,
        items: updatedItems,
        subtotalUSD: updatedSub,
        totalUSD: updatedTotal,
        paymentStatus: nextPaymentStatus,
        saleIds: nextSaleIds,
        updatedAt: now,
      };
      order = updatedOrder;

      setOrders((prev) => {
        const mapped = prev.map((o) => (o.id === updatedOrder.id ? updatedOrder : o));
        foodLocalDb.saveOrders(mapped);
        return mapped;
      });

      if (db && !user.isDemo) {
        await updateDoc(doc(db, 'tenants', tenant.id, 'orders', updatedOrder.id), {
          items: updatedItems,
          subtotalUSD: updatedSub,
          totalUSD: updatedTotal,
          paymentStatus: nextPaymentStatus,
          saleIds: nextSaleIds,
          updatedAt: nowTimestamp(),
        });
      }
    }

    // 4. Descontar Despensa (receta, empaque si es Llevar/Delivery y extras)
    await deductPantryForItems(input.items, input.modality);

    // 5. Si incluye Fiado o Cashea con cliente, registrar cargo en credit_tx + actualizar saldo
    const creditPayments = input.payments.filter(
      (p) => (p.method === 'fiado' || p.method === 'cashea') && p.amountUSD > 0
    );
    if (creditPayments.length > 0 && input.customerId) {
      const cust = customers.find((c) => c.id === input.customerId);
      let runningBalance = cust?.balanceUSD || 0;
      for (const cp of creditPayments) {
        runningBalance = round2(runningBalance + cp.amountUSD);
        const txId = 'ctx_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 5);
        if (db && !user.isDemo) {
          await setDoc(doc(db, 'tenants', tenant.id, 'credit_tx', txId), {
            id: txId,
            customerId: input.customerId,
            customerName: (input.customerName || cust?.name || 'Cliente').slice(0, 100),
            shiftId: activeShift.id,
            saleId,
            type: cp.method === 'cashea' ? 'cargo_cashea' : 'cargo_fiado',
            amountUSD: cp.amountUSD,
            amountVES: cp.amountVES,
            exchangeRate: Math.max(0.0001, effectiveRate),
            paymentMethod: cp.method,
            balanceAfterUSD: runningBalance,
            createdByUid: user.uid,
            createdByName: user.name.slice(0, 100),
            timestamp: nowTimestamp(),
          });
          await updateDoc(doc(db, 'tenants', tenant.id, 'customers', input.customerId), {
            balanceUSD: runningBalance,
            updatedAt: nowTimestamp(),
          });
        }
      }
    }

    return { sale, order };
  };

  const addDriver = async (
    data: Omit<Driver, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<Driver> => {
    const now = Date.now();
    const id = 'drv_' + now.toString(36) + '_' + Math.random().toString(36).substring(2, 5);
    const created: Driver = {
      ...data,
      id,
      active: true,
      createdAt: now,
      updatedAt: now,
    };

    const next = [...drivers, created].sort((a, b) => a.name.localeCompare(b.name));
    setDrivers(next);
    foodLocalDb.saveDrivers(next);

    if (db && tenant?.id && !user?.isDemo) {
      const payload: Record<string, unknown> = {
        id,
        name: created.name.trim().slice(0, 80),
        type: created.type || 'aliado',
        active: true,
        createdAt: nowTimestamp(),
        updatedAt: nowTimestamp(),
      };
      if (created.phone?.trim()) payload.phone = created.phone.trim().slice(0, 30);
      if (created.whatsapp?.trim()) payload.whatsapp = created.whatsapp.trim().slice(0, 30);
      if (created.plate?.trim()) payload.plate = created.plate.trim().slice(0, 30);
      if (created.notes?.trim()) payload.notes = created.notes.trim().slice(0, 250);
      await setDoc(doc(db, 'tenants', tenant.id, 'drivers', id), payload);
    }

    return created;
  };

  const toggleDriverActive = async (id: string, active: boolean) => {
    const next = drivers.map((d) => (d.id === id ? { ...d, active, updatedAt: Date.now() } : d));
    setDrivers(next);
    foodLocalDb.saveDrivers(next);
    if (db && tenant?.id && !user?.isDemo) {
      await updateDoc(doc(db, 'tenants', tenant.id, 'drivers', id), {
        active,
        updatedAt: nowTimestamp(),
      });
    }
  };

  const deleteDriver = async (id: string) => {
    const next = drivers.filter((d) => d.id !== id);
    setDrivers(next);
    foodLocalDb.saveDrivers(next);
    if (db && tenant?.id && !user?.isDemo) {
      await deleteDoc(doc(db, 'tenants', tenant.id, 'drivers', id));
    }
  };

  const recordExpense = async (input: {
    category: ExpenseCategory;
    description: string;
    amountUSD: number;
    currency: 'USD' | 'VES';
    paymentMethod: string;
    notes?: string;
  }): Promise<Expense> => {
    if (!user || !tenant) throw new Error('Sesión requerida.');
    const now = Date.now();
    const id = 'exp_' + now.toString(36) + '_' + Math.random().toString(36).substring(2, 5);
    const amountUSD = round2(Math.max(0, input.amountUSD));
    const amountVES = toVES(amountUSD);

    const created: Expense = {
      id,
      shiftId: activeShift?.id,
      category: input.category,
      description: input.description.trim(),
      amountUSD,
      amountVES,
      currency: input.currency,
      paymentMethod: input.paymentMethod,
      exchangeRate: effectiveRate,
      createdByUid: user.uid,
      createdByName: user.name,
      notes: input.notes?.trim() || undefined,
      timestamp: now,
      updatedAt: now,
    };

    const next = [created, ...expenses];
    setExpenses(next);
    foodLocalDb.saveExpenses(next);

    if (db && !user.isDemo) {
      const payload: Record<string, unknown> = {
        id,
        category: created.category,
        description: created.description.slice(0, 200),
        amountUSD,
        amountVES,
        currency: created.currency,
        paymentMethod: created.paymentMethod.slice(0, 40),
        exchangeRate: Math.max(0.0001, effectiveRate),
        createdByUid: user.uid,
        createdByName: user.name.slice(0, 100),
        timestamp: nowTimestamp(),
        updatedAt: nowTimestamp(),
      };
      if (created.shiftId) payload.shiftId = created.shiftId;
      if (created.notes) payload.notes = created.notes.slice(0, 300);

      await setDoc(doc(db, 'tenants', tenant.id, 'expenses', id), payload);
    }

    return created;
  };

  const deleteExpense = async (id: string) => {
    const next = expenses.filter((e) => e.id !== id);
    setExpenses(next);
    foodLocalDb.saveExpenses(next);
    if (db && tenant?.id && !user?.isDemo) {
      await deleteDoc(doc(db, 'tenants', tenant.id, 'expenses', id));
    }
  };

  const addCustomer = async (data: {
    name: string;
    phone?: string;
    address?: string;
    deliveryZone?: string;
  }): Promise<Customer> => {
    const now = Date.now();
    const id = 'cust_' + now.toString(36) + '_' + Math.random().toString(36).substring(2, 5);
    const created: Customer = {
      id,
      name: data.name.trim(),
      phone: data.phone?.trim() || undefined,
      whatsapp: data.phone?.trim() || undefined,
      address: data.address?.trim() || undefined,
      deliveryZone: data.deliveryZone || undefined,
      balanceUSD: 0,
      creditLimitUSD: 0,
      active: true,
      createdAt: now,
      updatedAt: now,
    };

    const next = [...customers, created].sort((a, b) => a.name.localeCompare(b.name));
    setCustomers(next);
    foodLocalDb.saveCustomers(next);

    if (db && tenant?.id && !user?.isDemo) {
      const payload: Record<string, unknown> = {
        id,
        name: created.name.slice(0, 100),
        balanceUSD: 0,
        active: true,
        createdAt: nowTimestamp(),
        updatedAt: nowTimestamp(),
      };
      if (created.phone) payload.phone = created.phone.slice(0, 30);
      if (created.whatsapp) payload.whatsapp = created.whatsapp.slice(0, 30);
      if (created.address) payload.address = created.address.slice(0, 250);
      if (created.deliveryZone) payload.deliveryZone = created.deliveryZone.slice(0, 80);

      await setDoc(doc(db, 'tenants', tenant.id, 'customers', id), payload);
    }

    return created;
  };

  return (
    <OperationsContext.Provider
      value={{
        orders,
        activeShiftOrders,
        openOrders,
        sales,
        activeShiftSales,
        drivers,
        expenses,
        activeShiftExpenses,
        customers,
        createOrder,
        addRoundToOrder,
        updateOrderKitchenStatus,
        cancelOpenOrder,
        voidSale,
        completeSale,
        addDriver,
        toggleDriverActive,
        deleteDriver,
        recordExpense,
        deleteExpense,
        addCustomer,
      }}
    >
      {children}
    </OperationsContext.Provider>
  );
};

export const useOperations = () => {
  const ctx = useContext(OperationsContext);
  if (!ctx) throw new Error('useOperations debe usarse dentro de OperationsProvider');
  return ctx;
};
