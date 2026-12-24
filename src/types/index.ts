export type TenantStatus = 'pendiente' | 'trial' | 'activo' | 'inactivo';

export type StaffRole = 'cajero' | 'mesonero' | 'cocina';
export type UserRole = 'owner' | StaffRole;

export interface StaffMember {
  id: string;
  email: string;
  name: string;
  role: StaffRole;
  active: boolean;
  createdAt: number;
}

export interface DeliveryZone {
  id: string;
  name: string;
  feeUSD: number;
}

export interface TenantExchangeRateConfig {
  rate: number;
  source: string;
  manualOverride: boolean;
  updatedAt?: number;
  bcvRate?: number;
  euroRate?: number;
  usdtRate?: number;
}

export interface TenantSettings {
  tablesEnabled: boolean;
  tablesList: string[];
  fiadoEnabled: boolean;
  casheaEnabled: boolean;
  tipEnabled: boolean;
  tipPercent: number;
  barcodeEnabled: boolean;
  webOrdersEnabled: boolean;
  isOpen: boolean;
  quickRemovalsDefault: string[];
  deliveryZones: DeliveryZone[];
  printKitchenCopy: boolean;
  lowMarginAlertPercent: number;
  defaultWhatsAppMsg: string;
  exchangeRateConfig?: TenantExchangeRateConfig;
  logoEmoji: string;
  accentColor: string;
  paymentMethodsEnabled: PaymentMethod[];
  scheduleText: string;
}

export interface Tenant {
  id: string;
  name: string;
  slug?: string;
  ownerName: string;
  ownerEmail: string;
  phone?: string;
  address?: string;
  status: TenantStatus;
  trialEndsAt?: number | null;
  staff?: StaffMember[];
  cashierEmails: string[];
  waiterEmails: string[];
  kitchenEmails: string[];
  settings?: TenantSettings;
  createdAt: number;
  updatedAt?: number;
}

export interface ExchangeRates {
  bcv: number;
  euro: number;
  usdt: number;
  lastUpdated: number;
  source: string;
  manualOverride: {
    active: boolean;
    rate: number;
  };
}

export type PriceAnchor = 'USD' | 'VES';

export type IngredientUnit =
  | 'unidad'
  | 'paquete'
  | 'caja'
  | 'kg'
  | 'g'
  | 'litro'
  | 'ml'
  | 'porcion';

export type MenuItemType = 'direct_sale' | 'prepared' | 'combo';

export interface Category {
  id: string;
  name: string;
  emoji?: string;
  color?: string;
  sortOrder?: number;
  active?: boolean;
  quickRemovals?: string[];
  createdAt?: number;
  updatedAt?: number;
}

export interface Ingredient {
  id: string;
  name: string;
  category?: string;
  unit: IngredientUnit;
  stock: number;
  minStock?: number;
  costUSD: number;
  packSize?: number;
  packCostUSD?: number;
  supplierId?: string;
  barcode?: string;
  isDirectSale?: boolean;
  isPackaging?: boolean;
  active?: boolean;
  createdAt?: number;
  updatedAt?: number;
}

export interface RecipeEntry {
  ingredientId: string;
  ingredientName?: string;
  qty: number;
  unit?: IngredientUnit;
}

export interface ComboComponent {
  menuItemId: string;
  menuItemName?: string;
  qty: number;
  allowVariantChoice?: boolean;
  variantCategoryId?: string;
}

export interface MenuItem {
  id: string;
  name: string;
  description?: string;
  categoryId: string;
  categoryName?: string;
  itemType: MenuItemType;
  priceAnchor?: PriceAnchor;
  priceUSD: number;
  priceVES?: number;
  manualCostUSD?: number;
  computedCostUSD?: number;
  directIngredientId?: string;
  recipe?: RecipeEntry[];
  packagingRecipe?: RecipeEntry[];
  comboItems?: ComboComponent[];
  extraIds?: string[];
  quickRemovals?: string[];
  emoji?: string;
  imageWebp?: string;
  barcode?: string;
  available: boolean;
  showInPublicMenu?: boolean;
  sortOrder?: number;
  kitchenStation?: string;
  createdAt?: number;
  updatedAt?: number;
}

export interface Extra {
  id: string;
  name: string;
  priceAnchor?: PriceAnchor;
  priceUSD: number;
  priceVES?: number;
  costUSD?: number;
  ingredientId?: string;
  ingredientQty?: number;
  categoryIds?: string[];
  available: boolean;
  sortOrder?: number;
  createdAt?: number;
  updatedAt?: number;
}

export type OrderModality = 'para_llevar' | 'comer_aqui' | 'delivery';
export type KitchenStatus = 'pendiente' | 'preparando' | 'listo' | 'entregado';
export type PaymentStatus = 'abierta' | 'parcial' | 'pagada' | 'anulada';
export type OrderSource = 'pos' | 'mesonero' | 'web';

export type PaymentMethod =
  | 'usd_cash'
  | 'ves_cash'
  | 'pago_movil'
  | 'punto_venta'
  | 'biopago'
  | 'zelle'
  | 'binance_usdt'
  | 'cashea'
  | 'fiado';

export interface PaymentSplit {
  method: PaymentMethod;
  amountUSD: number;
  amountVES: number;
  reference?: string;
  verified?: boolean;
}

export interface SelectedExtraSnapshot {
  extraId: string;
  name: string;
  priceUSD: number;
  costUSD: number;
}

export interface OrderItemSnapshot {
  lineId: string;
  menuItemId: string;
  name: string;
  quantity: number;
  unitPriceUSD: number;
  unitCostUSD: number;
  extras: SelectedExtraSnapshot[];
  removals: string[];
  notes?: string;
  lineTotalUSD: number;
  sentToKitchen?: boolean;
}

export interface ShiftSummary {
  totalSalesUSD: number;
  totalSalesVES: number;
  totalDeliveryUSD: number;
  totalTipsUSD: number;
  totalCostUSD: number;
  totalExpensesUSD: number;
  totalWastesUSD: number;
  netProfitUSD: number;
  ticketsCount: number;
  byPaymentMethodUSD: Record<string, number>;
  byPaymentMethodVES: Record<string, number>;
  byModalityCount: Record<OrderModality, number>;
  driverPayouts: { driverId: string; driverName: string; deliveries: number; totalUSD: number }[];
}

export interface Shift {
  id: string;
  name: string;
  status: 'abierto' | 'cerrado';
  openedByUid: string;
  openedByName: string;
  openedByEmail?: string;
  openedAt: number;
  closedByUid?: string;
  closedByName?: string;
  closedAt?: number;
  openingCashUSD: number;
  openingCashVES: number;
  closingCashUSD?: number;
  closingCashVES?: number;
  exchangeRate?: number;
  lastOrderNumber?: number;
  summary?: ShiftSummary;
  notes?: string;
  updatedAt?: number;
}

export interface Order {
  id: string;
  orderNumber: number;
  shiftId: string;
  modality: OrderModality;
  tableName?: string;
  customerName?: string;
  customerPhone?: string;
  customerAddress?: string;
  driverId?: string;
  driverName?: string;
  deliveryFeeUSD?: number;
  deliveryFeeVES?: number;
  items: OrderItemSnapshot[];
  subtotalUSD: number;
  tipUSD?: number;
  totalUSD: number;
  exchangeRate?: number;
  kitchenStatus: KitchenStatus;
  paymentStatus: PaymentStatus;
  source?: OrderSource;
  webOrderId?: string;
  saleIds?: string[];
  notes?: string;
  createdByUid: string;
  createdByName?: string;
  createdByRole?: 'owner' | 'cajero' | 'mesonero';
  createdAt: number;
  kitchenUpdatedAt?: number;
  updatedAt?: number;
}

export interface WebOrder {
  id: string;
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
  totalVES?: number;
  exchangeRate?: number;
  notes?: string;
  status: 'pendiente' | 'aceptado' | 'rechazado';
  acceptedOrderId?: string;
  processedByUid?: string;
  processedByName?: string;
  rejectionReason?: string;
  createdAt: number;
  updatedAt?: number;
}

export interface SaleTicket {
  id: string;
  ticketNumber: number;
  shiftId: string;
  orderId?: string;
  modality: OrderModality;
  items: OrderItemSnapshot[];
  subtotalUSD: number;
  discountUSD?: number;
  tipUSD?: number;
  deliveryFeeUSD?: number;
  deliveryFeeVES?: number;
  totalUSD: number;
  totalVES?: number;
  totalCostUSD?: number;
  exchangeRate: number;
  payments: PaymentSplit[];
  paymentVerified?: boolean;
  changeUSD?: number;
  changeVES?: number;
  status: 'completada' | 'anulada';
  voidReason?: string;
  voidedByUid?: string;
  voidedAt?: number;
  driverId?: string;
  driverName?: string;
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  tableName?: string;
  cashierUid: string;
  cashierName?: string;
  notes?: string;
  timestamp: number;
  updatedAt?: number;
}

export interface Driver {
  id: string;
  name: string;
  phone?: string;
  whatsapp?: string;
  plate?: string;
  type?: 'propio' | 'aliado';
  notes?: string;
  active: boolean;
  createdAt?: number;
  updatedAt?: number;
}

export type ExpenseCategory =
  | 'gas_bombona'
  | 'hielo'
  | 'mercado_dia'
  | 'empaques'
  | 'motorizados'
  | 'personal'
  | 'proveedor'
  | 'gasolina_planta'
  | 'servicios'
  | 'mantenimiento'
  | 'otro';

export interface Expense {
  id: string;
  shiftId?: string;
  category: ExpenseCategory;
  description: string;
  amountUSD: number;
  amountVES?: number;
  currency: 'USD' | 'VES';
  paymentMethod: string;
  exchangeRate?: number;
  createdByUid: string;
  createdByName?: string;
  notes?: string;
  timestamp: number;
  updatedAt?: number;
}

export type WasteReason =
  | 'comida_personal'
  | 'error_cocina'
  | 'cortesia'
  | 'danado'
  | 'vencido'
  | 'otro';

export interface Waste {
  id: string;
  shiftId?: string;
  itemType: 'menu_item' | 'ingredient';
  itemId: string;
  itemName: string;
  quantity: number;
  unit?: string;
  costUSD: number;
  reason: WasteReason;
  notes?: string;
  createdByUid: string;
  createdByName?: string;
  timestamp: number;
  updatedAt?: number;
}

export interface Supplier {
  id: string;
  name: string;
  contactName?: string;
  phone?: string;
  whatsapp?: string;
  rif?: string;
  address?: string;
  notes?: string;
  balanceDueUSD?: number;
  active?: boolean;
  createdAt?: number;
  updatedAt?: number;
}

export interface PurchaseItem {
  ingredientId: string;
  ingredientName: string;
  quantity: number;
  unitCostUSD: number;
  isPack?: boolean;
  packSize?: number;
}

export interface Purchase {
  id: string;
  supplierId?: string;
  supplierName: string;
  invoiceRef?: string;
  items: PurchaseItem[];
  totalUSD: number;
  paidUSD: number;
  balanceUSD?: number;
  paymentStatus: 'pagada' | 'parcial' | 'credito';
  paymentMethod?: string;
  exchangeRate?: number;
  notes?: string;
  createdByUid: string;
  timestamp: number;
  updatedAt?: number;
}

export interface Customer {
  id: string;
  name: string;
  phone?: string;
  whatsapp?: string;
  address?: string;
  reference?: string;
  deliveryZone?: string;
  balanceUSD: number;
  creditLimitUSD?: number;
  notes?: string;
  active?: boolean;
  createdAt?: number;
  updatedAt?: number;
}

export type CreditTxType =
  | 'cargo_fiado'
  | 'cargo_cashea'
  | 'abono'
  | 'saldo_favor'
  | 'uso_saldo'
  | 'ajuste';

export interface CreditTransaction {
  id: string;
  customerId: string;
  customerName?: string;
  shiftId?: string;
  saleId?: string;
  type: CreditTxType;
  amountUSD: number;
  amountVES?: number;
  exchangeRate?: number;
  paymentMethod?: string;
  paymentRef?: string;
  balanceAfterUSD?: number;
  notes?: string;
  createdByUid: string;
  createdByName?: string;
  timestamp: number;
}

export type ActiveTab =
  | 'pos'
  | 'kds'
  | 'web_orders'
  | 'shifts'
  | 'menu'
  | 'pantry'
  | 'reports'
  | 'settings';
