import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  Ingredient,
  Purchase,
  PurchaseItem,
  Supplier,
  Waste,
  WasteReason,
} from '../types';
import { useAuth } from './AuthContext';
import { useCurrency } from './CurrencyContext';
import { useShift } from './ShiftContext';
import { db } from '../services/firebase';
import { buildVenezuelanFastFoodStarter, foodLocalDb } from '../services/localDatabase';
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

interface PantryContextType {
  ingredients: Ingredient[];
  suppliers: Supplier[];
  purchases: Purchase[];
  wastes: Waste[];
  addIngredient: (data: Omit<Ingredient, 'id' | 'createdAt' | 'updatedAt'>) => Promise<Ingredient>;
  updateIngredient: (id: string, updates: Partial<Ingredient>) => Promise<void>;
  deleteIngredient: (id: string) => Promise<void>;
  adjustStock: (ingredientId: string, delta: number) => Promise<void>;
  unpackPackToUnits: (ingredientId: string, packsCount: number) => Promise<{ success: boolean; message: string }>;
  addSupplier: (data: Omit<Supplier, 'id' | 'createdAt' | 'updatedAt'>) => Promise<Supplier>;
  updateSupplier: (id: string, updates: Partial<Supplier>) => Promise<void>;
  deleteSupplier: (id: string) => Promise<void>;
  recordPurchase: (input: {
    supplierId?: string;
    supplierName: string;
    invoiceRef?: string;
    items: PurchaseItem[];
    paidUSD: number;
    paymentMethod?: string;
    notes?: string;
  }) => Promise<Purchase>;
  payPurchaseBalance: (purchaseId: string, amountUSD: number) => Promise<void>;
  recordWaste: (input: {
    itemType: 'menu_item' | 'ingredient';
    itemId: string;
    itemName: string;
    quantity: number;
    unit?: string;
    costUSD: number;
    reason: WasteReason;
    notes?: string;
  }) => Promise<Waste>;
  deleteWaste: (id: string) => Promise<void>;
  seedStarterIngredients: () => Promise<void>;
}

const PantryContext = createContext<PantryContextType | undefined>(undefined);

function normIngredient(id: string, raw: DocumentData): Ingredient {
  return {
    id: raw.id || id,
    name: raw.name || 'Insumo',
    category: raw.category || undefined,
    unit: raw.unit || 'unidad',
    stock: Number(raw.stock ?? 0),
    minStock: raw.minStock !== undefined ? Number(raw.minStock) : undefined,
    costUSD: Number(raw.costUSD ?? 0),
    packSize: raw.packSize ? Number(raw.packSize) : undefined,
    packCostUSD: raw.packCostUSD !== undefined ? Number(raw.packCostUSD) : undefined,
    supplierId: raw.supplierId || undefined,
    barcode: raw.barcode || undefined,
    isDirectSale: Boolean(raw.isDirectSale),
    isPackaging: Boolean(raw.isPackaging),
    active: raw.active !== false,
    createdAt: toMillis(raw.createdAt),
    updatedAt: toMillis(raw.updatedAt),
  };
}

function normSupplier(id: string, raw: DocumentData): Supplier {
  return {
    id: raw.id || id,
    name: raw.name || 'Proveedor',
    contactName: raw.contactName || undefined,
    phone: raw.phone || undefined,
    whatsapp: raw.whatsapp || undefined,
    rif: raw.rif || undefined,
    address: raw.address || undefined,
    notes: raw.notes || undefined,
    balanceDueUSD: Number(raw.balanceDueUSD ?? 0),
    active: raw.active !== false,
    createdAt: toMillis(raw.createdAt),
    updatedAt: toMillis(raw.updatedAt),
  };
}

function normPurchase(id: string, raw: DocumentData): Purchase {
  return {
    id: raw.id || id,
    supplierId: raw.supplierId || undefined,
    supplierName: raw.supplierName || 'Proveedor',
    invoiceRef: raw.invoiceRef || undefined,
    items: Array.isArray(raw.items) ? raw.items : [],
    totalUSD: Number(raw.totalUSD ?? 0),
    paidUSD: Number(raw.paidUSD ?? 0),
    balanceUSD: Number(raw.balanceUSD ?? 0),
    paymentStatus: raw.paymentStatus || 'pagada',
    paymentMethod: raw.paymentMethod || undefined,
    exchangeRate: raw.exchangeRate ? Number(raw.exchangeRate) : undefined,
    notes: raw.notes || undefined,
    createdByUid: raw.createdByUid || '',
    timestamp: toMillis(raw.timestamp) || Date.now(),
    updatedAt: toMillis(raw.updatedAt),
  };
}

function normWaste(id: string, raw: DocumentData): Waste {
  return {
    id: raw.id || id,
    shiftId: raw.shiftId || undefined,
    itemType: raw.itemType === 'menu_item' ? 'menu_item' : 'ingredient',
    itemId: raw.itemId || '',
    itemName: raw.itemName || 'Artículo',
    quantity: Number(raw.quantity ?? 1),
    unit: raw.unit || undefined,
    costUSD: Number(raw.costUSD ?? 0),
    reason: raw.reason || 'otro',
    notes: raw.notes || undefined,
    createdByUid: raw.createdByUid || '',
    createdByName: raw.createdByName || undefined,
    timestamp: toMillis(raw.timestamp) || Date.now(),
    updatedAt: toMillis(raw.updatedAt),
  };
}

function buildIngredientFirestoreDoc(ing: Ingredient, isCreate: boolean): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    id: ing.id,
    name: ing.name.trim().slice(0, 100),
    unit: ing.unit,
    stock: Math.max(0, Number(ing.stock) || 0),
    costUSD: Math.max(0, Number(ing.costUSD) || 0),
    isDirectSale: Boolean(ing.isDirectSale),
    isPackaging: Boolean(ing.isPackaging),
    active: ing.active !== false,
    updatedAt: nowTimestamp(),
  };
  if (isCreate) payload.createdAt = nowTimestamp();
  if (ing.category?.trim()) payload.category = ing.category.trim().slice(0, 60);
  if (ing.minStock !== undefined && ing.minStock >= 0) payload.minStock = Number(ing.minStock);
  if (ing.packSize !== undefined && ing.packSize >= 0.001) payload.packSize = Number(ing.packSize);
  if (ing.packCostUSD !== undefined && ing.packCostUSD >= 0) payload.packCostUSD = Number(ing.packCostUSD);
  if (ing.supplierId) payload.supplierId = ing.supplierId;
  if (ing.barcode?.trim()) payload.barcode = ing.barcode.trim().slice(0, 64);
  return payload;
}

export const PantryProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { tenant, user, isOwner, isCashier } = useAuth();
  const { effectiveRate } = useCurrency();
  const { activeShift } = useShift();

  const [ingredients, setIngredients] = useState<Ingredient[]>(() => foodLocalDb.getIngredients());
  const [suppliers, setSuppliers] = useState<Supplier[]>(() => foodLocalDb.getSuppliers());
  const [purchases, setPurchases] = useState<Purchase[]>(() => foodLocalDb.getPurchases());
  const [wastes, setWastes] = useState<Waste[]>(() => foodLocalDb.getWastes());

  // En modo demo, precargar plantilla si está vacía
  useEffect(() => {
    if (user?.isDemo && ingredients.length === 0) {
      const starter = buildVenezuelanFastFoodStarter();
      setIngredients(starter.ingredients);
      foodLocalDb.saveIngredients(starter.ingredients);
    }
  }, [user?.isDemo, ingredients.length]);

  useEffect(() => {
    if (!tenant?.id || user?.isDemo || !db) return;

    const unsubs: (() => void)[] = [];

    if (isOwner || isCashier) {
      unsubs.push(
        onSnapshot(
          collection(db, 'tenants', tenant.id, 'ingredients'),
          (snap) => {
            const list: Ingredient[] = [];
            snap.forEach((d) => list.push(normIngredient(d.id, d.data())));
            list.sort((a, b) => a.name.localeCompare(b.name));
            setIngredients(list);
            foodLocalDb.saveIngredients(list);
          },
          (err) => console.warn('[Pantry] Error sincronizando despensa:', err)
        )
      );

      unsubs.push(
        onSnapshot(
          collection(db, 'tenants', tenant.id, 'wastes'),
          (snap) => {
            const list: Waste[] = [];
            snap.forEach((d) => list.push(normWaste(d.id, d.data())));
            list.sort((a, b) => b.timestamp - a.timestamp);
            setWastes(list);
            foodLocalDb.saveWastes(list);
          },
          (err) => console.warn('[Pantry] Error sincronizando mermas:', err)
        )
      );
    }

    if (isOwner) {
      unsubs.push(
        onSnapshot(
          collection(db, 'tenants', tenant.id, 'suppliers'),
          (snap) => {
            const list: Supplier[] = [];
            snap.forEach((d) => list.push(normSupplier(d.id, d.data())));
            list.sort((a, b) => a.name.localeCompare(b.name));
            setSuppliers(list);
            foodLocalDb.saveSuppliers(list);
          },
          (err) => console.warn('[Pantry] Error sincronizando proveedores:', err)
        )
      );

      unsubs.push(
        onSnapshot(
          collection(db, 'tenants', tenant.id, 'purchases'),
          (snap) => {
            const list: Purchase[] = [];
            snap.forEach((d) => list.push(normPurchase(d.id, d.data())));
            list.sort((a, b) => b.timestamp - a.timestamp);
            setPurchases(list);
            foodLocalDb.savePurchases(list);
          },
          (err) => console.warn('[Pantry] Error sincronizando compras:', err)
        )
      );
    }

    return () => unsubs.forEach((u) => u());
  }, [tenant?.id, user?.isDemo, isOwner, isCashier]);

  const addIngredient = async (
    data: Omit<Ingredient, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<Ingredient> => {
    const now = Date.now();
    const id = 'ing_' + now.toString(36) + '_' + Math.random().toString(36).substring(2, 6);
    const created: Ingredient = {
      ...data,
      id,
      stock: Math.max(0, Number(data.stock) || 0),
      costUSD: Math.max(0, Number(data.costUSD) || 0),
      active: data.active !== false,
      createdAt: now,
      updatedAt: now,
    };

    const next = [...ingredients, created].sort((a, b) => a.name.localeCompare(b.name));
    setIngredients(next);
    foodLocalDb.saveIngredients(next);

    if (db && tenant?.id && !user?.isDemo) {
      await setDoc(
        doc(db, 'tenants', tenant.id, 'ingredients', id),
        buildIngredientFirestoreDoc(created, true)
      );
    }
    return created;
  };

  const updateIngredient = async (id: string, updates: Partial<Ingredient>) => {
    let target: Ingredient | undefined;
    const next = ingredients.map((ing) => {
      if (ing.id === id) {
        target = {
          ...ing,
          ...updates,
          stock: Math.max(0, Number(updates.stock ?? ing.stock) || 0),
          costUSD: Math.max(0, Number(updates.costUSD ?? ing.costUSD) || 0),
          updatedAt: Date.now(),
        };
        return target;
      }
      return ing;
    });

    setIngredients(next);
    foodLocalDb.saveIngredients(next);

    if (db && tenant?.id && !user?.isDemo && target) {
      await updateDoc(
        doc(db, 'tenants', tenant.id, 'ingredients', id),
        buildIngredientFirestoreDoc(target, false)
      );
    }
  };

  const deleteIngredient = async (id: string) => {
    const next = ingredients.filter((i) => i.id !== id);
    setIngredients(next);
    foodLocalDb.saveIngredients(next);
    if (db && tenant?.id && !user?.isDemo) {
      await deleteDoc(doc(db, 'tenants', tenant.id, 'ingredients', id));
    }
  };

  const adjustStock = useCallback(
    async (ingredientId: string, delta: number) => {
      let newStock = 0;
      const next = ingredients.map((ing) => {
        if (ing.id === ingredientId) {
          newStock = Math.max(0, Math.round((ing.stock + delta) * 1000) / 1000);
          return { ...ing, stock: newStock, updatedAt: Date.now() };
        }
        return ing;
      });
      setIngredients(next);
      foodLocalDb.saveIngredients(next);

      if (db && tenant?.id && !user?.isDemo) {
        await updateDoc(doc(db, 'tenants', tenant.id, 'ingredients', ingredientId), {
          stock: newStock,
          updatedAt: nowTimestamp(),
        });
      }
    },
    [ingredients, tenant?.id, user?.isDemo]
  );

  const unpackPackToUnits = async (
    ingredientId: string,
    packsCount: number
  ): Promise<{ success: boolean; message: string }> => {
    const ing = ingredients.find((i) => i.id === ingredientId);
    if (!ing || !ing.packSize || ing.packSize <= 0) {
      return { success: false, message: 'Este insumo no tiene tamaño de bulto/paquete configurado.' };
    }
    const addedUnits = Math.round(packsCount * ing.packSize * 1000) / 1000;
    const unitCost =
      ing.packCostUSD && ing.packCostUSD > 0
        ? Math.round((ing.packCostUSD / ing.packSize) * 10000) / 10000
        : ing.costUSD;

    await updateIngredient(ingredientId, {
      stock: ing.stock + addedUnits,
      costUSD: unitCost,
    });

    return {
      success: true,
      message: `Sumadas +${addedUnits} ${ing.unit} de ${ing.name} (costo unitario: $${unitCost.toFixed(2)}).`,
    };
  };

  const addSupplier = async (
    data: Omit<Supplier, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<Supplier> => {
    const now = Date.now();
    const id = 'sup_' + now.toString(36) + '_' + Math.random().toString(36).substring(2, 6);
    const created: Supplier = {
      ...data,
      id,
      balanceDueUSD: Math.max(0, Number(data.balanceDueUSD) || 0),
      active: true,
      createdAt: now,
      updatedAt: now,
    };

    const next = [...suppliers, created].sort((a, b) => a.name.localeCompare(b.name));
    setSuppliers(next);
    foodLocalDb.saveSuppliers(next);

    if (db && tenant?.id && !user?.isDemo) {
      const payload: Record<string, unknown> = {
        id,
        name: created.name.trim().slice(0, 100),
        balanceDueUSD: created.balanceDueUSD || 0,
        active: true,
        createdAt: nowTimestamp(),
        updatedAt: nowTimestamp(),
      };
      if (created.contactName?.trim()) payload.contactName = created.contactName.trim().slice(0, 100);
      if (created.phone?.trim()) payload.phone = created.phone.trim().slice(0, 30);
      if (created.whatsapp?.trim()) payload.whatsapp = created.whatsapp.trim().slice(0, 30);
      if (created.rif?.trim()) payload.rif = created.rif.trim().slice(0, 30);
      if (created.address?.trim()) payload.address = created.address.trim().slice(0, 250);
      if (created.notes?.trim()) payload.notes = created.notes.trim().slice(0, 300);

      await setDoc(doc(db, 'tenants', tenant.id, 'suppliers', id), payload);
    }

    return created;
  };

  const updateSupplier = async (id: string, updates: Partial<Supplier>) => {
    let target: Supplier | undefined;
    const next = suppliers.map((s) => {
      if (s.id === id) {
        target = { ...s, ...updates, updatedAt: Date.now() };
        return target;
      }
      return s;
    });
    setSuppliers(next);
    foodLocalDb.saveSuppliers(next);

    if (db && tenant?.id && !user?.isDemo && target) {
      const payload: Record<string, unknown> = {
        name: target.name.trim().slice(0, 100),
        balanceDueUSD: Math.max(0, Number(target.balanceDueUSD) || 0),
        active: target.active !== false,
        updatedAt: nowTimestamp(),
      };
      if (target.contactName !== undefined) payload.contactName = target.contactName.trim().slice(0, 100);
      if (target.phone !== undefined) payload.phone = target.phone.trim().slice(0, 30);
      if (target.whatsapp !== undefined) payload.whatsapp = target.whatsapp.trim().slice(0, 30);
      if (target.notes !== undefined) payload.notes = target.notes.trim().slice(0, 300);
      await updateDoc(doc(db, 'tenants', tenant.id, 'suppliers', id), payload);
    }
  };

  const deleteSupplier = async (id: string) => {
    const next = suppliers.filter((s) => s.id !== id);
    setSuppliers(next);
    foodLocalDb.saveSuppliers(next);
    if (db && tenant?.id && !user?.isDemo) {
      await deleteDoc(doc(db, 'tenants', tenant.id, 'suppliers', id));
    }
  };

  const recordPurchase = async (input: {
    supplierId?: string;
    supplierName: string;
    invoiceRef?: string;
    items: PurchaseItem[];
    paidUSD: number;
    paymentMethod?: string;
    notes?: string;
  }): Promise<Purchase> => {
    if (!user) throw new Error('Sesión requerida.');

    const totalUSD = Math.round(
      input.items.reduce((acc, it) => acc + it.quantity * it.unitCostUSD, 0) * 100
    ) / 100;
    const paidUSD = Math.min(totalUSD, Math.max(0, Math.round(input.paidUSD * 100) / 100));
    const balanceUSD = Math.max(0, Math.round((totalUSD - paidUSD) * 100) / 100);
    const paymentStatus: Purchase['paymentStatus'] =
      balanceUSD <= 0.005 ? 'pagada' : paidUSD > 0 ? 'parcial' : 'credito';

    const now = Date.now();
    const id = 'pur_' + now.toString(36) + '_' + Math.random().toString(36).substring(2, 6);

    const purchase: Purchase = {
      id,
      supplierId: input.supplierId,
      supplierName: input.supplierName.trim() || 'Proveedor General',
      invoiceRef: input.invoiceRef?.trim() || undefined,
      items: input.items,
      totalUSD,
      paidUSD,
      balanceUSD,
      paymentStatus,
      paymentMethod: input.paymentMethod,
      exchangeRate: effectiveRate,
      notes: input.notes?.trim() || undefined,
      createdByUid: user.uid,
      timestamp: now,
      updatedAt: now,
    };

    const nextPurchases = [purchase, ...purchases];
    setPurchases(nextPurchases);
    foodLocalDb.savePurchases(nextPurchases);

    if (db && tenant?.id && !user.isDemo) {
      const payload: Record<string, unknown> = {
        id,
        supplierName: purchase.supplierName.slice(0, 100),
        items: purchase.items,
        totalUSD,
        paidUSD,
        balanceUSD,
        paymentStatus,
        exchangeRate: Math.max(0.0001, effectiveRate),
        createdByUid: user.uid,
        timestamp: nowTimestamp(),
        updatedAt: nowTimestamp(),
      };
      if (purchase.supplierId) payload.supplierId = purchase.supplierId;
      if (purchase.invoiceRef) payload.invoiceRef = purchase.invoiceRef.slice(0, 60);
      if (purchase.paymentMethod) payload.paymentMethod = purchase.paymentMethod.slice(0, 40);
      if (purchase.notes) payload.notes = purchase.notes.slice(0, 300);

      await setDoc(doc(db, 'tenants', tenant.id, 'purchases', id), payload);
    }

    // Actualizar stock y último costo de reposición en cada insumo comprado
    for (const item of input.items) {
      const existing = ingredients.find((i) => i.id === item.ingredientId);
      if (!existing) continue;

      const addedQty = item.isPack && item.packSize ? item.quantity * item.packSize : item.quantity;
      const newUnitCost =
        item.isPack && item.packSize && item.packSize > 0
          ? Math.round((item.unitCostUSD / item.packSize) * 10000) / 10000
          : item.unitCostUSD;

      await updateIngredient(existing.id, {
        stock: Math.round((existing.stock + addedQty) * 1000) / 1000,
        costUSD: newUnitCost,
        ...(item.isPack && item.packSize
          ? { packSize: item.packSize, packCostUSD: item.unitCostUSD }
          : {}),
      });
    }

    // Si quedó saldo pendiente y hay proveedor registrado, actualizar su balanceDueUSD
    if (balanceUSD > 0 && input.supplierId) {
      const sup = suppliers.find((s) => s.id === input.supplierId);
      if (sup) {
        await updateSupplier(sup.id, {
          balanceDueUSD: Math.round(((sup.balanceDueUSD || 0) + balanceUSD) * 100) / 100,
        });
      }
    }

    return purchase;
  };

  const payPurchaseBalance = async (purchaseId: string, amountUSD: number) => {
    const target = purchases.find((p) => p.id === purchaseId);
    if (!target || amountUSD <= 0) return;

    const newPaid = Math.min(target.totalUSD, Math.round((target.paidUSD + amountUSD) * 100) / 100);
    const newBalance = Math.max(0, Math.round((target.totalUSD - newPaid) * 100) / 100);
    const newStatus: Purchase['paymentStatus'] = newBalance <= 0.005 ? 'pagada' : 'parcial';

    const next = purchases.map((p) =>
      p.id === purchaseId
        ? { ...p, paidUSD: newPaid, balanceUSD: newBalance, paymentStatus: newStatus, updatedAt: Date.now() }
        : p
    );
    setPurchases(next);
    foodLocalDb.savePurchases(next);

    if (db && tenant?.id && !user?.isDemo) {
      await updateDoc(doc(db, 'tenants', tenant.id, 'purchases', purchaseId), {
        paidUSD: newPaid,
        balanceUSD: newBalance,
        paymentStatus: newStatus,
        updatedAt: nowTimestamp(),
      });
    }

    if (target.supplierId) {
      const sup = suppliers.find((s) => s.id === target.supplierId);
      if (sup) {
        await updateSupplier(sup.id, {
          balanceDueUSD: Math.max(0, Math.round(((sup.balanceDueUSD || 0) - amountUSD) * 100) / 100),
        });
      }
    }
  };

  const recordWaste = async (input: {
    itemType: 'menu_item' | 'ingredient';
    itemId: string;
    itemName: string;
    quantity: number;
    unit?: string;
    costUSD: number;
    reason: WasteReason;
    notes?: string;
  }): Promise<Waste> => {
    if (!user) throw new Error('Sesión requerida.');

    const now = Date.now();
    const id = 'wst_' + now.toString(36) + '_' + Math.random().toString(36).substring(2, 6);
    const waste: Waste = {
      id,
      shiftId: activeShift?.id,
      itemType: input.itemType,
      itemId: input.itemId,
      itemName: input.itemName,
      quantity: Math.max(0.001, Number(input.quantity) || 1),
      unit: input.unit,
      costUSD: Math.max(0, Math.round(input.costUSD * 100) / 100),
      reason: input.reason,
      notes: input.notes?.trim() || undefined,
      createdByUid: user.uid,
      createdByName: user.name,
      timestamp: now,
      updatedAt: now,
    };

    const next = [waste, ...wastes];
    setWastes(next);
    foodLocalDb.saveWastes(next);

    if (db && tenant?.id && !user.isDemo) {
      const payload: Record<string, unknown> = {
        id,
        itemType: waste.itemType,
        itemId: waste.itemId,
        itemName: waste.itemName.slice(0, 100),
        quantity: waste.quantity,
        costUSD: waste.costUSD,
        reason: waste.reason,
        createdByUid: user.uid,
        createdByName: user.name.slice(0, 100),
        timestamp: nowTimestamp(),
        updatedAt: nowTimestamp(),
      };
      if (waste.shiftId) payload.shiftId = waste.shiftId;
      if (waste.unit) payload.unit = waste.unit.slice(0, 30);
      if (waste.notes) payload.notes = waste.notes.slice(0, 250);

      await setDoc(doc(db, 'tenants', tenant.id, 'wastes', id), payload);
    }

    if (waste.itemType === 'ingredient') {
      await adjustStock(waste.itemId, -waste.quantity);
    }

    return waste;
  };

  const deleteWaste = async (id: string) => {
    const next = wastes.filter((w) => w.id !== id);
    setWastes(next);
    foodLocalDb.saveWastes(next);
    if (db && tenant?.id && !user?.isDemo) {
      await deleteDoc(doc(db, 'tenants', tenant.id, 'wastes', id));
    }
  };

  const seedStarterIngredients = async () => {
    const starter = buildVenezuelanFastFoodStarter();
    for (const ing of starter.ingredients) {
      const exists = ingredients.some((i) => i.name.toLowerCase() === ing.name.toLowerCase());
      if (!exists) {
        const created = { ...ing, createdAt: Date.now(), updatedAt: Date.now() };
        if (db && tenant?.id && !user?.isDemo) {
          await setDoc(
            doc(db, 'tenants', tenant.id, 'ingredients', ing.id),
            buildIngredientFirestoreDoc(created, true)
          );
        }
      }
    }
    if (user?.isDemo || !db) {
      setIngredients(starter.ingredients);
      foodLocalDb.saveIngredients(starter.ingredients);
    }
  };

  return (
    <PantryContext.Provider
      value={{
        ingredients,
        suppliers,
        purchases,
        wastes,
        addIngredient,
        updateIngredient,
        deleteIngredient,
        adjustStock,
        unpackPackToUnits,
        addSupplier,
        updateSupplier,
        deleteSupplier,
        recordPurchase,
        payPurchaseBalance,
        recordWaste,
        deleteWaste,
        seedStarterIngredients,
      }}
    >
      {children}
    </PantryContext.Provider>
  );
};

export const usePantry = () => {
  const ctx = useContext(PantryContext);
  if (!ctx) throw new Error('usePantry debe usarse dentro de PantryProvider');
  return ctx;
};
