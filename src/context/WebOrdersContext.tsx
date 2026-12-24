import React, { createContext, useContext, useState, useEffect, useMemo, useRef } from 'react';
import { Order, WebOrder } from '../types';
import { useAuth } from './AuthContext';
import { useOperations } from './OperationsContext';
import { db } from '../services/firebase';
import { nowTimestamp, toMillis } from '../services/firestoreDates';
import {
  collection,
  doc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  DocumentData,
} from 'firebase/firestore';

interface WebOrdersContextType {
  webOrders: WebOrder[];
  pendingWebOrders: WebOrder[];
  acceptWebOrder: (webOrder: WebOrder) => Promise<Order>;
  rejectWebOrder: (webOrderId: string, reason?: string) => Promise<void>;
  deleteWebOrder: (webOrderId: string) => Promise<void>;
}

const WebOrdersContext = createContext<WebOrdersContextType | undefined>(undefined);

function normWebOrder(id: string, raw: DocumentData): WebOrder {
  return {
    id: raw.id || id,
    tenantId: raw.tenantId || '',
    customerName: raw.customerName || 'Cliente Web',
    customerPhone: raw.customerPhone || '',
    customerAddress: raw.customerAddress || undefined,
    deliveryZone: raw.deliveryZone || undefined,
    modality: raw.modality === 'delivery' ? 'delivery' : 'para_llevar',
    paymentMethod: raw.paymentMethod || 'pago_movil',
    paymentRef: raw.paymentRef || undefined,
    items: Array.isArray(raw.items) ? raw.items : [],
    subtotalUSD: Number(raw.subtotalUSD ?? 0),
    deliveryFeeUSD: Number(raw.deliveryFeeUSD ?? 0),
    totalUSD: Number(raw.totalUSD ?? 0),
    totalVES: raw.totalVES !== undefined ? Number(raw.totalVES) : 0,
    exchangeRate: raw.exchangeRate ? Number(raw.exchangeRate) : undefined,
    notes: raw.notes || undefined,
    status: raw.status === 'aceptado' ? 'aceptado' : raw.status === 'rechazado' ? 'rechazado' : 'pendiente',
    acceptedOrderId: raw.acceptedOrderId || undefined,
    processedByUid: raw.processedByUid || undefined,
    processedByName: raw.processedByName || undefined,
    rejectionReason: raw.rejectionReason || undefined,
    createdAt: toMillis(raw.createdAt) || Date.now(),
    updatedAt: toMillis(raw.updatedAt),
  };
}

function playWebOrderChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    [587.33, 783.99, 1046.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.12);
      gain.gain.setValueAtTime(0.16, ctx.currentTime + idx * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.12 + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.12);
      osc.stop(ctx.currentTime + idx * 0.12 + 0.25);
    });
  } catch {
    // Autoplay policy safe
  }
}

export const WebOrdersProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { tenant, user, isOwner, isCashier } = useAuth();
  const { createOrder } = useOperations();
  const [webOrders, setWebOrders] = useState<WebOrder[]>([]);
  const prevPendingIdsRef = useRef<Set<string> | null>(null);

  useEffect(() => {
    if (!tenant?.id || user?.isDemo || !db || (!isOwner && !isCashier)) {
      setWebOrders([]);
      return;
    }

    const colRef = collection(db, 'tenants', tenant.id, 'web_orders');
    const unsub = onSnapshot(
      colRef,
      (snap) => {
        const list: WebOrder[] = [];
        snap.forEach((d) => list.push(normWebOrder(d.id, d.data())));
        list.sort((a, b) => b.createdAt - a.createdAt);
        setWebOrders(list);

        const curPending = new Set(list.filter((w) => w.status === 'pendiente').map((w) => w.id));
        if (prevPendingIdsRef.current !== null) {
          let hasNew = false;
          curPending.forEach((id) => {
            if (!prevPendingIdsRef.current?.has(id)) hasNew = true;
          });
          if (hasNew) playWebOrderChime();
        }
        prevPendingIdsRef.current = curPending;
      },
      (err) => console.warn('[WebOrders] Error escuchando pedidos web:', err)
    );

    return () => unsub();
  }, [tenant?.id, user?.isDemo, isOwner, isCashier]);

  const pendingWebOrders = useMemo(
    () => webOrders.filter((w) => w.status === 'pendiente'),
    [webOrders]
  );

  const acceptWebOrder = async (webOrder: WebOrder): Promise<Order> => {
    if (!tenant || !user) throw new Error('Sesión requerida.');

    // 1. Crear comanda real en el turno activo -> entra directo a Cocina (KDS) y Cuentas Abiertas
    const createdOrder = await createOrder({
      modality: webOrder.modality,
      customerName: webOrder.customerName,
      customerPhone: webOrder.customerPhone,
      customerAddress: webOrder.customerAddress,
      deliveryFeeUSD: webOrder.deliveryFeeUSD,
      items: webOrder.items,
      notes: [
        webOrder.paymentMethod ? `Pago web: ${webOrder.paymentMethod}` : '',
        webOrder.paymentRef ? `Ref: ${webOrder.paymentRef}` : '',
        webOrder.notes || '',
      ]
        .filter(Boolean)
        .join(' · '),
      source: 'web',
      webOrderId: webOrder.id,
      initialPaymentStatus: 'abierta',
    });

    // 2. Marcar la pre-orden como aceptada
    setWebOrders((prev) =>
      prev.map((w) =>
        w.id === webOrder.id
          ? {
              ...w,
              status: 'aceptado',
              acceptedOrderId: createdOrder.id,
              processedByUid: user.uid,
              processedByName: user.name,
              updatedAt: Date.now(),
            }
          : w
      )
    );

    if (db && !user.isDemo) {
      await updateDoc(doc(db, 'tenants', tenant.id, 'web_orders', webOrder.id), {
        status: 'aceptado',
        acceptedOrderId: createdOrder.id,
        processedByUid: user.uid,
        processedByName: user.name.slice(0, 100),
        updatedAt: nowTimestamp(),
      });
    }

    return createdOrder;
  };

  const rejectWebOrder = async (webOrderId: string, reason?: string) => {
    if (!tenant || !user) return;

    setWebOrders((prev) =>
      prev.map((w) =>
        w.id === webOrderId
          ? {
              ...w,
              status: 'rechazado',
              rejectionReason: reason || undefined,
              processedByUid: user.uid,
              processedByName: user.name,
              updatedAt: Date.now(),
            }
          : w
      )
    );

    if (db && !user.isDemo) {
      const patch: Record<string, unknown> = {
        status: 'rechazado',
        processedByUid: user.uid,
        processedByName: user.name.slice(0, 100),
        updatedAt: nowTimestamp(),
      };
      if (reason?.trim()) patch.rejectionReason = reason.trim().slice(0, 200);
      await updateDoc(doc(db, 'tenants', tenant.id, 'web_orders', webOrderId), patch);
    }
  };

  const deleteWebOrder = async (webOrderId: string) => {
    if (!tenant || !user) return;
    setWebOrders((prev) => prev.filter((w) => w.id !== webOrderId));
    if (db && !user.isDemo) {
      await deleteDoc(doc(db, 'tenants', tenant.id, 'web_orders', webOrderId));
    }
  };

  return (
    <WebOrdersContext.Provider
      value={{
        webOrders,
        pendingWebOrders,
        acceptWebOrder,
        rejectWebOrder,
        deleteWebOrder,
      }}
    >
      {children}
    </WebOrdersContext.Provider>
  );
};

export const useWebOrders = () => {
  const ctx = useContext(WebOrdersContext);
  if (!ctx) throw new Error('useWebOrders debe usarse dentro de WebOrdersProvider');
  return ctx;
};
