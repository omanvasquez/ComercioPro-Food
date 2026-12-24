import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { Category, Extra, MenuItem, OrderModality } from '../types';
import { useAuth } from './AuthContext';
import { useCurrency } from './CurrencyContext';
import { usePantry } from './PantryContext';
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

interface MenuContextType {
  categories: Category[];
  menuItems: MenuItem[];
  extras: Extra[];
  addCategory: (data: Omit<Category, 'id' | 'createdAt' | 'updatedAt'>) => Promise<Category>;
  updateCategory: (id: string, updates: Partial<Category>) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  addMenuItem: (data: Omit<MenuItem, 'id' | 'createdAt' | 'updatedAt'>) => Promise<MenuItem>;
  updateMenuItem: (id: string, updates: Partial<MenuItem>) => Promise<void>;
  deleteMenuItem: (id: string) => Promise<void>;
  toggleItemAvailable: (id: string, available: boolean) => Promise<void>;
  addExtra: (data: Omit<Extra, 'id' | 'createdAt' | 'updatedAt'>) => Promise<Extra>;
  updateExtra: (id: string, updates: Partial<Extra>) => Promise<void>;
  deleteExtra: (id: string) => Promise<void>;
  toggleExtraAvailable: (id: string, available: boolean) => Promise<void>;
  getItemPriceUSD: (item: MenuItem) => number;
  getItemPriceVES: (item: MenuItem) => number;
  getExtraPriceUSD: (extra: Extra) => number;
  getExtraPriceVES: (extra: Extra) => number;
  getItemCostUSD: (item: MenuItem, modality?: OrderModality) => number;
  getItemMarginPercent: (item: MenuItem, modality?: OrderModality) => number | null;
  getAvailableServings: (item: MenuItem) => number | null;
  seedStarterTemplate: () => Promise<void>;
}

const MenuContext = createContext<MenuContextType | undefined>(undefined);

function normCategory(id: string, raw: DocumentData): Category {
  return {
    id: raw.id || id,
    name: raw.name || 'Categoría',
    emoji: raw.emoji || '🍽️',
    color: raw.color || '#ea580c',
    sortOrder: raw.sortOrder !== undefined ? Number(raw.sortOrder) : 0,
    active: raw.active !== false,
    quickRemovals: Array.isArray(raw.quickRemovals) ? raw.quickRemovals : undefined,
    createdAt: toMillis(raw.createdAt),
    updatedAt: toMillis(raw.updatedAt),
  };
}

function normMenuItem(id: string, raw: DocumentData): MenuItem {
  return {
    id: raw.id || id,
    name: raw.name || 'Plato',
    description: raw.description || undefined,
    categoryId: raw.categoryId || '',
    categoryName: raw.categoryName || undefined,
    itemType: raw.itemType || 'prepared',
    priceAnchor: raw.priceAnchor === 'VES' ? 'VES' : 'USD',
    priceUSD: Number(raw.priceUSD ?? 0),
    priceVES: raw.priceVES !== undefined ? Number(raw.priceVES) : undefined,
    manualCostUSD: raw.manualCostUSD !== undefined ? Number(raw.manualCostUSD) : undefined,
    computedCostUSD: raw.computedCostUSD !== undefined ? Number(raw.computedCostUSD) : undefined,
    directIngredientId: raw.directIngredientId || undefined,
    recipe: Array.isArray(raw.recipe) ? raw.recipe : undefined,
    packagingRecipe: Array.isArray(raw.packagingRecipe) ? raw.packagingRecipe : undefined,
    comboItems: Array.isArray(raw.comboItems) ? raw.comboItems : undefined,
    extraIds: Array.isArray(raw.extraIds) ? raw.extraIds : undefined,
    quickRemovals: Array.isArray(raw.quickRemovals) ? raw.quickRemovals : undefined,
    emoji: raw.emoji || '🍔',
    imageWebp: raw.imageWebp || undefined,
    barcode: raw.barcode || undefined,
    available: raw.available !== false,
    showInPublicMenu: raw.showInPublicMenu !== false,
    sortOrder: raw.sortOrder !== undefined ? Number(raw.sortOrder) : 0,
    kitchenStation: raw.kitchenStation || undefined,
    createdAt: toMillis(raw.createdAt),
    updatedAt: toMillis(raw.updatedAt),
  };
}

function normExtra(id: string, raw: DocumentData): Extra {
  return {
    id: raw.id || id,
    name: raw.name || 'Extra',
    priceAnchor: raw.priceAnchor === 'VES' ? 'VES' : 'USD',
    priceUSD: Number(raw.priceUSD ?? 0),
    priceVES: raw.priceVES !== undefined ? Number(raw.priceVES) : undefined,
    costUSD: raw.costUSD !== undefined ? Number(raw.costUSD) : 0,
    ingredientId: raw.ingredientId || undefined,
    ingredientQty: raw.ingredientQty !== undefined ? Number(raw.ingredientQty) : undefined,
    categoryIds: Array.isArray(raw.categoryIds) ? raw.categoryIds : undefined,
    available: raw.available !== false,
    sortOrder: raw.sortOrder !== undefined ? Number(raw.sortOrder) : 0,
    createdAt: toMillis(raw.createdAt),
    updatedAt: toMillis(raw.updatedAt),
  };
}

function buildCategoryPayload(cat: Category, isCreate: boolean): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    id: cat.id,
    name: cat.name.trim().slice(0, 60),
    emoji: (cat.emoji || '🍽️').slice(0, 16),
    color: (cat.color || '#ea580c').slice(0, 30),
    sortOrder: Math.max(0, Number(cat.sortOrder) || 0),
    active: cat.active !== false,
    updatedAt: nowTimestamp(),
  };
  if (isCreate) payload.createdAt = nowTimestamp();
  if (cat.quickRemovals && cat.quickRemovals.length > 0) {
    payload.quickRemovals = cat.quickRemovals.slice(0, 30);
  }
  return payload;
}

function buildMenuItemPayload(item: MenuItem, isCreate: boolean): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    id: item.id,
    name: item.name.trim().slice(0, 100),
    categoryId: item.categoryId,
    itemType: item.itemType,
    priceAnchor: item.priceAnchor || 'USD',
    priceUSD: Math.max(0, Number(item.priceUSD) || 0),
    available: item.available !== false,
    showInPublicMenu: item.showInPublicMenu !== false,
    sortOrder: Math.max(0, Number(item.sortOrder) || 0),
    updatedAt: nowTimestamp(),
  };
  if (isCreate) payload.createdAt = nowTimestamp();
  if (item.description?.trim()) payload.description = item.description.trim().slice(0, 300);
  if (item.categoryName?.trim()) payload.categoryName = item.categoryName.trim().slice(0, 60);
  if (item.priceVES !== undefined && item.priceVES >= 0) payload.priceVES = Number(item.priceVES);
  if (item.manualCostUSD !== undefined && item.manualCostUSD >= 0) {
    payload.manualCostUSD = Number(item.manualCostUSD);
  }
  if (item.computedCostUSD !== undefined && item.computedCostUSD >= 0) {
    payload.computedCostUSD = Number(item.computedCostUSD);
  }
  if (item.directIngredientId) payload.directIngredientId = item.directIngredientId;
  if (item.recipe && item.recipe.length > 0) payload.recipe = item.recipe.slice(0, 40);
  if (item.packagingRecipe && item.packagingRecipe.length > 0) {
    payload.packagingRecipe = item.packagingRecipe.slice(0, 20);
  }
  if (item.comboItems && item.comboItems.length > 0) {
    payload.comboItems = item.comboItems.slice(0, 20);
  }
  if (item.extraIds && item.extraIds.length > 0) payload.extraIds = item.extraIds.slice(0, 40);
  if (item.quickRemovals && item.quickRemovals.length > 0) {
    payload.quickRemovals = item.quickRemovals.slice(0, 30);
  }
  if (item.emoji) payload.emoji = item.emoji.slice(0, 16);
  if (item.imageWebp !== undefined) payload.imageWebp = item.imageWebp;
  if (item.barcode?.trim()) payload.barcode = item.barcode.trim().slice(0, 64);
  if (item.kitchenStation?.trim()) payload.kitchenStation = item.kitchenStation.trim().slice(0, 40);
  return payload;
}

function buildExtraPayload(extra: Extra, isCreate: boolean): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    id: extra.id,
    name: extra.name.trim().slice(0, 80),
    priceAnchor: extra.priceAnchor || 'USD',
    priceUSD: Math.max(0, Number(extra.priceUSD) || 0),
    costUSD: Math.max(0, Number(extra.costUSD) || 0),
    available: extra.available !== false,
    sortOrder: Math.max(0, Number(extra.sortOrder) || 0),
    updatedAt: nowTimestamp(),
  };
  if (isCreate) payload.createdAt = nowTimestamp();
  if (extra.priceVES !== undefined && extra.priceVES >= 0) payload.priceVES = Number(extra.priceVES);
  if (extra.ingredientId) payload.ingredientId = extra.ingredientId;
  if (extra.ingredientQty !== undefined && extra.ingredientQty >= 0) {
    payload.ingredientQty = Number(extra.ingredientQty);
  }
  if (extra.categoryIds && extra.categoryIds.length > 0) {
    payload.categoryIds = extra.categoryIds.slice(0, 30);
  }
  return payload;
}

export const MenuProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { tenant, user } = useAuth();
  const { toUSD, toVES } = useCurrency();
  const { ingredients, seedStarterIngredients } = usePantry();

  const [categories, setCategories] = useState<Category[]>(() => foodLocalDb.getCategories());
  const [menuItems, setMenuItems] = useState<MenuItem[]>(() => foodLocalDb.getMenuItems());
  const [extras, setExtras] = useState<Extra[]>(() => foodLocalDb.getExtras());

  // Precarga en modo demo si está vacío
  useEffect(() => {
    if (user?.isDemo && menuItems.length === 0) {
      const starter = buildVenezuelanFastFoodStarter();
      setCategories(starter.categories);
      setMenuItems(starter.menuItems);
      setExtras(starter.extras);
      foodLocalDb.saveCategories(starter.categories);
      foodLocalDb.saveMenuItems(starter.menuItems);
      foodLocalDb.saveExtras(starter.extras);
    }
  }, [user?.isDemo, menuItems.length]);

  useEffect(() => {
    if (!tenant?.id || user?.isDemo || !db) return;

    const unsubCats = onSnapshot(
      collection(db, 'tenants', tenant.id, 'categories'),
      (snap) => {
        const list: Category[] = [];
        snap.forEach((d) => list.push(normCategory(d.id, d.data())));
        list.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.name.localeCompare(b.name));
        setCategories(list);
        foodLocalDb.saveCategories(list);
      },
      (err) => console.warn('[Menu] Error sincronizando categorías:', err)
    );

    const unsubItems = onSnapshot(
      collection(db, 'tenants', tenant.id, 'menu_items'),
      (snap) => {
        const list: MenuItem[] = [];
        snap.forEach((d) => list.push(normMenuItem(d.id, d.data())));
        list.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.name.localeCompare(b.name));
        setMenuItems(list);
        foodLocalDb.saveMenuItems(list);
      },
      (err) => console.warn('[Menu] Error sincronizando menú:', err)
    );

    const unsubExtras = onSnapshot(
      collection(db, 'tenants', tenant.id, 'extras'),
      (snap) => {
        const list: Extra[] = [];
        snap.forEach((d) => list.push(normExtra(d.id, d.data())));
        list.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.name.localeCompare(b.name));
        setExtras(list);
        foodLocalDb.saveExtras(list);
      },
      (err) => console.warn('[Menu] Error sincronizando extras:', err)
    );

    return () => {
      unsubCats();
      unsubItems();
      unsubExtras();
    };
  }, [tenant?.id, user?.isDemo]);

  const getItemPriceUSD = useCallback(
    (item: MenuItem): number => {
      if (item.priceAnchor === 'VES' && item.priceVES) {
        return toUSD(item.priceVES);
      }
      return item.priceUSD;
    },
    [toUSD]
  );

  const getItemPriceVES = useCallback(
    (item: MenuItem): number => {
      if (item.priceAnchor === 'VES' && item.priceVES) {
        return item.priceVES;
      }
      return toVES(item.priceUSD);
    },
    [toVES]
  );

  const getExtraPriceUSD = useCallback(
    (extra: Extra): number => {
      if (extra.priceAnchor === 'VES' && extra.priceVES) {
        return toUSD(extra.priceVES);
      }
      return extra.priceUSD;
    },
    [toUSD]
  );

  const getExtraPriceVES = useCallback(
    (extra: Extra): number => {
      if (extra.priceAnchor === 'VES' && extra.priceVES) {
        return extra.priceVES;
      }
      return toVES(extra.priceUSD);
    },
    [toVES]
  );

  const getItemCostUSD = useCallback(
    (item: MenuItem, modality: OrderModality = 'comer_aqui'): number => {
      let baseCost = 0;

      if (item.itemType === 'direct_sale') {
        const ing = ingredients.find((i) => i.id === item.directIngredientId);
        baseCost = ing ? ing.costUSD : item.manualCostUSD || 0;
      } else if (item.itemType === 'combo' && item.comboItems && item.comboItems.length > 0) {
        baseCost = item.comboItems.reduce((sum, comp) => {
          const sub = menuItems.find((m) => m.id === comp.menuItemId);
          if (!sub) return sum;
          return sum + getItemCostUSD(sub, 'comer_aqui') * comp.qty;
        }, 0);
        if (baseCost === 0 && item.manualCostUSD) baseCost = item.manualCostUSD;
      } else if (item.recipe && item.recipe.length > 0) {
        baseCost = item.recipe.reduce((sum, r) => {
          const ing = ingredients.find((i) => i.id === r.ingredientId);
          return sum + (ing ? ing.costUSD * r.qty : 0);
        }, 0);
      } else {
        baseCost = item.manualCostUSD || 0;
      }

      // Empaques solo suman costo en Para llevar o Delivery
      if (
        (modality === 'para_llevar' || modality === 'delivery') &&
        item.packagingRecipe &&
        item.packagingRecipe.length > 0
      ) {
        const packCost = item.packagingRecipe.reduce((sum, r) => {
          const ing = ingredients.find((i) => i.id === r.ingredientId);
          return sum + (ing ? ing.costUSD * r.qty : 0);
        }, 0);
        baseCost += packCost;
      }

      return Math.round(baseCost * 100) / 100;
    },
    [ingredients, menuItems]
  );

  const getItemMarginPercent = useCallback(
    (item: MenuItem, modality: OrderModality = 'comer_aqui'): number | null => {
      const price = getItemPriceUSD(item);
      if (price <= 0) return null;
      const cost = getItemCostUSD(item, modality);
      return Math.round(((price - cost) / price) * 1000) / 10;
    },
    [getItemPriceUSD, getItemCostUSD]
  );

  const getAvailableServings = useCallback(
    (item: MenuItem): number | null => {
      if (item.itemType === 'direct_sale' && item.directIngredientId) {
        const ing = ingredients.find((i) => i.id === item.directIngredientId);
        return ing ? Math.floor(ing.stock) : null;
      }

      if (item.itemType === 'prepared' && item.recipe && item.recipe.length > 0) {
        let minServings = Infinity;
        for (const r of item.recipe) {
          const ing = ingredients.find((i) => i.id === r.ingredientId);
          if (!ing || r.qty <= 0) continue;
          const possible = Math.floor(ing.stock / r.qty);
          if (possible < minServings) minServings = possible;
        }
        return minServings === Infinity ? null : minServings;
      }

      if (item.itemType === 'combo' && item.comboItems && item.comboItems.length > 0) {
        let minServings = Infinity;
        for (const c of item.comboItems) {
          const sub = menuItems.find((m) => m.id === c.menuItemId);
          if (!sub || c.qty <= 0) continue;
          const subServings = getAvailableServings(sub);
          if (subServings !== null) {
            const possible = Math.floor(subServings / c.qty);
            if (possible < minServings) minServings = possible;
          }
        }
        return minServings === Infinity ? null : minServings;
      }

      return null;
    },
    [ingredients, menuItems]
  );

  const addCategory = async (
    data: Omit<Category, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<Category> => {
    const now = Date.now();
    const id = 'cat_' + now.toString(36) + '_' + Math.random().toString(36).substring(2, 6);
    const created: Category = {
      ...data,
      id,
      sortOrder: data.sortOrder ?? categories.length + 1,
      active: true,
      createdAt: now,
      updatedAt: now,
    };

    const next = [...categories, created];
    setCategories(next);
    foodLocalDb.saveCategories(next);

    if (db && tenant?.id && !user?.isDemo) {
      await setDoc(doc(db, 'tenants', tenant.id, 'categories', id), buildCategoryPayload(created, true));
    }
    return created;
  };

  const updateCategory = async (id: string, updates: Partial<Category>) => {
    let target: Category | undefined;
    const next = categories.map((c) => {
      if (c.id === id) {
        target = { ...c, ...updates, updatedAt: Date.now() };
        return target;
      }
      return c;
    });
    setCategories(next);
    foodLocalDb.saveCategories(next);
    if (db && tenant?.id && !user?.isDemo && target) {
      await updateDoc(doc(db, 'tenants', tenant.id, 'categories', id), buildCategoryPayload(target, false));
    }
  };

  const deleteCategory = async (id: string) => {
    const next = categories.filter((c) => c.id !== id);
    setCategories(next);
    foodLocalDb.saveCategories(next);
    if (db && tenant?.id && !user?.isDemo) {
      await deleteDoc(doc(db, 'tenants', tenant.id, 'categories', id));
    }
  };

  const addMenuItem = async (
    data: Omit<MenuItem, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<MenuItem> => {
    const now = Date.now();
    const id = 'menu_' + now.toString(36) + '_' + Math.random().toString(36).substring(2, 6);
    const cat = categories.find((c) => c.id === data.categoryId);
    const created: MenuItem = {
      ...data,
      id,
      categoryName: data.categoryName || cat?.name || 'General',
      available: data.available !== false,
      showInPublicMenu: data.showInPublicMenu !== false,
      sortOrder: data.sortOrder ?? menuItems.length + 1,
      createdAt: now,
      updatedAt: now,
    };

    const next = [...menuItems, created];
    setMenuItems(next);
    foodLocalDb.saveMenuItems(next);

    if (db && tenant?.id && !user?.isDemo) {
      await setDoc(doc(db, 'tenants', tenant.id, 'menu_items', id), buildMenuItemPayload(created, true));
    }
    return created;
  };

  const updateMenuItem = async (id: string, updates: Partial<MenuItem>) => {
    let target: MenuItem | undefined;
    const next = menuItems.map((m) => {
      if (m.id === id) {
        const cat = updates.categoryId ? categories.find((c) => c.id === updates.categoryId) : undefined;
        target = {
          ...m,
          ...updates,
          categoryName: cat?.name || updates.categoryName || m.categoryName,
          updatedAt: Date.now(),
        };
        return target;
      }
      return m;
    });
    setMenuItems(next);
    foodLocalDb.saveMenuItems(next);

    if (db && tenant?.id && !user?.isDemo && target) {
      await updateDoc(doc(db, 'tenants', tenant.id, 'menu_items', id), buildMenuItemPayload(target, false));
    }
  };

  const deleteMenuItem = async (id: string) => {
    const next = menuItems.filter((m) => m.id !== id);
    setMenuItems(next);
    foodLocalDb.saveMenuItems(next);
    if (db && tenant?.id && !user?.isDemo) {
      await deleteDoc(doc(db, 'tenants', tenant.id, 'menu_items', id));
    }
  };

  const toggleItemAvailable = async (id: string, available: boolean) => {
    const next = menuItems.map((m) =>
      m.id === id ? { ...m, available, updatedAt: Date.now() } : m
    );
    setMenuItems(next);
    foodLocalDb.saveMenuItems(next);

    if (db && tenant?.id && !user?.isDemo) {
      await updateDoc(doc(db, 'tenants', tenant.id, 'menu_items', id), {
        available,
        updatedAt: nowTimestamp(),
      });
      // Si el menú público existe con ese slug, sincronizar disponibilidad
      if (tenant.slug) {
        updateDoc(doc(db, 'publicMenus', tenant.slug, 'items', id), {
          available,
          updatedAt: nowTimestamp(),
        }).catch(() => {});
      }
    }
  };

  const addExtra = async (data: Omit<Extra, 'id' | 'createdAt' | 'updatedAt'>): Promise<Extra> => {
    const now = Date.now();
    const id = 'ext_' + now.toString(36) + '_' + Math.random().toString(36).substring(2, 6);
    const created: Extra = {
      ...data,
      id,
      available: data.available !== false,
      sortOrder: data.sortOrder ?? extras.length + 1,
      createdAt: now,
      updatedAt: now,
    };

    const next = [...extras, created];
    setExtras(next);
    foodLocalDb.saveExtras(next);

    if (db && tenant?.id && !user?.isDemo) {
      await setDoc(doc(db, 'tenants', tenant.id, 'extras', id), buildExtraPayload(created, true));
    }
    return created;
  };

  const updateExtra = async (id: string, updates: Partial<Extra>) => {
    let target: Extra | undefined;
    const next = extras.map((e) => {
      if (e.id === id) {
        target = { ...e, ...updates, updatedAt: Date.now() };
        return target;
      }
      return e;
    });
    setExtras(next);
    foodLocalDb.saveExtras(next);

    if (db && tenant?.id && !user?.isDemo && target) {
      await updateDoc(doc(db, 'tenants', tenant.id, 'extras', id), buildExtraPayload(target, false));
    }
  };

  const deleteExtra = async (id: string) => {
    const next = extras.filter((e) => e.id !== id);
    setExtras(next);
    foodLocalDb.saveExtras(next);
    if (db && tenant?.id && !user?.isDemo) {
      await deleteDoc(doc(db, 'tenants', tenant.id, 'extras', id));
    }
  };

  const toggleExtraAvailable = async (id: string, available: boolean) => {
    const next = extras.map((e) =>
      e.id === id ? { ...e, available, updatedAt: Date.now() } : e
    );
    setExtras(next);
    foodLocalDb.saveExtras(next);

    if (db && tenant?.id && !user?.isDemo) {
      await updateDoc(doc(db, 'tenants', tenant.id, 'extras', id), {
        available,
        updatedAt: nowTimestamp(),
      });
    }
  };

  const seedStarterTemplate = async () => {
    const starter = buildVenezuelanFastFoodStarter();
    await seedStarterIngredients();

    if (db && tenant?.id && !user?.isDemo) {
      for (const cat of starter.categories) {
        if (!categories.some((c) => c.id === cat.id)) {
          await setDoc(doc(db, 'tenants', tenant.id, 'categories', cat.id), buildCategoryPayload(cat, true));
        }
      }
      for (const ext of starter.extras) {
        if (!extras.some((e) => e.id === ext.id)) {
          await setDoc(doc(db, 'tenants', tenant.id, 'extras', ext.id), buildExtraPayload(ext, true));
        }
      }
      for (const item of starter.menuItems) {
        if (!menuItems.some((m) => m.id === item.id)) {
          await setDoc(doc(db, 'tenants', tenant.id, 'menu_items', item.id), buildMenuItemPayload(item, true));
        }
      }
    } else {
      setCategories(starter.categories);
      setExtras(starter.extras);
      setMenuItems(starter.menuItems);
      foodLocalDb.saveCategories(starter.categories);
      foodLocalDb.saveExtras(starter.extras);
      foodLocalDb.saveMenuItems(starter.menuItems);
    }
  };

  return (
    <MenuContext.Provider
      value={{
        categories,
        menuItems,
        extras,
        addCategory,
        updateCategory,
        deleteCategory,
        addMenuItem,
        updateMenuItem,
        deleteMenuItem,
        toggleItemAvailable,
        addExtra,
        updateExtra,
        deleteExtra,
        toggleExtraAvailable,
        getItemPriceUSD,
        getItemPriceVES,
        getExtraPriceUSD,
        getExtraPriceVES,
        getItemCostUSD,
        getItemMarginPercent,
        getAvailableServings,
        seedStarterTemplate,
      }}
    >
      {children}
    </MenuContext.Provider>
  );
};

export const useMenu = () => {
  const ctx = useContext(MenuContext);
  if (!ctx) throw new Error('useMenu debe usarse dentro de MenuProvider');
  return ctx;
};
