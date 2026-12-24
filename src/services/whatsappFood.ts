import { Order, SaleTicket } from '../types';

export function sanitizeVEPhone(phone: string): string {
  let clean = phone.replace(/\D/g, '');
  if (clean.startsWith('0')) {
    clean = '58' + clean.slice(1);
  } else if (!clean.startsWith('58') && clean.length === 10) {
    clean = '58' + clean;
  }
  return clean;
}

export function openWhatsApp(phone: string, text: string): void {
  const clean = sanitizeVEPhone(phone);
  const encoded = encodeURIComponent(text);
  const url = clean.length >= 10 ? `https://wa.me/${clean}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
  window.open(url, '_blank');
}

export function buildCustomerReceiptWhatsApp(
  sale: SaleTicket,
  storeName: string,
  footerMsg?: string
): string {
  const modLabel =
    sale.modality === 'delivery'
      ? '🛵 Delivery'
      : sale.modality === 'comer_aqui'
      ? `🍽️ Comer aquí${sale.tableName ? ` (${sale.tableName})` : ''}`
      : '🛍️ Para llevar';

  const lines = sale.items
    .map((it) => {
      const ex = it.extras.length > 0 ? ` (+ ${it.extras.map((e) => e.name).join(', ')})` : '';
      const rem = it.removals.length > 0 ? ` [${it.removals.join(', ')}]` : '';
      return `• ${it.quantity}x ${it.name}${ex}${rem} — $${it.lineTotalUSD.toFixed(2)}`;
    })
    .join('\n');

  const totalVES = sale.totalVES || Math.round(sale.totalUSD * sale.exchangeRate * 100) / 100;

  return `🔥 *${storeName}*
🧾 *Ticket #${sale.ticketNumber}* · ${modLabel}
💱 Tasa: Bs ${sale.exchangeRate.toFixed(2)}/$

🍔 *Tu pedido:*
${lines}
${sale.deliveryFeeUSD ? `\n🛵 Delivery: $${sale.deliveryFeeUSD.toFixed(2)}` : ''}${sale.tipUSD ? `\n⭐ Servicio/Propina: $${sale.tipUSD.toFixed(2)}` : ''}
💰 *TOTAL:* *$${sale.totalUSD.toFixed(2)}* / *Bs ${totalVES.toLocaleString('es-VE', { minimumFractionDigits: 2 })}*

${footerMsg || '¡Gracias por tu pedido! 🔥'}`;
}

export function buildOrderReadyWhatsApp(order: Order, storeName: string): string {
  const action =
    order.modality === 'delivery'
      ? 'ya salió con el motorizado 🛵'
      : 'ya está LISTO para retirar 🔥';

  return `🔥 *${storeName}*
Hola${order.customerName ? ` *${order.customerName}*` : ''}, tu *Orden #${order.orderNumber}* ${action}. ¡Buen provecho!`;
}

export function buildDriverDispatchWhatsApp(
  order: Order,
  storeName: string,
  alreadyPaid: boolean
): string {
  const itemsShort = order.items.map((i) => `${i.quantity}x ${i.name}`).join(', ');
  return `🛵 *DESPACHO DELIVERY — ${storeName}*
🧾 *Orden #${order.orderNumber}*
👤 Cliente: ${order.customerName || 'Cliente'}
📞 Tel: ${order.customerPhone || 'No indicado'}
📍 Dirección: ${order.customerAddress || 'Consultar en caja'}
🍔 Pedido: ${itemsShort}
💵 Tarifa carrera: *$${(order.deliveryFeeUSD || 0).toFixed(2)}*
💳 Estado: ${alreadyPaid ? '✅ YA PAGADO (solo entregar)' : `⚠️ COBRAR AL ENTREGAR: $${order.totalUSD.toFixed(2)}`}`;
}
