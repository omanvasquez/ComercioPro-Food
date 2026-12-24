import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import {
  Globe,
  QrCode,
  UploadCloud,
  Copy,
  ExternalLink,
  CheckCircle2,
  XCircle,
  ChefHat,
  MessageCircle,
  Clock,
  Bike,
  ShoppingBag,
  Download,
  Trash2,
} from 'lucide-react';
import { ActiveTab, WebOrder } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { useCurrency } from '../../context/CurrencyContext';
import { useShift } from '../../context/ShiftContext';
import { useMenu } from '../../context/MenuContext';
import { useWebOrders } from '../../context/WebOrdersContext';
import { publishPublicMenu } from '../../services/publicMenuSync';
import { openWhatsApp } from '../../services/whatsappFood';

interface WebOrdersViewProps {
  onNavigateTab: (tab: ActiveTab) => void;
}

export const WebOrdersView: React.FC<WebOrdersViewProps> = ({ onNavigateTab }) => {
  const { tenant, settings, isOwner } = useAuth();
  const { effectiveRate } = useCurrency();
  const { activeShift } = useShift();
  const { categories, menuItems, extras } = useMenu();
  const { webOrders, pendingWebOrders, acceptWebOrder, rejectWebOrder, deleteWebOrder } =
    useWebOrders();

  const [filter, setFilter] = useState<'pendiente' | 'aceptado' | 'rechazado'>('pendiente');
  const [publishing, setPublishing] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [showQrModal, setShowQrModal] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const slug = tenant?.slug || '';
  const publicUrl = slug ? `${window.location.origin}/m/${slug}` : '';

  useEffect(() => {
    if (!publicUrl) {
      setQrDataUrl('');
      return;
    }
    QRCode.toDataURL(publicUrl, {
      width: 360,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then(setQrDataUrl)
      .catch(() => {});
  }, [publicUrl]);

  const handlePublishMenu = async () => {
    if (!tenant) return;
    setPublishing(true);
    try {
      const res = await publishPublicMenu({
        tenant,
        settings,
        effectiveRate,
        categories,
        menuItems,
        extras,
      });
      showToast(`Menú Digital publicado: ${res.itemsCount} plato(s) en /m/${res.slug} 🔥`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error publicando el menú.');
    } finally {
      setPublishing(false);
    }
  };

  const handleCopyLink = async () => {
    if (!publicUrl) return;
    try {
      await navigator.clipboard.writeText(publicUrl);
      showToast('Enlace copiado al portapapeles.');
    } catch {
      showToast(publicUrl);
    }
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = `QR-Menu-${slug || 'comerciopro-food'}.png`;
    a.click();
  };

  const handleAccept = async (wo: WebOrder) => {
    if (!activeShift) {
      showToast('Abre un turno primero para aceptar pedidos web hacia Cocina.');
      return;
    }
    try {
      const created = await acceptWebOrder(wo);
      showToast(
        `Pedido web aceptado → Orden #${created.orderNumber} enviada a Cocina (KDS) y Cuentas Abiertas 🔥`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo aceptar el pedido.');
    }
  };

  const filtered = webOrders.filter((w) => w.status === filter);

  return (
    <div className="h-[calc(100vh-4rem)] overflow-y-auto p-4 sm:p-6 pb-24 md:pb-8">
      <div className="max-w-5xl mx-auto space-y-5">
        {toast && (
          <div className="fixed top-20 right-5 z-50 px-4 py-3 rounded-2xl bg-brand-slate-900 text-white text-xs font-bold shadow-2xl border border-brand-flame-500">
            {toast}
          </div>
        )}

        {/* Menú Digital Publicación & QR Banner */}
        <div className="bg-brand-slate-900 text-white rounded-3xl p-5 sm:p-6 shadow-lg border border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-brand-flame-500/20 border border-brand-flame-500/40 text-brand-flame-400 text-[11px] font-black">
              <Globe className="w-3.5 h-3.5" />
              <span>MENÚ DIGITAL QR + PEDIDOS WHATSAPP</span>
            </div>
            <h1 className="text-xl font-black">Bandeja de Pedidos Web</h1>
            {slug ? (
              <p className="text-xs text-slate-300 break-all">
                Tu enlace público:{' '}
                <a
                  href={publicUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-brand-gold-400 font-bold underline"
                >
                  {publicUrl}
                </a>
              </p>
            ) : (
              <p className="text-xs text-amber-300 font-bold">
                Configura el enlace corto (slug) de tu local en Ajustes para publicar tu Menú Digital QR.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isOwner && (
              <button
                type="button"
                disabled={publishing || !slug}
                onClick={handlePublishMenu}
                className="px-4 py-2.5 rounded-xl bg-brand-flame-600 hover:bg-brand-flame-700 text-white font-black text-xs flex items-center space-x-1.5 shadow-md disabled:opacity-40"
              >
                <UploadCloud className="w-4 h-4" />
                <span>{publishing ? 'Publicando...' : 'Publicar / Sincronizar Menú'}</span>
              </button>
            )}

            {slug ? (
              <>
                <button
                  type="button"
                  onClick={() => setShowQrModal(true)}
                  className="px-3.5 py-2.5 rounded-xl bg-white text-brand-slate-950 font-black text-xs flex items-center space-x-1.5"
                >
                  <QrCode className="w-4 h-4 text-brand-flame-600" />
                  <span>Ver / Descargar QR</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="p-2.5 rounded-xl bg-brand-slate-800 hover:bg-brand-slate-700 border border-slate-700 text-slate-200"
                  title="Copiar enlace"
                >
                  <Copy className="w-4 h-4" />
                </button>
                <a
                  href={publicUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-2.5 rounded-xl bg-brand-slate-800 hover:bg-brand-slate-700 border border-slate-700 text-slate-200"
                  title="Abrir Menú Digital"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
              </>
            ) : (
              isOwner && (
                <button
                  type="button"
                  onClick={() => onNavigateTab('settings')}
                  className="px-4 py-2.5 rounded-xl bg-brand-gold-500 text-brand-slate-950 font-black text-xs"
                >
                  Configurar Slug en Ajustes
                </button>
              )
            )}
          </div>
        </div>

        {/* No Shift warning */}
        {!activeShift && pendingWebOrders.length > 0 && (
          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-between gap-2 text-xs text-rose-800 font-bold">
            <span>Tienes pedidos web esperando, pero no has abierto un turno todavía.</span>
            <button
              type="button"
              onClick={() => onNavigateTab('shifts')}
              className="px-3 py-1.5 rounded-xl bg-rose-600 text-white font-black"
            >
              Abrir Turno
            </button>
          </div>
        )}

        {/* Filter tabs */}
        <div className="flex items-center space-x-2 border-b border-slate-200 pb-2">
          {[
            { id: 'pendiente' as const, label: `Pendientes (${pendingWebOrders.length})` },
            {
              id: 'aceptado' as const,
              label: `Aceptados (${webOrders.filter((w) => w.status === 'aceptado').length})`,
            },
            {
              id: 'rechazado' as const,
              label: `Rechazados (${webOrders.filter((w) => w.status === 'rechazado').length})`,
            },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id)}
              className={`px-4 py-2 rounded-xl text-xs font-black transition ${
                filter === t.id
                  ? 'bg-brand-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Web Orders List */}
        {filtered.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-2">
            <Globe className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm font-bold text-slate-700">
              No hay pedidos web en estado "{filter}".
            </p>
            <p className="text-xs text-slate-400">
              Publica tu Menú Digital y comparte el enlace o QR en Instagram/WhatsApp para empezar a recibir pedidos en vivo aquí.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filtered.map((wo) => {
              const mins = Math.max(1, Math.floor((Date.now() - wo.createdAt) / 60000));
              return (
                <div
                  key={wo.id}
                  className={`bg-white rounded-3xl border p-5 shadow-sm space-y-3.5 text-xs ${
                    wo.status === 'pendiente'
                      ? 'border-brand-flame-400 ring-1 ring-brand-flame-200'
                      : 'border-slate-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center space-x-2">
                        <span className="font-black text-base text-slate-900">
                          {wo.customerName}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-black inline-flex items-center space-x-1 ${
                            wo.modality === 'delivery'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-sky-100 text-sky-800'
                          }`}
                        >
                          {wo.modality === 'delivery' ? (
                            <Bike className="w-3 h-3" />
                          ) : (
                            <ShoppingBag className="w-3 h-3" />
                          )}
                          <span>{wo.modality === 'delivery' ? 'DELIVERY' : 'RETIRAR'}</span>
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 flex items-center space-x-2 mt-0.5">
                        <span>📞 {wo.customerPhone}</span>
                        <span>·</span>
                        <span className="inline-flex items-center space-x-1">
                          <Clock className="w-3 h-3" />
                          <span>Hace {mins} min</span>
                        </span>
                      </p>
                      {wo.customerAddress && (
                        <p className="text-[11px] font-semibold text-amber-800 bg-amber-50 px-2.5 py-1 rounded-lg mt-1.5">
                          📍 {wo.customerAddress}
                          {wo.deliveryZone ? ` (${wo.deliveryZone})` : ''}
                        </p>
                      )}
                    </div>

                    <div className="text-right">
                      <p className="text-lg font-black text-brand-flame-600">
                        ${wo.totalUSD.toFixed(2)}
                      </p>
                      <p className="text-[10px] font-bold text-slate-400">
                        Bs {(wo.totalVES || 0).toLocaleString('es-VE', { minimumFractionDigits: 2 })}
                      </p>
                    </div>
                  </div>

                  {/* Items */}
                  <div className="bg-slate-50 rounded-2xl p-3 border border-slate-100 space-y-1.5">
                    {wo.items.map((it, idx) => (
                      <div key={idx} className="flex justify-between gap-2">
                        <div>
                          <span className="font-bold text-slate-900">
                            {it.quantity}× {it.name}
                          </span>
                          {it.extras.length > 0 && (
                            <p className="text-[10px] text-emerald-700 font-bold">
                              + {it.extras.map((e) => e.name).join(', ')}
                            </p>
                          )}
                          {it.removals.length > 0 && (
                            <p className="text-[10px] text-rose-600 font-bold">
                              {it.removals.join(', ')}
                            </p>
                          )}
                          {it.notes && <p className="text-[10px] italic text-slate-500">"{it.notes}"</p>}
                        </div>
                        <span className="font-bold">${it.lineTotalUSD.toFixed(2)}</span>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                    <span>
                      Pago: <strong>{wo.paymentMethod}</strong>
                      {wo.paymentRef ? ` · Ref: ${wo.paymentRef}` : ''}
                    </span>
                    {wo.notes && <span className="italic">Nota: "{wo.notes}"</span>}
                  </div>

                  {/* Actions */}
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() =>
                        openWhatsApp(
                          wo.customerPhone,
                          `Hola ${wo.customerName}, recibimos tu pedido en *${tenant?.name || 'ComercioPro Food'}* por $${wo.totalUSD.toFixed(2)}.`
                        )
                      }
                      className="px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold flex items-center space-x-1"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>WhatsApp</span>
                    </button>

                    {wo.status === 'pendiente' ? (
                      <div className="flex items-center space-x-2">
                        <button
                          type="button"
                          onClick={() => rejectWebOrder(wo.id, 'Rechazado en caja')}
                          className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold flex items-center space-x-1"
                        >
                          <XCircle className="w-4 h-4" />
                          <span>Rechazar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAccept(wo)}
                          className="px-4 py-2 rounded-xl bg-brand-flame-600 hover:bg-brand-flame-700 text-white font-black flex items-center space-x-1.5 shadow-md"
                        >
                          <ChefHat className="w-4 h-4" />
                          <span>Aceptar → Cocina 🔥</span>
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center space-x-2">
                        <span className="inline-flex items-center space-x-1 font-bold text-slate-500">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>{wo.processedByName || wo.status}</span>
                        </span>
                        {isOwner && (
                          <button
                            type="button"
                            onClick={() => deleteWebOrder(wo.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* QR Modal */}
      {showQrModal && qrDataUrl && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-sm w-full p-6 text-center space-y-4">
            <div>
              <h3 className="font-black text-lg text-slate-900">{tenant?.name}</h3>
              <p className="text-xs text-slate-500">
                Imprime este código QR para tu carrito, barra o mesas
              </p>
            </div>
            <img
              src={qrDataUrl}
              alt="QR Menú Digital"
              className="w-60 h-60 mx-auto rounded-2xl border border-slate-200 p-2 bg-white"
            />
            <p className="text-[11px] font-mono text-brand-flame-600 break-all">{publicUrl}</p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                className="flex-1 py-2.5 rounded-xl border border-slate-300 font-bold text-xs text-slate-700"
              >
                Cerrar
              </button>
              <button
                type="button"
                onClick={handleDownloadQr}
                className="flex-1 py-2.5 rounded-xl bg-brand-slate-900 text-white font-black text-xs flex items-center justify-center space-x-1.5"
              >
                <Download className="w-4 h-4 text-brand-flame-400" />
                <span>Descargar PNG</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
