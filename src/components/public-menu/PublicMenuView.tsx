import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  ShoppingBag,
  Bike,
  Plus,
  Minus,
  Trash2,
  X,
  Check,
  MessageCircle,
  MapPin,
  Clock,
  Flame,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { OrderItemSnapshot } from '../../types';
import {
  buildPublicOrderWhatsAppMessage,
  fetchPublicMenuBySlug,
  PublicMenuDoc,
  PublicMenuItemDoc,
  submitPublicWebOrder,
} from '../../services/publicMenuSync';
import { openWhatsApp } from '../../services/whatsappFood';

interface PublicMenuViewProps {
  slug: string;
}

const PUBLIC_PAYMENT_OPTIONS = [
  { id: 'pago_movil', label: '📱 Pago Móvil (Bs)' },
  { id: 'usd_cash', label: '💵 Efectivo ($)' },
  { id: 'ves_cash', label: '💵 Efectivo (Bs)' },
  { id: 'zelle', label: '🟣 Zelle ($)' },
  { id: 'binance_usdt', label: '🟡 Binance / USDT' },
  { id: 'punto_venta', label: '💳 Punto de Venta' },
];

export const PublicMenuView: React.FC<PublicMenuViewProps> = ({ slug }) => {
  const [loading, setLoading] = useState(true);
  const [menu, setMenu] = useState<PublicMenuDoc | null>(null);
  const [items, setItems] = useState<PublicMenuItemDoc[]>([]);
  const [search, setSearch] = useState('');
  const [selectedCat, setSelectedCat] = useState<string>('all');

  // Customize item modal
  const [activeItem, setActiveItem] = useState<PublicMenuItemDoc | null>(null);
  const [itemQty, setItemQty] = useState(1);
  const [pickedExtras, setPickedExtras] = useState<string[]>([]);
  const [pickedRemovals, setPickedRemovals] = useState<string[]>([]);
  const [itemNote, setItemNote] = useState('');

  // Cart & checkout drawer
  const [cart, setCart] = useState<OrderItemSnapshot[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [modality, setModality] = useState<'para_llevar' | 'delivery'>('para_llevar');
  const [selectedZoneId, setSelectedZoneId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('pago_movil');
  const [paymentRef, setPaymentRef] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmedWaText, setConfirmedWaText] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchPublicMenuBySlug(slug)
      .then((res) => {
        if (!active) return;
        if (res) {
          setMenu(res.menu);
          setItems(res.items);
          if (res.menu.deliveryZones.length > 0) {
            setSelectedZoneId(res.menu.deliveryZones[0].id);
          }
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  const rate = menu?.exchangeRate || 1;
  const toVES = (usd: number) => Math.round(usd * rate * 100) / 100;

  const getItemUSD = (it: PublicMenuItemDoc) => {
    if (it.priceAnchor === 'VES' && it.priceVES && rate > 0) {
      return Math.round((it.priceVES / rate) * 100) / 100;
    }
    return it.priceUSD;
  };

  const filteredItems = useMemo(() => {
    return items.filter((it) => {
      const matchSearch =
        it.name.toLowerCase().includes(search.toLowerCase()) ||
        (it.description || '').toLowerCase().includes(search.toLowerCase());
      const matchCat = selectedCat === 'all' || it.categoryId === selectedCat;
      return matchSearch && matchCat;
    });
  }, [items, search, selectedCat]);

  const subtotalUSD = useMemo(
    () => Math.round(cart.reduce((s, l) => s + l.lineTotalUSD, 0) * 100) / 100,
    [cart]
  );

  const selectedZone = useMemo(
    () => menu?.deliveryZones.find((z) => z.id === selectedZoneId) || null,
    [menu, selectedZoneId]
  );

  const deliveryFeeUSD = modality === 'delivery' ? selectedZone?.feeUSD || 0 : 0;
  const totalUSD = Math.round((subtotalUSD + deliveryFeeUSD) * 100) / 100;
  const totalCount = useMemo(() => cart.reduce((s, l) => s + l.quantity, 0), [cart]);

  const openCustomize = (it: PublicMenuItemDoc) => {
    if (!it.available) return;
    setActiveItem(it);
    setItemQty(1);
    setPickedExtras([]);
    setPickedRemovals([]);
    setItemNote('');
  };

  const confirmAddItem = () => {
    if (!activeItem) return;
    const baseUSD = getItemUSD(activeItem);
    const chosenExtras = activeItem.extras
      .filter((e) => pickedExtras.includes(e.id))
      .map((e) => ({
        extraId: e.id,
        name: e.name,
        priceUSD: e.priceUSD,
        costUSD: 0,
      }));
    const extrasSum = chosenExtras.reduce((s, e) => s + e.priceUSD, 0);
    const lineTotalUSD = Math.round((baseUSD + extrasSum) * itemQty * 100) / 100;

    setCart((prev) => [
      ...prev,
      {
        lineId: 'wline_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 5),
        menuItemId: activeItem.id,
        name: activeItem.name,
        quantity: itemQty,
        unitPriceUSD: baseUSD,
        unitCostUSD: 0,
        extras: chosenExtras,
        removals: pickedRemovals,
        notes: itemNote.trim() || undefined,
        lineTotalUSD,
      },
    ]);
    setActiveItem(null);
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!menu || cart.length === 0) return;

    setSubmitError(null);
    if (customerName.trim().length < 2) {
      setSubmitError('Escribe tu nombre para identificar el pedido.');
      return;
    }
    if (customerPhone.replace(/\D/g, '').length < 7) {
      setSubmitError('Escribe un número de teléfono / WhatsApp válido.');
      return;
    }
    if (modality === 'delivery' && customerAddress.trim().length < 3) {
      setSubmitError('Indica tu dirección y punto de referencia para el Delivery.');
      return;
    }

    const payLabel =
      PUBLIC_PAYMENT_OPTIONS.find((p) => p.id === paymentMethod)?.label || paymentMethod;

    const waText = buildPublicOrderWhatsAppMessage({
      businessName: menu.businessName,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      modality,
      customerAddress: modality === 'delivery' ? customerAddress.trim() : undefined,
      deliveryZone: modality === 'delivery' ? selectedZone?.name : undefined,
      paymentMethodLabel: payLabel,
      paymentRef: paymentRef.trim() || undefined,
      items: cart,
      subtotalUSD,
      deliveryFeeUSD,
      totalUSD,
      exchangeRate: rate,
      notes: orderNotes.trim() || undefined,
    });

    setSubmitting(true);
    try {
      // Si el negocio acepta pedidos web y está abierto, guardar pre-orden en POS
      if (menu.isOpen && menu.webOrdersEnabled) {
        await submitPublicWebOrder({
          tenantId: menu.tenantId,
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          customerAddress: modality === 'delivery' ? customerAddress.trim() : undefined,
          deliveryZone: modality === 'delivery' ? selectedZone?.name : undefined,
          modality,
          paymentMethod: payLabel,
          paymentRef: paymentRef.trim() || undefined,
          items: cart,
          subtotalUSD,
          deliveryFeeUSD,
          totalUSD,
          exchangeRate: rate,
          notes: orderNotes.trim() || undefined,
        });
      }

      setConfirmedWaText(waText);
      setCart([]);
      setIsCartOpen(false);
      // Abrir WhatsApp inmediatamente al local
      openWhatsApp(menu.phone || '', waText);
    } catch (err) {
      console.error('[PublicMenu] Error enviando pre-orden:', err);
      // Aun si falla la pre-orden por red o pausa momentánea, permitimos enviar por WhatsApp
      setConfirmedWaText(waText);
      openWhatsApp(menu.phone || '', waText);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-brand-slate-950 flex flex-col items-center justify-center text-white space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-brand-flame-600/20 border border-brand-flame-500/40 flex items-center justify-center animate-pulse">
          <Flame className="w-6 h-6 text-brand-flame-400" />
        </div>
        <p className="text-xs font-bold text-slate-400">Cargando Menú Digital...</p>
      </div>
    );
  }

  if (!menu) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6 text-center">
        <div className="bg-white rounded-3xl border border-slate-200 p-8 max-w-sm space-y-3 shadow-sm">
          <AlertCircle className="w-10 h-10 text-brand-flame-600 mx-auto" />
          <h1 className="font-black text-lg text-slate-900">Menú no encontrado</h1>
          <p className="text-xs text-slate-500">
            El enlace <strong>/m/{slug}</strong> todavía no ha sido publicado por el negocio o cambió de dirección.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-brand-pearl pb-28">
      {/* Header Storefront */}
      <header className="bg-brand-slate-900 text-white px-4 pt-6 pb-5 relative overflow-hidden">
        <div className="absolute -top-12 -right-12 w-40 h-40 rounded-full bg-brand-flame-500/20 blur-2xl" />
        <div className="max-w-3xl mx-auto relative space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center space-x-3">
              <div className="w-14 h-14 rounded-2xl bg-brand-slate-800 border border-brand-flame-500/40 flex items-center justify-center text-3xl shrink-0 shadow-lg">
                {menu.logoEmoji}
              </div>
              <div>
                <div className="flex items-center flex-wrap gap-1.5">
                  <h1 className="text-xl font-black tracking-tight">{menu.businessName}</h1>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                      menu.isOpen
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                    }`}
                  >
                    {menu.isOpen ? '● Abierto' : '● Cerrado'}
                  </span>
                </div>
                {menu.scheduleText && (
                  <p className="text-[11px] text-slate-300 flex items-center space-x-1 mt-0.5">
                    <Clock className="w-3 h-3 text-brand-flame-400" />
                    <span>{menu.scheduleText}</span>
                  </p>
                )}
                {menu.address && (
                  <p className="text-[11px] text-slate-400 flex items-center space-x-1 mt-0.5">
                    <MapPin className="w-3 h-3" />
                    <span>{menu.address}</span>
                  </p>
                )}
              </div>
            </div>

            <div className="text-right shrink-0">
              <span className="px-2.5 py-1 rounded-xl bg-brand-slate-800 border border-slate-700 text-[11px] font-bold text-brand-gold-400 block">
                Bs {rate.toFixed(2)}/$
              </span>
            </div>
          </div>

          {!menu.isOpen && (
            <div className="p-2.5 rounded-xl bg-rose-950/70 border border-rose-500/40 text-xs text-rose-200 font-bold">
              En este momento estamos cerrados. Puedes consultar el menú y precios para tu próxima visita.
            </div>
          )}
        </div>
      </header>

      {/* Search & Categories */}
      <div className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200 px-4 py-3">
        <div className="max-w-3xl mx-auto space-y-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="¿Qué te provoca hoy? Buscar..."
              className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-flame-500"
            />
          </div>

          <div className="flex items-center space-x-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => setSelectedCat('all')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-black whitespace-nowrap ${
                selectedCat === 'all'
                  ? 'bg-brand-flame-600 text-white'
                  : 'bg-slate-100 text-slate-700'
              }`}
            >
              Todo el Menú
            </button>
            {menu.categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedCat(c.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap ${
                  selectedCat === c.id
                    ? 'bg-brand-flame-600 text-white'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                {c.emoji} {c.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Menu Grid */}
      <main className="max-w-3xl mx-auto p-4 space-y-3">
        {confirmedWaText && (
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-900 space-y-2">
            <div className="flex items-center space-x-2 font-black text-sm">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              <span>¡Pedido enviado! Confírmalo en WhatsApp</span>
            </div>
            <p className="text-xs text-emerald-800">
              Si no se abrió WhatsApp automáticamente, pulsa el botón para enviar tu pedido y comprobante al local:
            </p>
            <button
              type="button"
              onClick={() => openWhatsApp(menu.phone || '', confirmedWaText)}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 text-white font-black text-xs inline-flex items-center space-x-1.5"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Abrir WhatsApp ahora</span>
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {filteredItems.map((it) => {
            const pUSD = getItemUSD(it);
            const pVES = toVES(pUSD);
            return (
              <div
                key={it.id}
                onClick={() => menu.isOpen && openCustomize(it)}
                className={`bg-white rounded-2xl border p-3.5 flex items-center gap-3.5 transition ${
                  !it.available
                    ? 'opacity-55 border-slate-200 bg-slate-50'
                    : menu.isOpen
                    ? 'border-slate-200 hover:border-brand-flame-400 hover:shadow-md cursor-pointer active:scale-[0.99]'
                    : 'border-slate-200'
                }`}
              >
                {it.imageWebp ? (
                  <img
                    src={it.imageWebp}
                    alt={it.name}
                    className="w-20 h-20 rounded-2xl object-cover border border-slate-200 shrink-0"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-2xl bg-brand-slate-900 text-3xl flex items-center justify-center shrink-0">
                    {it.emoji || '🍔'}
                  </div>
                )}

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <h2 className="font-black text-sm text-slate-900 leading-tight">{it.name}</h2>
                    {!it.available && (
                      <span className="px-2 py-0.5 rounded bg-rose-600 text-white text-[9px] font-black shrink-0">
                        AGOTADO
                      </span>
                    )}
                  </div>
                  {it.description && (
                    <p className="text-[11px] text-slate-500 line-clamp-2 leading-snug">
                      {it.description}
                    </p>
                  )}
                  <div className="flex items-center justify-between pt-1">
                    <div>
                      <span className="text-base font-black text-brand-flame-600">
                        ${pUSD.toFixed(2)}
                      </span>
                      <span className="ml-1.5 text-[11px] font-bold text-slate-400">
                        Bs {pVES.toLocaleString('es-VE', { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                    {it.available && menu.isOpen && (
                      <span className="w-8 h-8 rounded-xl bg-brand-flame-600 text-white flex items-center justify-center shadow-sm">
                        <Plus className="w-4 h-4" />
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <p className="text-center text-[11px] text-slate-400 pt-6">
          Menú Digital impulsado por <strong>ComercioPro Food</strong> 🔥
        </p>
      </main>

      {/* Sticky Floating Cart Bar */}
      {cart.length > 0 && (
        <div className="fixed bottom-4 inset-x-4 z-30 max-w-3xl mx-auto">
          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className="w-full py-4 px-5 rounded-2xl bg-brand-flame-600 hover:bg-brand-flame-700 text-white shadow-2xl shadow-brand-flame-600/40 flex items-center justify-between font-black text-sm"
          >
            <span className="flex items-center space-x-2.5">
              <span className="px-2.5 py-0.5 rounded-lg bg-white/20 text-xs">{totalCount}</span>
              <span>Ver mi Pedido</span>
            </span>
            <span>
              ${subtotalUSD.toFixed(2)} · Bs {toVES(subtotalUSD).toLocaleString('es-VE', { minimumFractionDigits: 2 })}
            </span>
          </button>
        </div>
      )}

      {/* Customize Item Modal */}
      {activeItem && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white rounded-t-3xl sm:rounded-3xl max-w-md w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="bg-brand-slate-900 text-white p-4 flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <span className="text-2xl">{activeItem.emoji || '🍔'}</span>
                <div>
                  <h3 className="font-black text-base">{activeItem.name}</h3>
                  <p className="text-xs text-brand-gold-400 font-bold">
                    ${getItemUSD(activeItem).toFixed(2)}
                  </p>
                </div>
              </div>
              <button type="button" onClick={() => setActiveItem(null)} className="p-1 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-4 text-xs">
              {activeItem.description && (
                <p className="text-slate-600">{activeItem.description}</p>
              )}

              <div className="flex items-center justify-between bg-slate-50 rounded-2xl p-3 border border-slate-200">
                <span className="font-black text-slate-800">Cantidad</span>
                <div className="flex items-center space-x-3">
                  <button
                    type="button"
                    onClick={() => setItemQty((q) => Math.max(1, q - 1))}
                    className="w-9 h-9 rounded-xl bg-white border border-slate-300 flex items-center justify-center"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="text-lg font-black w-6 text-center">{itemQty}</span>
                  <button
                    type="button"
                    onClick={() => setItemQty((q) => q + 1)}
                    className="w-9 h-9 rounded-xl bg-brand-slate-900 text-white flex items-center justify-center"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {activeItem.extras.length > 0 && (
                <div className="space-y-2">
                  <p className="font-black text-slate-800 uppercase text-[11px]">
                    ¿Agregar extras?
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {activeItem.extras.map((ex) => {
                      const on = pickedExtras.includes(ex.id);
                      return (
                        <button
                          key={ex.id}
                          type="button"
                          onClick={() =>
                            setPickedExtras((prev) =>
                              prev.includes(ex.id) ? prev.filter((x) => x !== ex.id) : [...prev, ex.id]
                            )
                          }
                          className={`p-2.5 rounded-xl border text-left flex items-center justify-between ${
                            on
                              ? 'bg-emerald-50 border-emerald-500 text-emerald-900'
                              : 'bg-white border-slate-200 text-slate-700'
                          }`}
                        >
                          <div>
                            <p className="font-bold">{ex.name}</p>
                            <p className="text-[11px] font-black text-emerald-700">
                              +${ex.priceUSD.toFixed(2)}
                            </p>
                          </div>
                          {on && <Check className="w-4 h-4 text-emerald-600" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {activeItem.quickRemovals.length > 0 && (
                <div className="space-y-2">
                  <p className="font-black text-slate-800 uppercase text-[11px]">
                    ¿Quitar algún ingrediente?
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {activeItem.quickRemovals.map((r) => {
                      const on = pickedRemovals.includes(r);
                      return (
                        <button
                          key={r}
                          type="button"
                          onClick={() =>
                            setPickedRemovals((prev) =>
                              prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r]
                            )
                          }
                          className={`px-3 py-1.5 rounded-xl border font-bold ${
                            on
                              ? 'bg-rose-600 text-white border-rose-600'
                              : 'bg-white text-slate-700 border-slate-200'
                          }`}
                        >
                          {r}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <input
                type="text"
                maxLength={120}
                placeholder="Nota adicional (ej. salsa de ajo aparte, bien cocida...)"
                value={itemNote}
                onChange={(e) => setItemNote(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
              />
            </div>

            <div className="p-4 border-t border-slate-100 bg-slate-50">
              <button
                type="button"
                onClick={confirmAddItem}
                className="w-full py-3.5 rounded-2xl bg-brand-flame-600 text-white font-black text-sm shadow-lg"
              >
                Agregar al Pedido
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cart & Checkout Drawer */}
      {isCartOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white rounded-t-3xl sm:rounded-3xl max-w-lg w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="bg-brand-slate-900 text-white p-4 flex items-center justify-between">
              <h3 className="font-black text-base">Tu Pedido ({totalCount})</h3>
              <button type="button" onClick={() => setIsCartOpen(false)} className="p-1 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitOrder} className="p-4 overflow-y-auto space-y-4 text-xs">
              {/* Items */}
              <div className="space-y-2">
                {cart.map((l) => (
                  <div
                    key={l.lineId}
                    className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-start justify-between gap-2"
                  >
                    <div>
                      <p className="font-black text-slate-900">
                        {l.quantity}× {l.name}
                      </p>
                      {l.extras.length > 0 && (
                        <p className="text-[11px] text-emerald-700 font-bold">
                          + {l.extras.map((e) => e.name).join(', ')}
                        </p>
                      )}
                      {l.removals.length > 0 && (
                        <p className="text-[11px] text-rose-600 font-bold">
                          {l.removals.join(', ')}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center space-x-2">
                      <span className="font-black">${l.lineTotalUSD.toFixed(2)}</span>
                      <button
                        type="button"
                        onClick={() => setCart((p) => p.filter((x) => x.lineId !== l.lineId))}
                        className="text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Modality */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setModality('para_llevar')}
                  className={`py-2.5 rounded-xl border font-black flex items-center justify-center space-x-1.5 ${
                    modality === 'para_llevar'
                      ? 'bg-brand-slate-900 text-white border-brand-slate-900'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>Retirar en local</span>
                </button>
                <button
                  type="button"
                  onClick={() => setModality('delivery')}
                  className={`py-2.5 rounded-xl border font-black flex items-center justify-center space-x-1.5 ${
                    modality === 'delivery'
                      ? 'bg-brand-slate-900 text-white border-brand-slate-900'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  <Bike className="w-4 h-4" />
                  <span>Delivery</span>
                </button>
              </div>

              {/* Customer info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  maxLength={80}
                  placeholder="Tu nombre *"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="px-3 py-2.5 rounded-xl border border-slate-300 font-semibold"
                />
                <input
                  type="tel"
                  required
                  maxLength={25}
                  placeholder="Tu WhatsApp (0412...) *"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="px-3 py-2.5 rounded-xl border border-slate-300 font-semibold"
                />
              </div>

              {modality === 'delivery' && (
                <div className="space-y-2">
                  {menu.deliveryZones.length > 0 && (
                    <select
                      value={selectedZoneId}
                      onChange={(e) => setSelectedZoneId(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-300 font-bold bg-white"
                    >
                      {menu.deliveryZones.map((z) => (
                        <option key={z.id} value={z.id}>
                          🛵 {z.name} (+${z.feeUSD.toFixed(2)})
                        </option>
                      ))}
                    </select>
                  )}
                  <input
                    type="text"
                    required
                    maxLength={200}
                    placeholder="Dirección exacta y punto de referencia *"
                    value={customerAddress}
                    onChange={(e) => setCustomerAddress(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-amber-300 bg-amber-50/40 font-semibold"
                  />
                </div>
              )}

              {/* Payment */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="px-3 py-2.5 rounded-xl border border-slate-300 font-bold bg-white"
                >
                  {PUBLIC_PAYMENT_OPTIONS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  maxLength={40}
                  placeholder="Ref. pago o billete vuelto (opc.)"
                  value={paymentRef}
                  onChange={(e) => setPaymentRef(e.target.value)}
                  className="px-3 py-2.5 rounded-xl border border-slate-300"
                />
              </div>

              <input
                type="text"
                maxLength={250}
                placeholder="Comentario extra del pedido (opcional)"
                value={orderNotes}
                onChange={(e) => setOrderNotes(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />

              {submitError && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-bold">
                  {submitError}
                </div>
              )}

              {/* Total & Submit */}
              <div className="p-3.5 rounded-2xl bg-slate-900 text-white space-y-1">
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span>Subtotal comida</span>
                  <span>${subtotalUSD.toFixed(2)}</span>
                </div>
                {deliveryFeeUSD > 0 && (
                  <div className="flex justify-between text-[11px] text-amber-300">
                    <span>Delivery ({selectedZone?.name})</span>
                    <span>+${deliveryFeeUSD.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between items-baseline pt-1 border-t border-slate-800">
                  <span className="font-black text-sm">TOTAL</span>
                  <span className="text-lg font-black text-brand-gold-400">
                    ${totalUSD.toFixed(2)}{' '}
                    <span className="text-xs text-slate-300">
                      / Bs {toVES(totalUSD).toLocaleString('es-VE', { minimumFractionDigits: 2 })}
                    </span>
                  </span>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm flex items-center justify-center space-x-2 shadow-lg disabled:opacity-50"
              >
                <MessageCircle className="w-5 h-5" />
                <span>{submitting ? 'Enviando...' : 'Enviar Pedido y Abrir WhatsApp'}</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
