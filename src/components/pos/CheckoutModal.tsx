import React, { useState, useMemo } from 'react';
import {
  X,
  DollarSign,
  Banknote,
  Smartphone,
  CreditCard,
  Fingerprint,
  Send,
  Coins,
  BookOpen,
  ShoppingBag,
  CheckCircle2,
  Printer,
  ChefHat,
  MessageCircle,
  Bike,
  UserPlus,
} from 'lucide-react';
import {
  Order,
  OrderItemSnapshot,
  OrderModality,
  PaymentMethod,
  PaymentSplit,
  SaleTicket,
} from '../../types';
import { useAuth } from '../../context/AuthContext';
import { useCurrency } from '../../context/CurrencyContext';
import { useOperations } from '../../context/OperationsContext';
import { printCustomerTicket, printKitchenComanda } from '../../services/foodPrinter';
import {
  buildCustomerReceiptWhatsApp,
  buildDriverDispatchWhatsApp,
  openWhatsApp,
} from '../../services/whatsappFood';

interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingOrder?: Order | null;
  modality: OrderModality;
  tableName?: string;
  customerName?: string;
  customerPhone?: string;
  customerAddress?: string;
  driverId?: string;
  driverName?: string;
  deliveryFeeUSD?: number;
  items: OrderItemSnapshot[];
  notes?: string;
  isPartialSplit?: boolean;
  remainingItemsOnOrder?: OrderItemSnapshot[];
  onCompleted: () => void;
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  isOpen,
  onClose,
  existingOrder,
  modality,
  tableName,
  customerName,
  customerPhone,
  customerAddress,
  driverId,
  driverName,
  deliveryFeeUSD = 0,
  items,
  notes,
  isPartialSplit,
  remainingItemsOnOrder,
  onCompleted,
}) => {
  const { tenant, settings } = useAuth();
  const { effectiveRate, toVES, toUSD } = useCurrency();
  const { completeSale, customers, drivers, addCustomer } = useOperations();

  // Payment inputs
  const [usdCash, setUsdCash] = useState('');
  const [vesCash, setVesCash] = useState('');
  const [pagoMovil, setPagoMovil] = useState('');
  const [pagoMovilRef, setPagoMovilRef] = useState('');
  const [pagoMovilVerified, setPagoMovilVerified] = useState(true);
  const [puntoVenta, setPuntoVenta] = useState('');
  const [biopago, setBiopago] = useState('');
  const [zelle, setZelle] = useState('');
  const [zelleRef, setZelleRef] = useState('');
  const [binance, setBinance] = useState('');
  const [creditMode, setCreditMode] = useState<'fiado' | 'cashea'>('fiado');
  const [creditUSD, setCreditUSD] = useState('');

  // Optional tip / discount
  const [includeTip, setIncludeTip] = useState(false);
  const [discountUSD, setDiscountUSD] = useState('');

  // Customer for credit
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [quickCustName, setQuickCustName] = useState('');
  const [showQuickCust, setShowQuickCust] = useState(false);

  const [processing, setProcessing] = useState(false);
  const [result, setResult] = useState<{ sale: SaleTicket; order: Order } | null>(null);

  const subtotalUSD = useMemo(
    () => Math.round(items.reduce((s, i) => s + i.lineTotalUSD, 0) * 100) / 100,
    [items]
  );
  const parsedDiscount = Math.min(subtotalUSD, Math.max(0, parseFloat(discountUSD) || 0));
  const tipUSD = includeTip
    ? Math.round(subtotalUSD * ((settings.tipPercent || 10) / 100) * 100) / 100
    : 0;
  const totalUSD = Math.round(
    Math.max(0, subtotalUSD - parsedDiscount + tipUSD + deliveryFeeUSD) * 100
  ) / 100;
  const totalVES = toVES(totalUSD);

  const vUsdCash = parseFloat(usdCash) || 0;
  const vVesCash = parseFloat(vesCash) || 0;
  const vPagoMovil = parseFloat(pagoMovil) || 0;
  const vPunto = parseFloat(puntoVenta) || 0;
  const vBiopago = parseFloat(biopago) || 0;
  const vZelle = parseFloat(zelle) || 0;
  const vBinance = parseFloat(binance) || 0;
  const vCredit = parseFloat(creditUSD) || 0;

  const paidUSD = useMemo(() => {
    const sum =
      vUsdCash +
      toUSD(vVesCash) +
      toUSD(vPagoMovil) +
      toUSD(vPunto) +
      toUSD(vBiopago) +
      vZelle +
      vBinance +
      vCredit;
    return Math.round(sum * 100) / 100;
  }, [vUsdCash, vVesCash, vPagoMovil, vPunto, vBiopago, vZelle, vBinance, vCredit, toUSD]);

  const remainingUSD = Math.round((totalUSD - paidUSD) * 100) / 100;
  const isCovered = remainingUSD <= 0.009;
  const changeUSD = remainingUSD < -0.005 ? Math.round(Math.abs(remainingUSD) * 100) / 100 : 0;
  const changeVES = toVES(changeUSD);

  if (!isOpen) return null;

  const fillChannel = (ch: PaymentMethod) => {
    const mapUSD: Record<PaymentMethod, number> = {
      usd_cash: vUsdCash,
      ves_cash: toUSD(vVesCash),
      pago_movil: toUSD(vPagoMovil),
      punto_venta: toUSD(vPunto),
      biopago: toUSD(vBiopago),
      zelle: vZelle,
      binance_usdt: vBinance,
      fiado: creditMode === 'fiado' ? vCredit : 0,
      cashea: creditMode === 'cashea' ? vCredit : 0,
    };
    const otherUSD = Math.round((paidUSD - mapUSD[ch]) * 100) / 100;
    const targetUSD =
      otherUSD > 0 ? Math.max(0, Math.round((totalUSD - otherUSD) * 100) / 100) : totalUSD;
    const targetVES = Math.round(toVES(targetUSD) * 100) / 100;

    if (ch === 'usd_cash') setUsdCash(targetUSD.toFixed(2));
    if (ch === 'ves_cash') setVesCash(targetVES.toFixed(2));
    if (ch === 'pago_movil') setPagoMovil(targetVES.toFixed(2));
    if (ch === 'punto_venta') setPuntoVenta(targetVES.toFixed(2));
    if (ch === 'biopago') setBiopago(targetVES.toFixed(2));
    if (ch === 'zelle') setZelle(targetUSD.toFixed(2));
    if (ch === 'binance_usdt') setBinance(targetUSD.toFixed(2));
    if (ch === 'fiado') {
      setCreditMode('fiado');
      setCreditUSD(targetUSD.toFixed(2));
    }
    if (ch === 'cashea') {
      setCreditMode('cashea');
      setCreditUSD(targetUSD.toFixed(2));
    }
  };

  const handleConfirmSale = async () => {
    if (!isCovered) return;
    if (vCredit > 0 && !selectedCustomerId) {
      alert('Selecciona o crea un cliente para registrar el Fiado / Cashea.');
      return;
    }

    const payments: PaymentSplit[] = [];
    if (vUsdCash > 0) payments.push({ method: 'usd_cash', amountUSD: vUsdCash, amountVES: toVES(vUsdCash), verified: true });
    if (vVesCash > 0) payments.push({ method: 'ves_cash', amountUSD: toUSD(vVesCash), amountVES: vVesCash, verified: true });
    if (vPagoMovil > 0)
      payments.push({
        method: 'pago_movil',
        amountUSD: toUSD(vPagoMovil),
        amountVES: vPagoMovil,
        reference: pagoMovilRef.trim() || undefined,
        verified: pagoMovilVerified,
      });
    if (vPunto > 0) payments.push({ method: 'punto_venta', amountUSD: toUSD(vPunto), amountVES: vPunto, verified: true });
    if (vBiopago > 0) payments.push({ method: 'biopago', amountUSD: toUSD(vBiopago), amountVES: vBiopago, verified: true });
    if (vZelle > 0)
      payments.push({
        method: 'zelle',
        amountUSD: vZelle,
        amountVES: toVES(vZelle),
        reference: zelleRef.trim() || undefined,
        verified: true,
      });
    if (vBinance > 0) payments.push({ method: 'binance_usdt', amountUSD: vBinance, amountVES: toVES(vBinance), verified: true });
    if (vCredit > 0)
      payments.push({
        method: creditMode,
        amountUSD: vCredit,
        amountVES: toVES(vCredit),
        verified: true,
      });

    const chosenCustomer = customers.find((c) => c.id === selectedCustomerId);

    setProcessing(true);
    try {
      const res = await completeSale({
        existingOrder,
        modality,
        tableName,
        customerId: chosenCustomer?.id,
        customerName: chosenCustomer?.name || customerName,
        customerPhone: chosenCustomer?.phone || customerPhone,
        customerAddress,
        driverId,
        driverName,
        deliveryFeeUSD,
        items,
        discountUSD: parsedDiscount,
        tipUSD,
        payments,
        changeUSD,
        changeVES,
        notes,
        isPartialSplit,
        remainingItemsOnOrder,
      });
      setResult(res);
      onCompleted();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Error registrando el cobro.');
    } finally {
      setProcessing(false);
    }
  };

  const assignedDriver = drivers.find((d) => d.id === (result?.order.driverId || driverId));

  // POST-SALE CONFIRMATION SCREEN
  if (result) {
    const storeName = tenant?.name || 'ComercioPro Food';
    return (
      <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden text-center">
          <div className="bg-brand-emerald-600 text-white p-6">
            <CheckCircle2 className="w-12 h-12 mx-auto mb-2" />
            <h3 className="text-xl font-black">¡Cobro Registrado!</h3>
            <p className="text-xs text-emerald-100 mt-0.5">
              Ticket #{result.sale.ticketNumber} · Orden Cocina #{result.order.orderNumber}
            </p>
            <p className="text-2xl font-black mt-2">
              ${result.sale.totalUSD.toFixed(2)}{' '}
              <span className="text-sm font-bold opacity-90">
                / Bs {(result.sale.totalVES || 0).toLocaleString('es-VE', { minimumFractionDigits: 2 })}
              </span>
            </p>
            {result.sale.changeUSD ? (
              <p className="mt-2 inline-block px-3 py-1 rounded-full bg-white/20 text-xs font-black">
                Vuelto: ${result.sale.changeUSD.toFixed(2)} (Bs {(result.sale.changeVES || 0).toFixed(2)})
              </p>
            ) : null}
          </div>

          <div className="p-5 space-y-2.5">
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() =>
                  printCustomerTicket(result.sale, { storeName, storePhone: tenant?.phone })
                }
                className="py-3 px-3 rounded-2xl bg-brand-slate-900 hover:bg-brand-slate-800 text-white font-bold text-xs flex items-center justify-center space-x-1.5"
              >
                <Printer className="w-4 h-4 text-brand-gold-400" />
                <span>Ticket Cliente</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  printKitchenComanda(result.order, { storeName, storePhone: tenant?.phone })
                }
                className="py-3 px-3 rounded-2xl bg-brand-flame-600 hover:bg-brand-flame-700 text-white font-bold text-xs flex items-center justify-center space-x-1.5"
              >
                <ChefHat className="w-4 h-4" />
                <span>Comanda Cocina</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() =>
                openWhatsApp(
                  result.sale.customerPhone || '',
                  buildCustomerReceiptWhatsApp(
                    result.sale,
                    storeName,
                    settings.defaultWhatsAppMsg
                  )
                )
              }
              className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center space-x-2"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Enviar Comprobante por WhatsApp</span>
            </button>

            {result.order.modality === 'delivery' && (
              <button
                type="button"
                onClick={() =>
                  openWhatsApp(
                    assignedDriver?.whatsapp || assignedDriver?.phone || '',
                    buildDriverDispatchWhatsApp(result.order, storeName, true)
                  )
                }
                className="w-full py-3 rounded-2xl bg-amber-500 hover:bg-amber-600 text-brand-slate-950 font-black text-xs flex items-center justify-center space-x-2"
              >
                <Bike className="w-4 h-4" />
                <span>
                  Enviar Dirección a Motorizado{assignedDriver ? ` (${assignedDriver.name})` : ''}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 rounded-xl border border-slate-300 text-slate-700 font-bold text-xs hover:bg-slate-50"
            >
              Volver a Caja
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-2xl w-full max-h-[94vh] flex flex-col overflow-hidden">
        {/* Top bar */}
        <div className="bg-brand-slate-900 text-white px-5 py-4 flex items-center justify-between">
          <div>
            <h3 className="font-black text-base">
              {isPartialSplit ? 'Cobro Dividido (Parcial)' : 'Cobro Multimoneda · Venezuela'}
            </h3>
            <p className="text-[11px] text-slate-400">
              Tasa activa: Bs {effectiveRate.toFixed(2)}/$ · {items.length} línea(s)
              {deliveryFeeUSD > 0 ? ` · Incluye Delivery $${deliveryFeeUSD.toFixed(2)}` : ''}
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Totals Banner */}
        <div className="bg-slate-50 border-b border-slate-200 px-5 py-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold uppercase text-slate-500">Total a Cobrar</p>
            <p className="text-2xl font-black text-brand-slate-900 leading-none">
              ${totalUSD.toFixed(2)}{' '}
              <span className="text-sm font-bold text-brand-flame-600">
                / Bs {totalVES.toLocaleString('es-VE', { minimumFractionDigits: 2 })}
              </span>
            </p>
          </div>
          <div className="text-right">
            {remainingUSD > 0.005 ? (
              <>
                <p className="text-[10px] font-bold uppercase text-rose-600">Falta por cubrir</p>
                <p className="text-base font-black text-rose-600">
                  ${remainingUSD.toFixed(2)} (Bs {toVES(remainingUSD).toFixed(2)})
                </p>
              </>
            ) : (
              <>
                <p className="text-[10px] font-bold uppercase text-emerald-600">
                  {changeUSD > 0 ? 'Vuelto a entregar' : 'Monto cubierto'}
                </p>
                <p className="text-base font-black text-emerald-600">
                  {changeUSD > 0
                    ? `$${changeUSD.toFixed(2)} / Bs ${changeVES.toFixed(2)}`
                    : '¡Exacto! ✓'}
                </p>
              </>
            )}
          </div>
        </div>

        {/* Payment channels grid */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {/* Efectivo USD */}
            <ChannelRow
              icon={<DollarSign className="w-4 h-4 text-emerald-600" />}
              label="Efectivo ($)"
              unit="$"
              value={usdCash}
              onChange={setUsdCash}
              onFill={() => fillChannel('usd_cash')}
              fillLabel={paidUSD > 0 && !vUsdCash ? 'Resto' : 'Todo'}
            />

            {/* Efectivo Bs */}
            <ChannelRow
              icon={<Banknote className="w-4 h-4 text-sky-600" />}
              label="Efectivo (Bs)"
              unit="Bs"
              value={vesCash}
              onChange={setVesCash}
              onFill={() => fillChannel('ves_cash')}
              fillLabel={paidUSD > 0 && !vVesCash ? 'Resto' : 'Todo'}
            />

            {/* Pago Móvil + Ref + Verificado */}
            <div className="sm:col-span-2 p-2.5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2">
              <div className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-brand-flame-600 shrink-0" />
                <span className="font-bold text-slate-800 w-24 shrink-0">Pago Móvil (Bs)</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  value={pagoMovil}
                  onChange={(e) => setPagoMovil(e.target.value)}
                  className="flex-1 px-2.5 py-1.5 rounded-xl border border-slate-300 font-black text-sm bg-white"
                />
                <button
                  type="button"
                  onClick={() => fillChannel('pago_movil')}
                  className="px-2.5 py-1.5 rounded-xl bg-brand-slate-900 text-white font-bold text-[11px]"
                >
                  {paidUSD > 0 && !vPagoMovil ? 'Resto' : 'Todo'}
                </button>
              </div>
              {vPagoMovil > 0 && (
                <div className="flex flex-wrap items-center gap-2 pl-6">
                  <input
                    type="text"
                    maxLength={20}
                    placeholder="Últimos 4-6 dígitos ref."
                    value={pagoMovilRef}
                    onChange={(e) => setPagoMovilRef(e.target.value)}
                    className="flex-1 min-w-[140px] px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                  />
                  <label className="flex items-center space-x-1.5 cursor-pointer font-bold text-[11px]">
                    <input
                      type="checkbox"
                      checked={pagoMovilVerified}
                      onChange={(e) => setPagoMovilVerified(e.target.checked)}
                    />
                    <span className={pagoMovilVerified ? 'text-emerald-700' : 'text-amber-700'}>
                      {pagoMovilVerified ? 'Verificado ✅' : 'Por verificar ⏳'}
                    </span>
                  </label>
                </div>
              )}
            </div>

            {/* Punto de Venta */}
            <ChannelRow
              icon={<CreditCard className="w-4 h-4 text-indigo-600" />}
              label="Punto Venta (Bs)"
              unit="Bs"
              value={puntoVenta}
              onChange={setPuntoVenta}
              onFill={() => fillChannel('punto_venta')}
              fillLabel={paidUSD > 0 && !vPunto ? 'Resto' : 'Todo'}
            />

            {/* BioPago */}
            <ChannelRow
              icon={<Fingerprint className="w-4 h-4 text-teal-600" />}
              label="BioPago (Bs)"
              unit="Bs"
              value={biopago}
              onChange={setBiopago}
              onFill={() => fillChannel('biopago')}
              fillLabel={paidUSD > 0 && !vBiopago ? 'Resto' : 'Todo'}
            />

            {/* Zelle */}
            <div className="p-2.5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-1.5">
              <div className="flex items-center gap-2">
                <Send className="w-4 h-4 text-violet-600 shrink-0" />
                <span className="font-bold text-slate-800 w-20 shrink-0">Zelle ($)</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  value={zelle}
                  onChange={(e) => setZelle(e.target.value)}
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl border border-slate-300 font-black text-sm bg-white"
                />
                <button
                  type="button"
                  onClick={() => fillChannel('zelle')}
                  className="px-2.5 py-1.5 rounded-xl bg-brand-slate-900 text-white font-bold text-[11px]"
                >
                  {paidUSD > 0 && !vZelle ? 'Resto' : 'Todo'}
                </button>
              </div>
              {vZelle > 0 && (
                <input
                  type="text"
                  maxLength={40}
                  placeholder="Titular o ref. Zelle"
                  value={zelleRef}
                  onChange={(e) => setZelleRef(e.target.value)}
                  className="w-full px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-[11px]"
                />
              )}
            </div>

            {/* Binance / USDT */}
            <ChannelRow
              icon={<Coins className="w-4 h-4 text-amber-600" />}
              label="Binance / USDT"
              unit="$"
              value={binance}
              onChange={setBinance}
              onFill={() => fillChannel('binance_usdt')}
              fillLabel={paidUSD > 0 && !vBinance ? 'Resto' : 'Todo'}
            />
          </div>

          {/* Fiado / Cashea opcionales */}
          {(settings.fiadoEnabled || settings.casheaEnabled) && (
            <div className="p-3 rounded-2xl border border-amber-200 bg-amber-50/50 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center space-x-1.5">
                  {settings.fiadoEnabled && (
                    <button
                      type="button"
                      onClick={() => setCreditMode('fiado')}
                      className={`px-2.5 py-1 rounded-lg font-bold text-[11px] flex items-center space-x-1 ${
                        creditMode === 'fiado'
                          ? 'bg-brand-slate-900 text-white'
                          : 'bg-white text-slate-600 border border-slate-200'
                      }`}
                    >
                      <BookOpen className="w-3 h-3" />
                      <span>Fiado</span>
                    </button>
                  )}
                  {settings.casheaEnabled && (
                    <button
                      type="button"
                      onClick={() => setCreditMode('cashea')}
                      className={`px-2.5 py-1 rounded-lg font-bold text-[11px] flex items-center space-x-1 ${
                        creditMode === 'cashea'
                          ? 'bg-amber-500 text-brand-slate-950'
                          : 'bg-white text-slate-600 border border-slate-200'
                      }`}
                    >
                      <ShoppingBag className="w-3 h-3" />
                      <span>Cashea</span>
                    </button>
                  )}
                </div>
                <div className="flex items-center space-x-1.5">
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="Monto $"
                    value={creditUSD}
                    onChange={(e) => setCreditUSD(e.target.value)}
                    className="w-24 px-2.5 py-1.5 rounded-xl border border-slate-300 font-black bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => fillChannel(creditMode)}
                    className="px-2.5 py-1.5 rounded-xl bg-brand-slate-900 text-white font-bold text-[11px]"
                  >
                    Resto
                  </button>
                </div>
              </div>

              {vCredit > 0 && (
                <div className="flex items-center gap-2">
                  <select
                    value={selectedCustomerId}
                    onChange={(e) => setSelectedCustomerId(e.target.value)}
                    className="flex-1 px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white font-bold"
                  >
                    <option value="">-- Seleccionar cliente --</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} {c.phone ? `(${c.phone})` : ''}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setShowQuickCust(!showQuickCust)}
                    className="p-2 rounded-xl bg-brand-slate-900 text-white"
                    title="Nuevo cliente rápido"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {showQuickCust && (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="Nombre nuevo cliente"
                    value={quickCustName}
                    onChange={(e) => setQuickCustName(e.target.value)}
                    className="flex-1 px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      if (!quickCustName.trim()) return;
                      const created = await addCustomer({ name: quickCustName.trim() });
                      setSelectedCustomerId(created.id);
                      setQuickCustName('');
                      setShowQuickCust(false);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-bold"
                  >
                    Crear
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Descuento y Propina opcional */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <div className="flex items-center space-x-2">
              <span className="font-bold text-slate-600">Descuento ($):</span>
              <input
                type="number"
                step="0.01"
                min="0"
                max={subtotalUSD}
                placeholder="0.00"
                value={discountUSD}
                onChange={(e) => setDiscountUSD(e.target.value)}
                className="w-20 px-2.5 py-1.5 rounded-xl border border-slate-300 font-bold"
              />
            </div>

            {settings.tipEnabled && (
              <label className="flex items-center space-x-2 cursor-pointer font-bold text-slate-700">
                <input
                  type="checkbox"
                  checked={includeTip}
                  onChange={(e) => setIncludeTip(e.target.checked)}
                />
                <span>
                  Sumar Servicio / Propina ({settings.tipPercent}% = $
                  {(subtotalUSD * (settings.tipPercent / 100)).toFixed(2)})
                </span>
              </label>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 bg-slate-50 flex items-center justify-end space-x-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-3 rounded-2xl border border-slate-300 font-bold text-xs text-slate-700"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={!isCovered || processing}
            onClick={handleConfirmSale}
            className="px-6 py-3 rounded-2xl bg-brand-flame-600 hover:bg-brand-flame-700 text-white font-black text-sm shadow-lg shadow-brand-flame-600/25 disabled:opacity-40 transition"
          >
            {processing
              ? 'Procesando...'
              : existingOrder
              ? 'Confirmar Cobro'
              : 'Cobrar y Enviar a Cocina 🔥'}
          </button>
        </div>
      </div>
    </div>
  );
};

interface ChannelRowProps {
  icon: React.ReactNode;
  label: string;
  unit: string;
  value: string;
  onChange: (val: string) => void;
  onFill: () => void;
  fillLabel: string;
}

const ChannelRow: React.FC<ChannelRowProps> = ({
  icon,
  label,
  value,
  onChange,
  onFill,
  fillLabel,
}) => (
  <div className="p-2.5 rounded-2xl border border-slate-200 bg-slate-50/70 flex items-center gap-2">
    <span className="shrink-0">{icon}</span>
    <span className="font-bold text-slate-800 w-24 shrink-0 truncate">{label}</span>
    <input
      type="number"
      step="0.01"
      min="0"
      placeholder="0.00"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl border border-slate-300 font-black text-sm bg-white"
    />
    <button
      type="button"
      onClick={onFill}
      className="px-2.5 py-1.5 rounded-xl bg-brand-slate-900 hover:bg-brand-slate-800 text-white font-bold text-[11px] shrink-0"
    >
      {fillLabel}
    </button>
  </div>
);
