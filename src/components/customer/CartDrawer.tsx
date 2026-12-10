import { useEffect, useState } from 'react';
import { AlertTriangle, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { ApiError, createOrder } from '../../lib/api.ts';
import { formatRupiah, formatVariantSummary } from '../../lib/pricing.ts';
import type { CartItem, Order, OrderType, ShopProfile } from '../../lib/types.ts';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  profile: ShopProfile;
  onClose: () => void;
  onUpdateQty: (cartKey: string, delta: number) => void;
  onRemoveItem: (cartKey: string) => void;
  onMarkUnavailable: (unavailableMenuIds: string[]) => void;
  onOrderSuccess: (order: Order) => void;
}

export function CartDrawer({
  open,
  items,
  profile,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onMarkUnavailable,
  onOrderSuccess,
}: CartDrawerProps) {
  const [customerName, setCustomerName] = useState('');
  const [customerWhatsapp, setCustomerWhatsapp] = useState('');
  const [orderType, setOrderType] = useState<OrderType>('dine_in');
  const [tableNumber, setTableNumber] = useState('');
  const [paymentMethod, setPaymentMethod] = useState(
    profile.payment_methods[0] || 'QRIS'
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (
      profile.payment_methods.length > 0 &&
      !profile.payment_methods.includes(paymentMethod)
    ) {
      setPaymentMethod(profile.payment_methods[0]);
    }
  }, [profile.payment_methods, paymentMethod]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const totalAmount = items.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  );
  const hasUnavailableItems = items.some((i) => i.unavailableError);

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (items.length === 0) {
      setErrorMessage('Keranjang Anda masih kosong.');
      return;
    }

    if (hasUnavailableItems) {
      setErrorMessage(
        'Hapus item yang stoknya habis terlebih dahulu sebelum melanjutkan.'
      );
      return;
    }

    if (customerName.trim().length < 2) {
      setErrorMessage('Nama pemesan wajib diisi (minimal 2 karakter).');
      return;
    }

    const digits = customerWhatsapp.replace(/[^\d]/g, '');
    if (digits.length < 8 || digits.length > 16) {
      setErrorMessage('Nomor WhatsApp wajib diisi dengan 8–16 digit angka.');
      return;
    }

    if (orderType === 'dine_in' && !tableNumber.trim()) {
      setErrorMessage('Nomor meja wajib diisi untuk pesanan Dine-in.');
      return;
    }

    setSubmitting(true);
    try {
      const order = await createOrder({
        customer_name: customerName.trim(),
        customer_whatsapp: customerWhatsapp.trim(),
        order_type: orderType,
        table_number: orderType === 'dine_in' ? tableNumber.trim() : null,
        payment_method: paymentMethod,
        items: items.map((item) => ({
          menu_id: item.menuId,
          quantity: item.quantity,
          selected_variants: item.selectedVariants,
          notes: item.notes,
        })),
      });
      onOrderSuccess(order);
    } catch (err) {
      if (err instanceof ApiError && err.unavailableMenuIds?.length) {
        onMarkUnavailable(err.unavailableMenuIds);
      }
      setErrorMessage(
        err instanceof Error ? err.message : 'Gagal membuat pesanan.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-drawer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full w-full max-w-md flex-col bg-[#FAF7F2] shadow-2xl">
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-[#E6DDD0] bg-white px-5 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-[#9F6226]" aria-hidden="true" />
            <h2
              id="cart-drawer-title"
              className="font-display text-lg font-bold text-[#221813]"
            >
              Keranjang Pesanan
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup keranjang"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#5A4A40] hover:bg-[#F2ECE1]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#EFE7DB] text-[#9F6226]">
                <ShoppingBag className="h-6 w-6" aria-hidden="true" />
              </div>
              <p className="mt-4 font-display text-lg font-semibold text-[#221813]">
                Keranjang Masih Kosong
              </p>
              <p className="mt-1 max-w-xs text-sm text-[#66564B]">
                Pilih kopi atau pastry favorit Anda dari katalog menu untuk mulai memesan.
              </p>
            </div>
          ) : (
            <form id="checkout-form" onSubmit={handleCheckout} className="space-y-6">
              {errorMessage && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] p-3.5 text-sm text-[#991B1B]"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* Cart Items List */}
              <div className="space-y-3">
                {items.map((item) => {
                  const variantText = formatVariantSummary(item.selectedVariants);
                  return (
                    <div
                      key={item.cartKey}
                      className={`rounded-xl border p-3.5 ${
                        item.unavailableError
                          ? 'border-[#DC2626] bg-[#FEF2F2]'
                          : 'border-[#E6DDD0] bg-white'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-semibold text-[#221813]">
                              {item.name}
                            </h3>
                            {item.unavailableError && (
                              <span className="rounded bg-[#FEE2E2] px-2 py-0.5 text-xs font-semibold text-[#991B1B]">
                                Stok Habis
                              </span>
                            )}
                          </div>
                          {variantText && (
                            <p className="mt-0.5 text-xs text-[#66564B]">
                              {variantText}
                            </p>
                          )}
                          {item.notes && (
                            <p className="mt-1 text-xs italic text-[#66564B]">
                              Catatan: "{item.notes}"
                            </p>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.cartKey)}
                          aria-label={`Hapus ${item.name} dari keranjang`}
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#8E7D71] hover:bg-[#FEE2E2] hover:text-[#991B1B]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="mt-3 flex items-center justify-between border-t border-[#EFE7DB] pt-2.5">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            aria-label={`Kurangi jumlah ${item.name}`}
                            onClick={() => onUpdateQty(item.cartKey, -1)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#E6DDD0] bg-[#FAF7F2] text-[#221813] hover:bg-[#F2ECE1]"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="min-w-[1.75rem] text-center font-mono text-sm font-semibold tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            aria-label={`Tambah jumlah ${item.name}`}
                            onClick={() => onUpdateQty(item.cartKey, 1)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#E6DDD0] bg-[#FAF7F2] text-[#221813] hover:bg-[#F2ECE1]"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="text-right font-mono tabular-nums">
                          {item.quantity > 1 && (
                            <span className="block text-[11px] text-[#66564B]">
                              @ {formatRupiah(item.unitPrice)}
                            </span>
                          )}
                          <span className="text-sm font-semibold text-[#221813]">
                            {formatRupiah(item.unitPrice * item.quantity)}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Customer Details Form */}
              <div className="space-y-4 border-t border-[#E6DDD0] pt-5">
                <h3 className="font-display text-base font-bold text-[#221813]">
                  Informasi Pemesan
                </h3>

                <div>
                  <label
                    htmlFor="checkout-name"
                    className="block text-xs font-semibold text-[#221813]"
                  >
                    Nama Pemesan *
                  </label>
                  <input
                    id="checkout-name"
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Contoh: Raka Pratama"
                    className="mt-1.5 h-11 w-full rounded-lg border border-[#E6DDD0] bg-white px-3.5 text-sm text-[#221813] focus:border-[#B87333] focus:outline-none focus:ring-2 focus:ring-[#B87333]/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="checkout-whatsapp"
                    className="block text-xs font-semibold text-[#221813]"
                  >
                    Nomor WhatsApp *
                  </label>
                  <input
                    id="checkout-whatsapp"
                    type="tel"
                    required
                    value={customerWhatsapp}
                    onChange={(e) => setCustomerWhatsapp(e.target.value)}
                    placeholder="Contoh: 081234567890"
                    className="mt-1.5 h-11 w-full rounded-lg border border-[#E6DDD0] bg-white px-3.5 font-mono text-sm text-[#221813] focus:border-[#B87333] focus:outline-none focus:ring-2 focus:ring-[#B87333]/20"
                  />
                </div>

                {/* Dine-in vs Takeaway */}
                <div>
                  <span className="block text-xs font-semibold text-[#221813]">
                    Tipe Pesanan *
                  </span>
                  <div className="mt-1.5 grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setOrderType('dine_in')}
                      className={`min-h-[42px] rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                        orderType === 'dine_in'
                          ? 'border-[#B87333] bg-[#B87333]/10 text-[#8F531D] font-semibold'
                          : 'border-[#E6DDD0] bg-white text-[#5A4A40] hover:bg-[#F2ECE1]'
                      }`}
                    >
                      Dine-in (Makan di Tempat)
                    </button>
                    <button
                      type="button"
                      onClick={() => setOrderType('takeaway')}
                      className={`min-h-[42px] rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                        orderType === 'takeaway'
                          ? 'border-[#B87333] bg-[#B87333]/10 text-[#8F531D] font-semibold'
                          : 'border-[#E6DDD0] bg-white text-[#5A4A40] hover:bg-[#F2ECE1]'
                      }`}
                    >
                      Takeaway (Bawa Pulang)
                    </button>
                  </div>
                </div>

                {orderType === 'dine_in' && (
                  <div>
                    <label
                      htmlFor="checkout-table"
                      className="block text-xs font-semibold text-[#221813]"
                    >
                      Nomor Meja *
                    </label>
                    <input
                      id="checkout-table"
                      type="text"
                      required
                      value={tableNumber}
                      onChange={(e) => setTableNumber(e.target.value)}
                      placeholder="Contoh: Meja 05"
                      className="mt-1.5 h-11 w-full rounded-lg border border-[#E6DDD0] bg-white px-3.5 text-sm text-[#221813] focus:border-[#B87333] focus:outline-none focus:ring-2 focus:ring-[#B87333]/20"
                    />
                  </div>
                )}

                {/* Payment Method */}
                <div>
                  <span className="block text-xs font-semibold text-[#221813]">
                    Metode Pembayaran *
                  </span>
                  <div className="mt-1.5 grid grid-cols-1 gap-2">
                    {profile.payment_methods.map((method) => {
                      const active = paymentMethod === method;
                      return (
                        <label
                          key={method}
                          className={`flex min-h-[44px] cursor-pointer items-center gap-3 rounded-lg border px-3.5 py-2 text-sm transition-colors ${
                            active
                              ? 'border-[#B87333] bg-[#B87333]/10 text-[#8F531D] font-semibold'
                              : 'border-[#E6DDD0] bg-white text-[#221813] hover:bg-[#F2ECE1]'
                          }`}
                        >
                          <input
                            type="radio"
                            name="payment_method"
                            value={method}
                            checked={active}
                            onChange={() => setPaymentMethod(method)}
                            className="h-4 w-4 accent-[#B87333]"
                          />
                          <span>{method}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>
            </form>
          )}
        </div>

        {/* Drawer Footer */}
        {items.length > 0 && (
          <div className="border-t border-[#E6DDD0] bg-white p-5">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-medium text-[#66564B]">
                Total Pembayaran
              </span>
              <span className="font-mono text-xl font-bold text-[#221813] tabular-nums">
                {formatRupiah(totalAmount)}
              </span>
            </div>
            <button
              type="submit"
              form="checkout-form"
              disabled={submitting || hasUnavailableItems}
              className={`w-full min-h-[48px] rounded-lg px-5 py-3 text-sm font-semibold text-white transition-colors ${
                submitting || hasUnavailableItems
                  ? 'cursor-not-allowed bg-[#C6B9AA]'
                  : 'bg-[#B87333] hover:bg-[#9F6226]'
              }`}
            >
              {submitting ? 'Memproses Pesanan...' : 'Pesan Sekarang'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
