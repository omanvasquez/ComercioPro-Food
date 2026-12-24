import { Order, OrderItemSnapshot, PaymentMethod, SaleTicket } from '../types';

export interface PrintOptions {
  storeName: string;
  storePhone?: string;
}

const PAYMENT_LABELS: Record<PaymentMethod | string, string> = {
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

const MODALITY_LABELS: Record<string, string> = {
  para_llevar: 'PARA LLEVAR',
  comer_aqui: 'COMER AQUÍ',
  delivery: 'DELIVERY',
};

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function spawnHiddenPrint(html: string): void {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document || iframe.contentDocument;
  if (!doc) {
    iframe.remove();
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => iframe.remove(), 1800);
  }, 250);
}

/**
 * Ticket térmico 58/80mm para el CLIENTE (con precios, extras, delivery y desglose de pago)
 */
export function printCustomerTicket(sale: SaleTicket, options: PrintOptions): void {
  const dateStr = new Date(sale.timestamp).toLocaleString('es-VE', {
    dateStyle: 'short',
    timeStyle: 'short',
  });

  const itemsHtml = sale.items
    .map((item) => {
      const extrasHtml = item.extras
        .map((e) => `<div class="sub">+ ${escapeHtml(e.name)} ($${e.priceUSD.toFixed(2)})</div>`)
        .join('');
      const removalsHtml =
        item.removals.length > 0
          ? `<div class="sub">SIN: ${escapeHtml(item.removals.join(', '))}</div>`
          : '';
      const notesHtml = item.notes ? `<div class="sub">Nota: ${escapeHtml(item.notes)}</div>` : '';

      return `
        <div class="item">
          <div class="row bold">
            <span>${item.quantity}x ${escapeHtml(item.name)}</span>
            <span>$${item.lineTotalUSD.toFixed(2)}</span>
          </div>
          ${extrasHtml}${removalsHtml}${notesHtml}
        </div>`;
    })
    .join('');

  const paymentsHtml = sale.payments
    .map(
      (p) => `
      <div class="row">
        <span>${escapeHtml(PAYMENT_LABELS[p.method] || p.method)}${p.reference ? ` (Ref:${escapeHtml(p.reference)})` : ''}:</span>
        <span class="bold">$${p.amountUSD.toFixed(2)}</span>
      </div>`
    )
    .join('');

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Ticket #${sale.ticketNumber}</title>
  <style>
    @page { size: auto; margin: 2mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { width: 100%; max-width: 78mm; margin: 0 auto; padding: 3mm 2mm 12mm; font-family: 'Courier New', monospace; font-size: 11px; line-height: 1.25; color: #000; }
    .center { text-align: center; }
    .bold { font-weight: bold; }
    .store { font-size: 14px; font-weight: 900; text-transform: uppercase; }
    .badge { display: inline-block; border: 1px solid #000; padding: 1px 6px; font-weight: 900; margin: 3px 0; }
    .divider { border-top: 1px dashed #000; margin: 5px 0; }
    .double { border-top: 1px solid #000; border-bottom: 1px solid #000; height: 3px; margin: 5px 0; }
    .row { display: flex; justify-content: space-between; gap: 6px; margin: 2px 0; }
    .item { margin-bottom: 4px; }
    .sub { font-size: 10px; padding-left: 8px; }
    .total { font-size: 13px; font-weight: 900; }
  </style>
</head>
<body>
  <div class="center">
    <div class="store">${escapeHtml(options.storeName)}</div>
    ${options.storePhone ? `<div>Tel: ${escapeHtml(options.storePhone)}</div>` : ''}
    <div class="bold" style="font-size:13px;margin-top:2px;">TICKET #${sale.ticketNumber}</div>
    <div class="badge">${MODALITY_LABELS[sale.modality] || sale.modality}${sale.tableName ? ` · ${escapeHtml(sale.tableName)}` : ''}</div>
    <div>${dateStr}</div>
    ${sale.customerName ? `<div>Cliente: ${escapeHtml(sale.customerName)}</div>` : ''}
    <div>Tasa: Bs ${sale.exchangeRate.toFixed(2)}/$</div>
  </div>
  <div class="divider"></div>
  ${itemsHtml}
  <div class="divider"></div>
  <div class="row"><span>Subtotal comida:</span><span>$${sale.subtotalUSD.toFixed(2)}</span></div>
  ${sale.discountUSD ? `<div class="row"><span>Descuento:</span><span>-$${sale.discountUSD.toFixed(2)}</span></div>` : ''}
  ${sale.tipUSD ? `<div class="row"><span>Propina / Servicio:</span><span>$${sale.tipUSD.toFixed(2)}</span></div>` : ''}
  ${sale.deliveryFeeUSD ? `<div class="row"><span>Delivery${sale.driverName ? ` (${escapeHtml(sale.driverName)})` : ''}:</span><span>$${sale.deliveryFeeUSD.toFixed(2)}</span></div>` : ''}
  <div class="double"></div>
  <div class="row total"><span>TOTAL USD:</span><span>$${sale.totalUSD.toFixed(2)}</span></div>
  <div class="row total"><span>TOTAL BS:</span><span>Bs ${(sale.totalVES || sale.totalUSD * sale.exchangeRate).toLocaleString('es-VE', { minimumFractionDigits: 2 })}</span></div>
  <div class="divider"></div>
  <div class="bold" style="font-size:10px;margin-bottom:2px;">PAGOS:</div>
  ${paymentsHtml}
  ${sale.changeUSD ? `<div class="row"><span>Vuelto $:</span><span class="bold">$${sale.changeUSD.toFixed(2)}</span></div>` : ''}
  ${sale.changeVES ? `<div class="row"><span>Vuelto Bs:</span><span class="bold">Bs ${sale.changeVES.toFixed(2)}</span></div>` : ''}
  <div class="divider"></div>
  <div class="center" style="font-size:10px;">
    <div class="bold">¡BUEN PROVECHO!</div>
    <div>ComercioPro Food</div>
  </div>
</body>
</html>`;

  spawnHiddenPrint(html);
}

/**
 * Comanda térmica para COCINA / PLANCHA (SIN PRECIOS, letra grande, extras y exclusiones resaltadas)
 */
export function printKitchenComanda(
  order: Order,
  options: PrintOptions,
  onlyItems?: OrderItemSnapshot[]
): void {
  const itemsToPrint = onlyItems && onlyItems.length > 0 ? onlyItems : order.items;
  const timeStr = new Date(order.updatedAt || order.createdAt).toLocaleTimeString('es-VE', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const itemsHtml = itemsToPrint
    .map((item) => {
      const extrasHtml = item.extras
        .map((e) => `<div class="extra">  + ${escapeHtml(e.name.toUpperCase())}</div>`)
        .join('');
      const removalsHtml = item.removals
        .map((r) => `<div class="removal">  *** ${escapeHtml(r.toUpperCase())} ***</div>`)
        .join('');
      const notesHtml = item.notes
        ? `<div class="note">  NOTA: ${escapeHtml(item.notes)}</div>`
        : '';

      return `
        <div class="item">
          <div class="qty-name">${item.quantity}x ${escapeHtml(item.name.toUpperCase())}</div>
          ${extrasHtml}${removalsHtml}${notesHtml}
        </div>`;
    })
    .join('');

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Comanda #${order.orderNumber}</title>
  <style>
    @page { size: auto; margin: 2mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { width: 100%; max-width: 78mm; margin: 0 auto; padding: 3mm 2mm 14mm; font-family: 'Courier New', monospace; font-size: 12px; line-height: 1.25; color: #000; }
    .center { text-align: center; }
    .order-num { font-size: 26px; font-weight: 900; letter-spacing: 1px; }
    .mod-box { background: #000; color: #fff; font-size: 15px; font-weight: 900; padding: 4px 8px; margin: 4px 0; text-transform: uppercase; }
    .divider { border-top: 2px dashed #000; margin: 6px 0; }
    .item { margin-bottom: 8px; border-bottom: 1px dotted #000; padding-bottom: 5px; }
    .qty-name { font-size: 15px; font-weight: 900; }
    .extra { font-size: 12px; font-weight: 900; margin-top: 2px; }
    .removal { font-size: 13px; font-weight: 900; margin-top: 2px; text-decoration: underline; }
    .note { font-size: 12px; font-weight: bold; margin-top: 2px; }
  </style>
</head>
<body>
  <div class="center">
    <div style="font-size:11px;font-weight:bold;">COMANDA DE COCINA · ${escapeHtml(options.storeName)}</div>
    <div class="order-num">ORDEN #${order.orderNumber}</div>
    <div class="mod-box">${MODALITY_LABELS[order.modality] || order.modality}${order.tableName ? ` — ${escapeHtml(order.tableName)}` : ''}</div>
    ${onlyItems ? `<div style="font-weight:900;font-size:12px;">*** RONDA ADICIONAL ***</div>` : ''}
    <div>Hora: ${timeStr}${order.customerName ? ` · ${escapeHtml(order.customerName)}` : ''}</div>
  </div>
  <div class="divider"></div>
  ${itemsHtml}
  ${order.notes ? `<div style="font-weight:900;font-size:13px;margin-top:4px;">NOTA GENERAL: ${escapeHtml(order.notes)}</div>` : ''}
</body>
</html>`;

  spawnHiddenPrint(html);
}
