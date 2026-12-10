import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Coffee,
  PackageCheck,
  RefreshCw,
  Search,
  XCircle,
} from 'lucide-react';
import { fetchOrderByCode } from '../../lib/api.ts';
import {
  formatRupiah,
  formatVariantSummary,
  ORDER_STATUS_LABELS,
} from '../../lib/pricing.ts';
import type { Order, OrderStatus } from '../../lib/types.ts';

interface OrderTrackerViewProps {
  initialCode?: string;
  initialOrder?: Order | null;
  onBackHome: () => void;
}

const PROGRESS_STEPS: Array<{
  status: OrderStatus;
  label: string;
  description: string;
  icon: typeof Clock;
}> = [
  {
    status: 'pending',
    label: 'Menunggu Konfirmasi',
    description: 'Pesanan masuk ke kasir dan menunggu konfirmasi.',
    icon: Clock,
  },
  {
    status: 'processing',
    label: 'Diproses',
    description: 'Barista sedang meracik minuman & menyiapkan hidangan Anda.',
    icon: Coffee,
  },
  {
    status: 'ready',
    label: 'Siap Diambil',
    description: 'Pesanan sudah siap di meja kasir atau diantar ke meja Anda.',
    icon: PackageCheck,
  },
  {
    status: 'completed',
    label: 'Selesai',
    description: 'Terima kasih telah menikmati sajian Terpaku Kopi.',
    icon: CheckCircle2,
  },
];

export function OrderTrackerView({
  initialCode = '',
  initialOrder = null,
  onBackHome,
}: OrderTrackerViewProps) {
  const [searchInput, setSearchInput] = useState(initialCode);
  const [order, setOrder] = useState<Order | null>(initialOrder);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadOrder = async (code: string) => {
    const trimmed = code.trim();
    if (!trimmed) {
      setError('Masukkan kode pesanan terlebih dahulu (contoh: #ORD-20261209-001).');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const found = await fetchOrderByCode(trimmed);
      setOrder(found);
      setSearchInput(found.order_code);
    } catch (err) {
      setOrder(null);
      setError(
        err instanceof Error ? err.message : 'Pesanan tidak ditemukan.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialOrder) {
      setOrder(initialOrder);
      setSearchInput(initialOrder.order_code);
      setError('');
    } else if (initialCode) {
      void loadOrder(initialCode);
    }
  }, [initialCode, initialOrder]);

  const currentStepIndex = order
    ? PROGRESS_STEPS.findIndex((s) => s.status === order.status)
    : -1;

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      <button
        type="button"
        onClick={onBackHome}
        className="inline-flex min-h-[40px] items-center gap-2 text-sm font-medium text-[#5A4A40] hover:text-[#221813]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Kembali ke Menu</span>
      </button>

      <div className="mt-4">
        <h1 className="font-display text-3xl font-bold text-[#221813]">
          Lacak Status Pesanan
        </h1>
        <p className="mt-1.5 text-sm text-[#66564B]">
          Masukkan kode pesanan Anda untuk melihat perkembangan racikan barista secara langsung.
        </p>
      </div>

      {/* Search Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void loadOrder(searchInput);
        }}
        className="mt-6 flex flex-col gap-3 sm:flex-row"
      >
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#66564B]"
            aria-hidden="true"
          />
          <label htmlFor="track-order-code" className="sr-only">
            Kode Pesanan
          </label>
          <input
            id="track-order-code"
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Masukkan kode pesanan (mis. #ORD-20261209-001)"
            className="h-12 w-full rounded-lg border border-[#E6DDD0] bg-white pl-10 pr-4 font-mono text-sm text-[#221813] placeholder:font-sans placeholder:text-[#8E7D71] focus:border-[#B87333] focus:outline-none focus:ring-2 focus:ring-[#B87333]/20"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="inline-flex min-h-[48px] items-center justify-center rounded-lg bg-[#B87333] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#9F6226] whitespace-nowrap shrink-0"
        >
          {loading ? 'Mencari...' : 'Lacak Pesanan'}
        </button>
      </form>

      {error && (
        <div
          role="alert"
          className="mt-6 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-4 text-sm text-[#991B1B]"
        >
          {error}
        </div>
      )}

      {order && (
        <div className="mt-8 space-y-6">
          {/* Header Card */}
          <section className="rounded-2xl border border-[#E6DDD0] bg-white p-5 sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EFE7DB] pb-5">
              <div>
                <p className="text-xs font-medium text-[#66564B]">Kode Pesanan</p>
                <h2 className="mt-1 font-mono text-2xl font-bold text-[#221813] tabular-nums">
                  {order.order_code}
                </h2>
                <p className="mt-1 text-xs text-[#66564B]">
                  Dibuat pada{' '}
                  {new Date(order.created_at).toLocaleString('id-ID', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center rounded-md px-3 py-1.5 text-xs font-semibold ${
                    order.status === 'cancelled'
                      ? 'bg-[#FEE2E2] text-[#991B1B]'
                      : order.status === 'completed'
                        ? 'bg-[#DCFCE7] text-[#14532D]'
                        : 'bg-[#FEF3C7] text-[#92400E]'
                  }`}
                >
                  {ORDER_STATUS_LABELS[order.status]}
                </span>
                <button
                  type="button"
                  onClick={() => void loadOrder(order.order_code)}
                  aria-label="Muat ulang status pesanan"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E6DDD0] bg-[#FAF7F2] text-[#221813] hover:bg-[#F2ECE1]"
                >
                  <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            {/* Visual Status Stepper */}
            {order.status === 'cancelled' ? (
              <div className="mt-6 flex items-start gap-3 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-4 text-[#991B1B]">
                <XCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-semibold">Pesanan Dibatalkan</p>
                  <p className="mt-0.5 text-sm">
                    Pesanan ini telah dibatalkan. Silakan hubungi kasir jika Anda memerlukan bantuan.
                  </p>
                </div>
              </div>
            ) : (
              <div className="mt-6">
                <ol className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                  {PROGRESS_STEPS.map((step, idx) => {
                    const Icon = step.icon;
                    const reached = currentStepIndex >= idx;
                    const isCurrent = currentStepIndex === idx;
                    return (
                      <li
                        key={step.status}
                        className={`rounded-xl border p-3.5 transition-colors ${
                          isCurrent
                            ? 'border-[#B87333] bg-[#B87333]/10'
                            : reached
                              ? 'border-[#15803D]/30 bg-[#DCFCE7]/40'
                              : 'border-[#E6DDD0] bg-[#FAF7F2] opacity-65'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <Icon
                            className={`h-4 w-4 shrink-0 ${
                              isCurrent
                                ? 'text-[#9F6226]'
                                : reached
                                  ? 'text-[#15803D]'
                                  : 'text-[#8E7D71]'
                            }`}
                            aria-hidden="true"
                          />
                          <span className="text-xs font-bold text-[#221813]">
                            {step.label}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#66564B]">
                          {step.description}
                        </p>
                      </li>
                    );
                  })}
                </ol>
              </div>
            )}

            {/* Customer & Receipt Summary */}
            <div className="mt-6 grid grid-cols-1 gap-4 border-t border-[#EFE7DB] pt-5 sm:grid-cols-3">
              <div>
                <p className="text-xs text-[#66564B]">Pemesan</p>
                <p className="mt-0.5 text-sm font-semibold text-[#221813]">
                  {order.customer_name}
                </p>
                <p className="font-mono text-xs text-[#66564B] tabular-nums">
                  {order.customer_whatsapp}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#66564B]">Layanan</p>
                <p className="mt-0.5 text-sm font-semibold text-[#221813]">
                  {order.order_type === 'dine_in'
                    ? `Dine-in (${order.table_number || '-'})`
                    : 'Takeaway'}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#66564B]">Pembayaran</p>
                <p className="mt-0.5 text-sm font-semibold text-[#221813]">
                  {order.payment_method}
                </p>
              </div>
            </div>

            <div className="mt-6 border-t border-[#EFE7DB] pt-5">
              <h3 className="text-sm font-bold text-[#221813]">Rincian Struk</h3>
              <ul className="mt-3 divide-y divide-[#EFE7DB]">
                {order.items.map((item) => {
                  const summary = formatVariantSummary(item.selected_variants);
                  return (
                    <li
                      key={item.id}
                      className="flex items-start justify-between gap-4 py-3 text-sm"
                    >
                      <div>
                        <p className="font-semibold text-[#221813]">
                          <span className="font-mono tabular-nums">{item.quantity}x</span>{' '}
                          {item.menu_name_snapshot}
                        </p>
                        {summary && (
                          <p className="text-xs text-[#66564B]">{summary}</p>
                        )}
                        {item.notes && (
                          <p className="mt-0.5 text-xs italic text-[#66564B]">
                            Catatan: "{item.notes}"
                          </p>
                        )}
                      </div>
                      <span className="font-mono font-semibold text-[#221813] tabular-nums shrink-0">
                        {formatRupiah(item.subtotal)}
                      </span>
                    </li>
                  );
                })}
              </ul>

              <div className="mt-3 flex items-center justify-between border-t border-[#E6DDD0] pt-4">
                <span className="text-sm font-semibold text-[#221813]">Total</span>
                <span className="font-mono text-xl font-bold text-[#221813] tabular-nums">
                  {formatRupiah(order.total_amount)}
                </span>
              </div>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
