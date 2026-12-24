import {
  Expense,
  Ingredient,
  OrderModality,
  PaymentMethod,
  SaleTicket,
  ShiftSummary,
  Waste,
} from '../types';

export interface DriverPayoutRow {
  driverId: string;
  driverName: string;
  deliveries: number;
  totalUSD: number;
  totalVES: number;
}

export interface ChannelBreakdown {
  method: PaymentMethod;
  label: string;
  amountUSD: number;
  amountVES: number;
  ticketsCount: number;
}

export interface TopProductRow {
  name: string;
  quantity: number;
  totalUSD: number;
}

export interface DailyBarPoint {
  label: string;
  dateKey: string;
  totalUSD: number;
  tickets: number;
}

export interface FoodAnalyticsReport {
  ticketsCount: number;
  foodSalesUSD: number;
  deliveryUSD: number;
  tipsUSD: number;
  discountsUSD: number;
  grandTotalUSD: number;
  grandTotalVES: number;
  totalCostUSD: number;
  grossProfitUSD: number;
  expensesUSD: number;
  wastesUSD: number;
  netProfitUSD: number;
  marginPercent: number;
  averageTicketUSD: number;
  unverifiedPaymentsCount: number;
  channels: ChannelBreakdown[];
  driverPayouts: DriverPayoutRow[];
  byModality: Record<OrderModality, { count: number; totalUSD: number }>;
  topItems: TopProductRow[];
  topExtras: TopProductRow[];
  expensesByCategory: Record<string, number>;
  dailyBars: DailyBarPoint[];
  lowStockIngredients: Ingredient[];
}

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  usd_cash: 'Efectivo $',
  ves_cash: 'Efectivo Bs',
  pago_movil: 'Pago Móvil',
  punto_venta: 'Punto de Venta',
  biopago: 'BioPago',
  zelle: 'Zelle',
  binance_usdt: 'Binance / USDT',
  cashea: 'Cashea',
  fiado: 'Fiado',
};

const ALL_METHODS: PaymentMethod[] = [
  'usd_cash',
  'ves_cash',
  'pago_movil',
  'punto_venta',
  'biopago',
  'zelle',
  'binance_usdt',
  'cashea',
  'fiado',
];

function r2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function computeFoodReport(
  salesInput: SaleTicket[],
  expensesInput: Expense[],
  wastesInput: Waste[],
  ingredients: Ingredient[] = []
): FoodAnalyticsReport {
  const validSales = salesInput.filter((s) => s.status === 'completada');

  let foodSalesUSD = 0;
  let deliveryUSD = 0;
  let tipsUSD = 0;
  let discountsUSD = 0;
  let grandTotalUSD = 0;
  let grandTotalVES = 0;
  let totalCostUSD = 0;
  let unverifiedPaymentsCount = 0;

  const channelMap = new Map<PaymentMethod, { usd: number; ves: number; tickets: Set<string> }>();
  ALL_METHODS.forEach((m) => channelMap.set(m, { usd: 0, ves: 0, tickets: new Set() }));

  const driverMap = new Map<string, DriverPayoutRow>();
  const byModality: Record<OrderModality, { count: number; totalUSD: number }> = {
    para_llevar: { count: 0, totalUSD: 0 },
    comer_aqui: { count: 0, totalUSD: 0 },
    delivery: { count: 0, totalUSD: 0 },
  };
  const itemMap = new Map<string, TopProductRow>();
  const extraMap = new Map<string, TopProductRow>();

  for (const s of validSales) {
    const foodNet = Math.max(0, s.subtotalUSD - (s.discountUSD || 0));
    foodSalesUSD += foodNet;
    deliveryUSD += s.deliveryFeeUSD || 0;
    tipsUSD += s.tipUSD || 0;
    discountsUSD += s.discountUSD || 0;
    grandTotalUSD += s.totalUSD;
    grandTotalVES += s.totalVES || s.totalUSD * s.exchangeRate;
    totalCostUSD += s.totalCostUSD || 0;

    if (s.paymentVerified === false || s.payments.some((p) => p.verified === false)) {
      unverifiedPaymentsCount++;
    }

    byModality[s.modality].count += 1;
    byModality[s.modality].totalUSD = r2(byModality[s.modality].totalUSD + s.totalUSD);

    // Arqueo por canal (descontando vuelto en efectivo si corresponde)
    for (const p of s.payments) {
      const bucket = channelMap.get(p.method);
      if (bucket) {
        bucket.usd += p.amountUSD;
        bucket.ves += p.amountVES;
        bucket.tickets.add(s.id);
      }
    }
    if (s.changeUSD && s.changeUSD > 0) {
      const cashUsdBucket = channelMap.get('usd_cash');
      if (cashUsdBucket && cashUsdBucket.usd >= s.changeUSD) {
        cashUsdBucket.usd -= s.changeUSD;
      }
    }

    // Liquidación de motorizados
    if (s.modality === 'delivery' && (s.deliveryFeeUSD || 0) > 0) {
      const dKey = s.driverId || 'sin_asignar';
      const dName = s.driverName || 'Delivery sin motorizado asignado';
      const cur = driverMap.get(dKey) || {
        driverId: dKey,
        driverName: dName,
        deliveries: 0,
        totalUSD: 0,
        totalVES: 0,
      };
      cur.deliveries += 1;
      cur.totalUSD = r2(cur.totalUSD + (s.deliveryFeeUSD || 0));
      cur.totalVES = r2(cur.totalVES + (s.deliveryFeeVES || (s.deliveryFeeUSD || 0) * s.exchangeRate));
      driverMap.set(dKey, cur);
    }

    // Top platos & extras
    for (const it of s.items) {
      const prev = itemMap.get(it.name) || { name: it.name, quantity: 0, totalUSD: 0 };
      prev.quantity += it.quantity;
      prev.totalUSD = r2(prev.totalUSD + it.lineTotalUSD);
      itemMap.set(it.name, prev);

      for (const ex of it.extras) {
        const prevEx = extraMap.get(ex.name) || { name: ex.name, quantity: 0, totalUSD: 0 };
        prevEx.quantity += it.quantity;
        prevEx.totalUSD = r2(prevEx.totalUSD + ex.priceUSD * it.quantity);
        extraMap.set(ex.name, prevEx);
      }
    }
  }

  const expensesUSD = r2(expensesInput.reduce((s, e) => s + e.amountUSD, 0));
  const wastesUSD = r2(wastesInput.reduce((s, w) => s + w.costUSD, 0));

  const expensesByCategory: Record<string, number> = {};
  for (const e of expensesInput) {
    expensesByCategory[e.category] = r2((expensesByCategory[e.category] || 0) + e.amountUSD);
  }

  foodSalesUSD = r2(foodSalesUSD);
  deliveryUSD = r2(deliveryUSD);
  tipsUSD = r2(tipsUSD);
  discountsUSD = r2(discountsUSD);
  grandTotalUSD = r2(grandTotalUSD);
  grandTotalVES = r2(grandTotalVES);
  totalCostUSD = r2(totalCostUSD);

  const grossProfitUSD = r2(foodSalesUSD - totalCostUSD);
  const netProfitUSD = r2(grossProfitUSD - expensesUSD - wastesUSD);
  const marginPercent = foodSalesUSD > 0 ? r2((netProfitUSD / foodSalesUSD) * 100) : 0;
  const averageTicketUSD = validSales.length > 0 ? r2(grandTotalUSD / validSales.length) : 0;

  const channels: ChannelBreakdown[] = ALL_METHODS.map((m) => {
    const b = channelMap.get(m)!;
    return {
      method: m,
      label: PAYMENT_METHOD_LABELS[m],
      amountUSD: r2(b.usd),
      amountVES: r2(b.ves),
      ticketsCount: b.tickets.size,
    };
  });

  const driverPayouts = Array.from(driverMap.values()).sort((a, b) => b.totalUSD - a.totalUSD);
  const topItems = Array.from(itemMap.values()).sort((a, b) => b.quantity - a.quantity);
  const topExtras = Array.from(extraMap.values()).sort((a, b) => b.quantity - a.quantity);

  // Curva últimos 7 días
  const dailyBars: DailyBarPoint[] = [];
  const today = new Date();
  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);
    const key = d.toISOString().slice(0, 10);
    const dayLabel = d.toLocaleDateString('es-VE', { weekday: 'short', day: '2-digit' });
    const daySales = validSales.filter((s) => new Date(s.timestamp).toISOString().slice(0, 10) === key);
    dailyBars.push({
      label: dayLabel,
      dateKey: key,
      totalUSD: r2(daySales.reduce((acc, s) => acc + s.totalUSD, 0)),
      tickets: daySales.length,
    });
  }

  const lowStockIngredients = ingredients.filter(
    (i) => i.minStock !== undefined && i.stock <= i.minStock
  );

  return {
    ticketsCount: validSales.length,
    foodSalesUSD,
    deliveryUSD,
    tipsUSD,
    discountsUSD,
    grandTotalUSD,
    grandTotalVES,
    totalCostUSD,
    grossProfitUSD,
    expensesUSD,
    wastesUSD,
    netProfitUSD,
    marginPercent,
    averageTicketUSD,
    unverifiedPaymentsCount,
    channels,
    driverPayouts,
    byModality,
    topItems,
    topExtras,
    expensesByCategory,
    dailyBars,
    lowStockIngredients,
  };
}

export function toShiftSummary(report: FoodAnalyticsReport): ShiftSummary {
  const byPaymentMethodUSD: Record<string, number> = {};
  const byPaymentMethodVES: Record<string, number> = {};
  report.channels.forEach((c) => {
    if (c.amountUSD > 0) {
      byPaymentMethodUSD[c.method] = c.amountUSD;
      byPaymentMethodVES[c.method] = c.amountVES;
    }
  });

  return {
    totalSalesUSD: report.foodSalesUSD,
    totalSalesVES: report.grandTotalVES,
    totalDeliveryUSD: report.deliveryUSD,
    totalTipsUSD: report.tipsUSD,
    totalCostUSD: report.totalCostUSD,
    totalExpensesUSD: report.expensesUSD,
    totalWastesUSD: report.wastesUSD,
    netProfitUSD: report.netProfitUSD,
    ticketsCount: report.ticketsCount,
    byPaymentMethodUSD,
    byPaymentMethodVES,
    byModalityCount: {
      para_llevar: report.byModality.para_llevar.count,
      comer_aqui: report.byModality.comer_aqui.count,
      delivery: report.byModality.delivery.count,
    },
    driverPayouts: report.driverPayouts.map((d) => ({
      driverId: d.driverId,
      driverName: d.driverName,
      deliveries: d.deliveries,
      totalUSD: d.totalUSD,
    })),
  };
}
