import { Expense, Waste } from '../types';
import { FoodAnalyticsReport } from './foodAnalytics';

export interface ReportExportMeta {
  storeName: string;
  periodTitle: string;
  subtitle: string;
  hideProfit: boolean;
  includeInventoryAlerts?: boolean;
}

/**
 * Genera y descarga/comparte PDF estructurado (texto seleccionable listo para análisis con IA)
 */
export async function exportFoodReportPdf(
  report: FoodAnalyticsReport,
  expenses: Expense[],
  wastes: Waste[],
  meta: ReportExportMeta
): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const autoTableMod = await import('jspdf-autotable');
  const autoTable = autoTableMod.default;

  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  let y = 16;

  // Header
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(`ComercioPro Food — ${meta.storeName}`, 14, 12);
  doc.setFontSize(10);
  doc.setTextColor(251, 146, 60);
  doc.text(meta.periodTitle, 14, 19);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(203, 213, 225);
  doc.text(meta.subtitle, 14, 24);

  y = 36;
  doc.setTextColor(15, 23, 42);

  // KPIs Summary Table
  const kpiRows: string[][] = [
    ['Tickets cobrados', `${report.ticketsCount} (Promedio: $${report.averageTicketUSD.toFixed(2)})`],
    ['Ventas de Comida (Neto)', `$${report.foodSalesUSD.toFixed(2)}`],
    ['Delivery recaudado (Motorizados)', `$${report.deliveryUSD.toFixed(2)}`],
    ['Propinas / Servicio', `$${report.tipsUSD.toFixed(2)}`],
    [
      'Total Recaudado (USD / Bs)',
      `$${report.grandTotalUSD.toFixed(2)}  /  Bs ${report.grandTotalVES.toLocaleString('es-VE', { minimumFractionDigits: 2 })}`,
    ],
    ['Gastos de Caja', `-$${report.expensesUSD.toFixed(2)}`],
    ['Mermas / Consumo Personal', `-$${report.wastesUSD.toFixed(2)}`],
  ];

  if (!meta.hideProfit) {
    kpiRows.push(['Costo de Insumos / Recetas', `-$${report.totalCostUSD.toFixed(2)}`]);
    kpiRows.push([
      'GANANCIA NETA REAL',
      `$${report.netProfitUSD.toFixed(2)} (Margen: ${report.marginPercent.toFixed(1)}%)`,
    ]);
  }

  autoTable(doc, {
    startY: y,
    head: [['Indicador Clave', 'Valor']],
    body: kpiRows,
    theme: 'grid',
    headStyles: { fillColor: [234, 88, 12], textColor: 255, fontStyle: 'bold' },
    styles: { fontSize: 9 },
  });

  y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || y) + 8;

  // Arqueo por canal
  const activeChannels = report.channels.filter((c) => c.amountUSD > 0 || c.amountVES > 0);
  if (activeChannels.length > 0) {
    autoTable(doc, {
      startY: y,
      head: [['Canal de Pago', 'Tickets', 'Monto USD', 'Monto Bs']],
      body: activeChannels.map((c) => [
        c.label,
        String(c.ticketsCount),
        `$${c.amountUSD.toFixed(2)}`,
        `Bs ${c.amountVES.toLocaleString('es-VE', { minimumFractionDigits: 2 })}`,
      ]),
      theme: 'striped',
      headStyles: { fillColor: [15, 23, 42], textColor: 255 },
      styles: { fontSize: 9 },
    });
    y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || y) + 8;
  }

  // Liquidación de Motorizados
  if (report.driverPayouts.length > 0) {
    autoTable(doc, {
      startY: y,
      head: [['Liquidación Motorizados', 'Carreras', 'Total a Pagar USD', 'Ref. Bs']],
      body: report.driverPayouts.map((d) => [
        d.driverName,
        String(d.deliveries),
        `$${d.totalUSD.toFixed(2)}`,
        `Bs ${d.totalVES.toLocaleString('es-VE', { minimumFractionDigits: 2 })}`,
      ]),
      theme: 'striped',
      headStyles: { fillColor: [217, 119, 6], textColor: 255 },
      styles: { fontSize: 9 },
    });
    y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || y) + 8;
  }

  // Modalidades + Top Platos
  autoTable(doc, {
    startY: y,
    head: [['Modalidad', 'Pedidos', 'Total USD']],
    body: [
      ['Para llevar', String(report.byModality.para_llevar.count), `$${report.byModality.para_llevar.totalUSD.toFixed(2)}`],
      ['Comer aquí / Mesas', String(report.byModality.comer_aqui.count), `$${report.byModality.comer_aqui.totalUSD.toFixed(2)}`],
      ['Delivery', String(report.byModality.delivery.count), `$${report.byModality.delivery.totalUSD.toFixed(2)}`],
    ],
    theme: 'grid',
    headStyles: { fillColor: [51, 65, 85], textColor: 255 },
    styles: { fontSize: 9 },
  });
  y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || y) + 8;

  if (report.topItems.length > 0) {
    autoTable(doc, {
      startY: y,
      head: [['Top Platos / Bebidas', 'Cant.', 'Facturación USD']],
      body: report.topItems.slice(0, 15).map((p) => [p.name, String(p.quantity), `$${p.totalUSD.toFixed(2)}`]),
      theme: 'striped',
      headStyles: { fillColor: [15, 23, 42], textColor: 255 },
      styles: { fontSize: 8.5 },
    });
    y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || y) + 8;
  }

  if (expenses.length > 0) {
    autoTable(doc, {
      startY: y,
      head: [['Gastos de Caja', 'Categoría', 'Monto USD']],
      body: expenses.slice(0, 25).map((e) => [e.description, e.category, `-$${e.amountUSD.toFixed(2)}`]),
      theme: 'striped',
      headStyles: { fillColor: [190, 18, 60], textColor: 255 },
      styles: { fontSize: 8.5 },
    });
    y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || y) + 8;
  }

  if (wastes.length > 0) {
    autoTable(doc, {
      startY: y,
      head: [['Mermas / Consumo', 'Motivo', 'Cant.', 'Costo USD']],
      body: wastes.slice(0, 20).map((w) => [
        w.itemName,
        w.reason,
        `${w.quantity} ${w.unit || 'u'}`,
        `-$${w.costUSD.toFixed(2)}`,
      ]),
      theme: 'striped',
      headStyles: { fillColor: [127, 29, 29], textColor: 255 },
      styles: { fontSize: 8.5 },
    });
    y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || y) + 8;
  }

  if (meta.includeInventoryAlerts && report.lowStockIngredients.length > 0) {
    autoTable(doc, {
      startY: y,
      head: [['Alerta Stock Bajo en Despensa', 'Stock Actual', 'Mínimo']],
      body: report.lowStockIngredients.map((i) => [
        i.name,
        `${i.stock} ${i.unit}`,
        `${i.minStock ?? 0} ${i.unit}`,
      ]),
      theme: 'grid',
      headStyles: { fillColor: [180, 83, 9], textColor: 255 },
      styles: { fontSize: 8.5 },
    });
  }

  const safeFile = `ComercioProFood_${meta.periodTitle.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;

  // Web Share API en móvil o descarga directa en PC
  try {
    const blob = doc.output('blob');
    const file = new File([blob], safeFile, { type: 'application/pdf' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ title: meta.periodTitle, files: [file] });
      return;
    }
  } catch {
    // Fallback to direct download
  }
  doc.save(safeFile);
}

/**
 * Exporta CSV con BOM UTF-8 compatible con Excel / Google Sheets
 */
export function exportFoodReportCsv(report: FoodAnalyticsReport, meta: ReportExportMeta): void {
  const lines: string[][] = [
    ['ComercioPro Food', meta.storeName],
    ['Reporte', meta.periodTitle],
    ['Detalle', meta.subtitle],
    [],
    ['INDICADOR', 'VALOR USD', 'VALOR BS'],
    ['Tickets cobrados', String(report.ticketsCount), ''],
    ['Ventas de Comida', report.foodSalesUSD.toFixed(2), ''],
    ['Delivery (Motorizados)', report.deliveryUSD.toFixed(2), ''],
    ['Propinas / Servicio', report.tipsUSD.toFixed(2), ''],
    ['Total Recaudado', report.grandTotalUSD.toFixed(2), report.grandTotalVES.toFixed(2)],
    ['Gastos de Caja', (-report.expensesUSD).toFixed(2), ''],
    ['Mermas', (-report.wastesUSD).toFixed(2), ''],
  ];

  if (!meta.hideProfit) {
    lines.push(['Costo Recetas / Insumos', (-report.totalCostUSD).toFixed(2), '']);
    lines.push(['Ganancia Neta Real', report.netProfitUSD.toFixed(2), `${report.marginPercent}%`]);
  }

  lines.push([], ['ARQUEO POR CANAL', 'USD', 'BS']);
  report.channels
    .filter((c) => c.amountUSD > 0 || c.amountVES > 0)
    .forEach((c) => lines.push([c.label, c.amountUSD.toFixed(2), c.amountVES.toFixed(2)]));

  if (report.driverPayouts.length > 0) {
    lines.push([], ['LIQUIDACION MOTORIZADOS', 'CARRERAS', 'TOTAL USD']);
    report.driverPayouts.forEach((d) =>
      lines.push([d.driverName, String(d.deliveries), d.totalUSD.toFixed(2)])
    );
  }

  if (report.topItems.length > 0) {
    lines.push([], ['TOP PLATOS', 'CANTIDAD', 'TOTAL USD']);
    report.topItems.forEach((p) => lines.push([p.name, String(p.quantity), p.totalUSD.toFixed(2)]));
  }

  const csv =
    '\uFEFF' +
    lines
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ComercioProFood_${meta.periodTitle.replace(/[^a-zA-Z0-9_-]/g, '_')}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Texto formateado de cierre de turno / período para enviar por WhatsApp al dueño
 */
export function buildReportWhatsAppText(
  report: FoodAnalyticsReport,
  meta: ReportExportMeta
): string {
  const channelLines = report.channels
    .filter((c) => c.amountUSD > 0 || c.amountVES > 0)
    .map(
      (c) =>
        `• ${c.label}: $${c.amountUSD.toFixed(2)} (Bs ${c.amountVES.toLocaleString('es-VE', { minimumFractionDigits: 2 })})`
    )
    .join('\n');

  const driverLines =
    report.driverPayouts.length > 0
      ? `\n\n🛵 *Liquidación Motorizados:*\n` +
        report.driverPayouts
          .map((d) => `• ${d.driverName}: ${d.deliveries} carreras → *$${d.totalUSD.toFixed(2)}*`)
          .join('\n')
      : '';

  const topLines =
    report.topItems.length > 0
      ? `\n\n🍔 *Top Platos Vendidos:*\n` +
        report.topItems
          .slice(0, 10)
          .map((p) => `• ${p.quantity}× ${p.name} ($${p.totalUSD.toFixed(2)})`)
          .join('\n')
      : '';

  return `📊 *${meta.periodTitle.toUpperCase()} — ${meta.storeName}*
🗓️ ${meta.subtitle}

💵 *Ventas de Comida:* $${report.foodSalesUSD.toFixed(2)}
🛵 *Delivery (Motorizados):* $${report.deliveryUSD.toFixed(2)}
💰 *Total Recaudado:* *$${report.grandTotalUSD.toFixed(2)}* (Bs ${report.grandTotalVES.toLocaleString('es-VE', { minimumFractionDigits: 2 })})
🧾 *Tickets:* ${report.ticketsCount} (Llevar: ${report.byModality.para_llevar.count} · Aquí: ${report.byModality.comer_aqui.count} · Delivery: ${report.byModality.delivery.count})
${report.expensesUSD > 0 ? `💸 *Gastos de Caja:* -$${report.expensesUSD.toFixed(2)}\n` : ''}${report.wastesUSD > 0 ? `⚠️ *Mermas / Personal:* -$${report.wastesUSD.toFixed(2)}\n` : ''}${
    meta.hideProfit
      ? ''
      : `🏆 *Ganancia Neta Real:* *$${report.netProfitUSD.toFixed(2)}* (${report.marginPercent.toFixed(1)}%)\n`
  }
📦 *Arqueo por Canal:*
${channelLines || '• Sin movimientos'}${driverLines}${topLines}

Generado por ComercioPro Food 🔥`;
}
