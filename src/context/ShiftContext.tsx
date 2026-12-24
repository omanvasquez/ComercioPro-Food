import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { Shift, ShiftSummary } from '../types';
import { useAuth } from './AuthContext';
import { useCurrency } from './CurrencyContext';
import { db } from '../services/firebase';
import { foodLocalDb } from '../services/localDatabase';
import { nowTimestamp, toMillis } from '../services/firestoreDates';
import {
  collection,
  doc,
  setDoc,
  updateDoc,
  onSnapshot,
  DocumentData,
} from 'firebase/firestore';

interface OpenShiftInput {
  name: string;
  openingCashUSD: number;
  openingCashVES: number;
  notes?: string;
}

interface CloseShiftInput {
  closingCashUSD: number;
  closingCashVES: number;
  notes?: string;
  summary?: ShiftSummary;
}

interface ShiftContextType {
  shifts: Shift[];
  activeShift: Shift | null;
  closedShifts: Shift[];
  shiftsLoading: boolean;
  openShift: (input: OpenShiftInput) => Promise<Shift>;
  closeShift: (input: CloseShiftInput) => Promise<void>;
}

const ShiftContext = createContext<ShiftContextType | undefined>(undefined);

function normalizeShift(id: string, raw: DocumentData): Shift {
  return {
    id: raw.id || id,
    name: raw.name || 'Turno',
    status: raw.status === 'cerrado' ? 'cerrado' : 'abierto',
    openedByUid: raw.openedByUid || '',
    openedByName: raw.openedByName || 'Operador',
    openedByEmail: raw.openedByEmail || undefined,
    openedAt: toMillis(raw.openedAt) || Date.now(),
    closedByUid: raw.closedByUid || undefined,
    closedByName: raw.closedByName || undefined,
    closedAt: toMillis(raw.closedAt),
    openingCashUSD: Number(raw.openingCashUSD || 0),
    openingCashVES: Number(raw.openingCashVES || 0),
    closingCashUSD:
      raw.closingCashUSD !== undefined && raw.closingCashUSD !== null
        ? Number(raw.closingCashUSD)
        : undefined,
    closingCashVES:
      raw.closingCashVES !== undefined && raw.closingCashVES !== null
        ? Number(raw.closingCashVES)
        : undefined,
    exchangeRate: raw.exchangeRate ? Number(raw.exchangeRate) : undefined,
    lastOrderNumber: raw.lastOrderNumber !== undefined ? Number(raw.lastOrderNumber) : 0,
    summary: raw.summary as ShiftSummary | undefined,
    notes: raw.notes || undefined,
    updatedAt: toMillis(raw.updatedAt),
  };
}

export const ShiftProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { tenant, user, isKitchen } = useAuth();
  const { effectiveRate } = useCurrency();
  const [shifts, setShifts] = useState<Shift[]>(() => foodLocalDb.getShifts());
  const [shiftsLoading, setShiftsLoading] = useState<boolean>(false);

  useEffect(() => {
    if (!tenant?.id || isKitchen) {
      setShifts([]);
      return;
    }

    if (user?.isDemo || !db) {
      setShifts(foodLocalDb.getShifts());
      return;
    }

    setShiftsLoading(true);
    const colRef = collection(db, 'tenants', tenant.id, 'shifts');
    const unsub = onSnapshot(
      colRef,
      (snapshot) => {
        const list: Shift[] = [];
        snapshot.forEach((docSnap) => {
          list.push(normalizeShift(docSnap.id, docSnap.data()));
        });
        list.sort((a, b) => b.openedAt - a.openedAt);
        setShifts(list);
        foodLocalDb.saveShifts(list);
        setShiftsLoading(false);
      },
      (err) => {
        console.warn('[Shifts] Error sincronizando turnos:', err);
        setShiftsLoading(false);
      }
    );

    return () => unsub();
  }, [tenant?.id, user?.isDemo, isKitchen]);

  const activeShift = useMemo(
    () => shifts.find((s) => s.status === 'abierto') || null,
    [shifts]
  );

  const closedShifts = useMemo(
    () => shifts.filter((s) => s.status === 'cerrado'),
    [shifts]
  );

  const openShift = async (input: OpenShiftInput): Promise<Shift> => {
    if (!user || !tenant) throw new Error('Debes iniciar sesión para abrir un turno.');
    if (activeShift) throw new Error('Ya existe un turno abierto. Ciérralo antes de abrir otro.');

    const now = Date.now();
    const id = 'shift_' + now.toString(36) + '_' + Math.random().toString(36).substring(2, 6);
    const cleanName = input.name.trim() || suggestDefaultShiftName();
    const openingCashUSD = Math.max(0, Number(input.openingCashUSD) || 0);
    const openingCashVES = Math.max(0, Number(input.openingCashVES) || 0);
    const cleanNotes = input.notes?.trim() || undefined;

    const newShift: Shift = {
      id,
      name: cleanName,
      status: 'abierto',
      openedByUid: user.uid,
      openedByName: user.name,
      openedByEmail: user.email,
      openedAt: now,
      openingCashUSD,
      openingCashVES,
      exchangeRate: effectiveRate,
      lastOrderNumber: 0,
      notes: cleanNotes,
      updatedAt: now,
    };

    const next = [newShift, ...shifts];
    setShifts(next);
    foodLocalDb.saveShifts(next);

    if (db && !user.isDemo) {
      const firestorePayload: Record<string, unknown> = {
        id,
        name: cleanName,
        status: 'abierto',
        openedByUid: user.uid,
        openedByName: user.name,
        openedByEmail: user.email,
        openedAt: nowTimestamp(),
        openingCashUSD,
        openingCashVES,
        exchangeRate: Math.max(0.0001, effectiveRate),
        lastOrderNumber: 0,
        updatedAt: nowTimestamp(),
      };
      if (cleanNotes) firestorePayload.notes = cleanNotes;

      await setDoc(doc(db, 'tenants', tenant.id, 'shifts', id), firestorePayload);
    }

    return newShift;
  };

  const closeShift = async (input: CloseShiftInput): Promise<void> => {
    if (!user || !tenant || !activeShift) return;

    const now = Date.now();
    const closingCashUSD = Math.max(0, Number(input.closingCashUSD) || 0);
    const closingCashVES = Math.max(0, Number(input.closingCashVES) || 0);
    const cleanNotes = input.notes?.trim() || activeShift.notes;

    const updatedShift: Shift = {
      ...activeShift,
      status: 'cerrado',
      closedByUid: user.uid,
      closedByName: user.name,
      closedAt: now,
      closingCashUSD,
      closingCashVES,
      summary: input.summary || activeShift.summary,
      notes: cleanNotes,
      updatedAt: now,
    };

    const next = shifts.map((s) => (s.id === activeShift.id ? updatedShift : s));
    setShifts(next);
    foodLocalDb.saveShifts(next);

    if (db && !user.isDemo) {
      const patch: Record<string, unknown> = {
        status: 'cerrado',
        closedByUid: user.uid,
        closedByName: user.name,
        closedAt: nowTimestamp(),
        closingCashUSD,
        closingCashVES,
        updatedAt: nowTimestamp(),
      };
      if (cleanNotes) patch.notes = cleanNotes;
      if (input.summary) patch.summary = input.summary;

      await updateDoc(doc(db, 'tenants', tenant.id, 'shifts', activeShift.id), patch);
    }
  };

  return (
    <ShiftContext.Provider
      value={{
        shifts,
        activeShift,
        closedShifts,
        shiftsLoading,
        openShift,
        closeShift,
      }}
    >
      {children}
    </ShiftContext.Provider>
  );
};

export function suggestDefaultShiftName(): string {
  const hour = new Date().getHours();
  const day = new Date().toLocaleDateString('es-VE', { weekday: 'long' });
  const capDay = day.charAt(0).toUpperCase() + day.slice(1);
  if (hour >= 17 || hour < 5) return `Turno Noche · ${capDay}`;
  if (hour >= 11 && hour < 17) return `Turno Mediodía · ${capDay}`;
  return `Turno Mañana · ${capDay}`;
}

export const useShift = () => {
  const ctx = useContext(ShiftContext);
  if (!ctx) throw new Error('useShift debe usarse dentro de ShiftProvider');
  return ctx;
};
