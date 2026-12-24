import {
  Category,
  DeliveryZone,
  Extra,
  MenuItem,
  OrderItemSnapshot,
  Tenant,
  TenantSettings,
} from '../types';
import { db } from './firebase';
import { nowTimestamp, toMillis } from './firestoreDates';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  DocumentData,
} from 'firebase/firestore';

export interface PublicMenuExtra {
  id: string;
  name: string;
  priceUSD: number;
}

export interface PublicMenuCategory {
  id: string;
  name: string;
  emoji?: string;
}

export interface PublicMenuDoc {
  tenantId: string;
  businessName: string;
  slug: string;
  phone?: string;
  address?: string;
  scheduleText?: string;
  isOpen: boolean;
  webOrdersEnabled: boolean;
  exchangeRate: number;
  currencyUpdatedAt?: number;
  deliveryZones: DeliveryZone[];
  paymentMethodsEnabled: string[];
  categories: PublicMenuCategory[];
  logoEmoji: string;
  accentColor: string;
  updatedAt?: number;
}

export interface PublicMenuItemDoc {
  id: string;
  name: string;
  description?: string;
  categoryId: string;
  categoryName?: string;
  itemType?: 'direct_sale' | 'prepared' | 'combo';
  priceAnchor?: 'USD' | 'VES';
  priceUSD: number;
  priceVES?: number;
  extras: PublicMenuExtra[];
  quickRemovals: string[];
  available: boolean;
  emoji?: string;
  imageWebp?: string;
  sortOrder?: number;
}

/**
 * Publica o actualiza la proyección pública segura del Menú Digital en /publicMenus/{slug}
 * (Sin costos, sin recetas, sin inventario interno ni correos del personal).
 */
export async function publishPublicMenu(params: {
  tenant: Tenant;
  settings: TenantSettings;
  effectiveRate: number;
  categories: Category[];
  menuItems: MenuItem[];
  extras: Extra[];
}): Promise<{ slug: string; itemsCount: number }> {
  const { tenant, settings, effectiveRate, categories, menuItems, extras } = params;
  if (!db) throw new Error('Firebase no está configurado.');
  const slug = (tenant.slug || '').trim().toLowerCase();
  if (!slug || slug.length < 3) {
    throw new Error('Primero configura un enlace corto (slug) de al menos 3 caracteres en Ajustes.');
  }

  const publicCategories: PublicMenuCategory[] = categories
    .filter((c) => c.active !== false)
    .slice(0, 40)
    .map((c) => ({
      id: c.id,
      name: c.name,
      emoji: c.emoji || '🍽️',
    }));

  const menuDocPayload: Record<string, unknown> = {
    tenantId: tenant.id,
    businessName: tenant.name.slice(0, 100),
    slug,
    isOpen: Boolean(settings.isOpen),
    webOrdersEnabled: Boolean(settings.webOrdersEnabled),
    exchangeRate: Math.max(0.0001, Number(effectiveRate) || 1),
    currencyUpdatedAt: nowTimestamp(),
    deliveryZones: (settings.deliveryZones || []).slice(0, 30),
    paymentMethodsEnabled: (settings.paymentMethodsEnabled || []).slice(0, 20),
    categories: publicCategories,
    logoEmoji: (settings.logoEmoji || '🍔').slice(0, 16),
    accentColor: (settings.accentColor || '#EA580C').slice(0, 20),
    updatedAt: nowTimestamp(),
  };

  if (tenant.phone?.trim()) menuDocPayload.phone = tenant.phone.trim().slice(0, 30);
  if (tenant.address?.trim()) menuDocPayload.address = tenant.address.trim().slice(0, 250);
  if (settings.scheduleText?.trim()) {
    menuDocPayload.scheduleText = settings.scheduleText.trim().slice(0, 200);
  }

  await setDoc(doc(db, 'publicMenus', slug), menuDocPayload, { merge: true });

  // Publicar solo los platos visibles en Menú Digital
  const visibleItems = menuItems.filter((m) => m.showInPublicMenu !== false);
  const itemsCol = collection(db, 'publicMenus', slug, 'items');

  const existingSnap = await getDocs(itemsCol);
  const visibleIds = new Set(visibleItems.map((i) => i.id));

  for (const item of visibleItems) {
    const allowedExtraIds = item.extraIds || [];
    const itemExtras: PublicMenuExtra[] = extras
      .filter(
        (ex) =>
          ex.available &&
          (allowedExtraIds.includes(ex.id) ||
            (allowedExtraIds.length === 0 && (ex.categoryIds || []).includes(item.categoryId)))
      )
      .slice(0, 40)
      .map((ex) => ({
        id: ex.id,
        name: ex.name,
        priceUSD: ex.priceUSD,
      }));

    const itemPayload: Record<string, unknown> = {
      id: item.id,
      name: item.name.slice(0, 100),
      categoryId: item.categoryId,
      itemType: item.itemType,
      priceAnchor: item.priceAnchor || 'USD',
      priceUSD: Math.max(0, Number(item.priceUSD) || 0),
      available: item.available !== false,
      extras: itemExtras,
      quickRemovals: (item.quickRemovals || []).slice(0, 30),
      sortOrder: Math.max(0, Number(item.sortOrder) || 0),
      updatedAt: nowTimestamp(),
    };
    if (item.description?.trim()) itemPayload.description = item.description.trim().slice(0, 300);
    if (item.categoryName?.trim()) itemPayload.categoryName = item.categoryName.trim().slice(0, 60);
    if (item.priceVES !== undefined && item.priceVES >= 0) itemPayload.priceVES = Number(item.priceVES);
    if (item.emoji) itemPayload.emoji = item.emoji.slice(0, 16);
    if (item.imageWebp !== undefined) itemPayload.imageWebp = item.imageWebp;

    await setDoc(doc(db, 'publicMenus', slug, 'items', item.id), itemPayload);
  }

  // Eliminar de la proyección pública ítems que fueron ocultados o borrados
  for (const oldDoc of existingSnap.docs) {
    if (!visibleIds.has(oldDoc.id)) {
      await deleteDoc(doc(db, 'publicMenus', slug, 'items', oldDoc.id));
    }
  }

  return { slug, itemsCount: visibleItems.length };
}

/**
 * Lee el Menú Digital público sin requerir login (para /m/:slug).
 */
export async function fetchPublicMenuBySlug(
  slug: string
): Promise<{ menu: PublicMenuDoc; items: PublicMenuItemDoc[] } | null> {
  if (!db) return null;
  const cleanSlug = slug.trim().toLowerCase();
  if (!cleanSlug) return null;

  const menuSnap = await getDoc(doc(db, 'publicMenus', cleanSlug));
  if (!menuSnap.exists()) return null;

  const raw = menuSnap.data() as DocumentData;
  const menu: PublicMenuDoc = {
    tenantId: raw.tenantId,
    businessName: raw.businessName || 'Local Food',
    slug: raw.slug || cleanSlug,
    phone: raw.phone || undefined,
    address: raw.address || undefined,
    scheduleText: raw.scheduleText || undefined,
    isOpen: Boolean(raw.isOpen),
    webOrdersEnabled: Boolean(raw.webOrdersEnabled),
    exchangeRate: Number(raw.exchangeRate || 1),
    currencyUpdatedAt: toMillis(raw.currencyUpdatedAt),
    deliveryZones: Array.isArray(raw.deliveryZones) ? raw.deliveryZones : [],
    paymentMethodsEnabled: Array.isArray(raw.paymentMethodsEnabled)
      ? raw.paymentMethodsEnabled
      : ['pago_movil', 'usd_cash', 'ves_cash', 'zelle'],
    categories: Array.isArray(raw.categories) ? raw.categories : [],
    logoEmoji: raw.logoEmoji || '🍔',
    accentColor: raw.accentColor || '#EA580C',
    updatedAt: toMillis(raw.updatedAt),
  };

  const itemsSnap = await getDocs(collection(db, 'publicMenus', cleanSlug, 'items'));
  const items: PublicMenuItemDoc[] = [];
  itemsSnap.forEach((d) => {
    const r = d.data();
    items.push({
      id: r.id || d.id,
      name: r.name || 'Plato',
      description: r.description || undefined,
      categoryId: r.categoryId || '',
      categoryName: r.categoryName || undefined,
      itemType: r.itemType || 'prepared',
      priceAnchor: r.priceAnchor === 'VES' ? 'VES' : 'USD',
      priceUSD: Number(r.priceUSD || 0),
      priceVES: r.priceVES !== undefined ? Number(r.priceVES) : undefined,
      extras: Array.isArray(r.extras) ? r.extras : [],
      quickRemovals: Array.isArray(r.quickRemovals) ? r.quickRemovals : [],
      available: r.available !== false,
      emoji: r.emoji || '🍔',
      imageWebp: r.imageWebp || undefined,
      sortOrder: r.sortOrder !== undefined ? Number(r.sortOrder) : 0,
    });
  });

  items.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.name.localeCompare(b.name));
  return { menu, items };
}

/**
 * Envía una Pre-orden pública desde /m/:slug hacia /tenants/{tenantId}/web_orders/{id}
 * cumpliendo estrictamente isValidWebOrder en firestore.rules.
 */
export async function submitPublicWebOrder(input: {
  tenantId: string;
  customerName: string;
  customerPhone: string;
  customerAddress?: string;
  deliveryZone?: string;
  modality: 'para_llevar' | 'delivery';
  paymentMethod: string;
  paymentRef?: string;
  items: OrderItemSnapshot[];
  subtotalUSD: number;
  deliveryFeeUSD: number;
  totalUSD: number;
  exchangeRate: number;
  notes?: string;
}): Promise<string> {
  if (!db) throw new Error('Servicio no disponible.');

  const id = 'web_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 6);
  const subtotalUSD = Math.round(Math.max(0, input.subtotalUSD) * 100) / 100;
  const deliveryFeeUSD = Math.round(Math.max(0, input.deliveryFeeUSD) * 100) / 100;
  const totalUSD = Math.round(Math.max(subtotalUSD, input.totalUSD) * 100) / 100;
  const totalVES = Math.round(totalUSD * input.exchangeRate * 100) / 100;

  const payload: Record<string, unknown> = {
    id,
    tenantId: input.tenantId,
    customerName: input.customerName.trim().slice(0, 80),
    customerPhone: input.customerPhone.trim().slice(0, 25),
    modality: input.modality,
    paymentMethod: input.paymentMethod.slice(0, 40),
    items: input.items.slice(0, 40),
    subtotalUSD,
    deliveryFeeUSD,
    totalUSD,
    totalVES,
    exchangeRate: Math.max(0.0001, input.exchangeRate),
    status: 'pendiente',
    createdAt: nowTimestamp(),
    updatedAt: nowTimestamp(),
  };

  if (input.modality === 'delivery') {
    payload.customerAddress = (input.customerAddress || '').trim().slice(0, 200);
    if (input.deliveryZone?.trim()) payload.deliveryZone = input.deliveryZone.trim().slice(0, 80);
  }
  if (input.paymentRef?.trim()) payload.paymentRef = input.paymentRef.trim().slice(0, 40);
  if (input.notes?.trim()) payload.notes = input.notes.trim().slice(0, 250);

  await setDoc(doc(db, 'tenants', input.tenantId, 'web_orders', id), payload);
  return id;
}

export function buildPublicOrderWhatsAppMessage(params: {
  businessName: string;
  customerName: string;
  customerPhone: string;
  modality: 'para_llevar' | 'delivery';
  customerAddress?: string;
  deliveryZone?: string;
  paymentMethodLabel: string;
  paymentRef?: string;
  items: OrderItemSnapshot[];
  subtotalUSD: number;
  deliveryFeeUSD: number;
  totalUSD: number;
  exchangeRate: number;
  notes?: string;
}): string {
  const lines = params.items
    .map((it) => {
      const ex = it.extras.length > 0 ? ` (+ ${it.extras.map((e) => e.name).join(', ')})` : '';
      const rem = it.removals.length > 0 ? ` [${it.removals.join(', ')}]` : '';
      const note = it.notes ? ` (${it.notes})` : '';
      return `• ${it.quantity}× ${it.name}${ex}${rem}${note} — $${it.lineTotalUSD.toFixed(2)}`;
    })
    .join('\n');

  const totalVES = Math.round(params.totalUSD * params.exchangeRate * 100) / 100;

  return `🔥 *NUEVO PEDIDO — ${params.businessName}*
👤 *Cliente:* ${params.customerName}
📞 *Tel:* ${params.customerPhone}
📦 *Modalidad:* ${params.modality === 'delivery' ? '🛵 Delivery' : '🛍️ Retirar en local'}${
    params.modality === 'delivery'
      ? `\n📍 *Dirección:* ${params.customerAddress || ''}${params.deliveryZone ? ` (${params.deliveryZone})` : ''}`
      : ''
  }

🍔 *Pedido:*
${lines}

💵 Subtotal: $${params.subtotalUSD.toFixed(2)}${
    params.deliveryFeeUSD > 0 ? `\n🛵 Delivery: $${params.deliveryFeeUSD.toFixed(2)}` : ''
  }
💰 *TOTAL:* *$${params.totalUSD.toFixed(2)}* (Bs ${totalVES.toLocaleString('es-VE', { minimumFractionDigits: 2 })})
💳 *Pago:* ${params.paymentMethodLabel}${params.paymentRef ? ` · Ref: ${params.paymentRef}` : ''}${
    params.notes ? `\n📝 *Nota:* ${params.notes}` : ''
  }`;
}
