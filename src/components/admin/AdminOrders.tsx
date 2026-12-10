import { useCallback, useEffect, useState } from 'react';
import { Eye, RefreshCw, X } from 'lucide-react';
import {
  fetchAdminOrderItems,
  fetchAdminOrders,
  updateAdminOrderStatus,
} from '../../lib/api.ts';
import {
  formatRupiah,
  formatVariantSummary,
  ORDER_STATUS_LABELS,
} from '../../lib/pricing.ts';
import type { Order, OrderStatus } from '../../lib/types.ts';

const STATUS_TABS: Array<{ key: string; label: string }> = [
  { key: 'all', label: 'Semua' },
  { key: 'pending', label: 'Menunggu' },
  { key: 'processing', label: 'Diproses' },
  { key: 'ready', label: 'Siap Diambil' },
  { key: 'completed', label: 'Selesai' },
  { key: 'cancelled', label: 'Dibatalkan' },
];

export function AdminOrders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await fetchAdminOrders({
        status: statusFilter,
        date: dateFilter || undefined,
      });
      setOrders(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat daftar pesanan.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, dateFilter]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const openOrderDetail = async (order: Order) => {
    setSelectedOrder(order);
    if (order.items.length > 0) return;

    setLoadingDetail(true);
    try {
      const items = await fetchAdminOrderItems(order.id);
      const hydrated = { ...order, items };
      setSelectedOrder((prev) => (prev?.id === order.id ? hydrated : prev));
      setOrders((prev) => prev.map((o) => (o.id === order.id ? hydrated : o)));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal memuat rincian item pesanan.'
      );
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    setUpdatingId(orderId);
    setError('');
    try {
      const updated = await updateAdminOrderStatus(orderId, nextStatus);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
      if (selectedOrder?.id === orderId) {
        setSelectedOrder(updated);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal memperbarui status pesanan.'
      );
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#221813]">
            Manajemen Pesanan
          </h1>
          <p className="mt-1 text-sm text-[#66564B]">
            Pantau antrean dapur/barista, periksa catatan pembeli, dan perbarui status pesanan.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="orders-date-filter" className="sr-only">
            Filter tanggal pesanan
          </label>
          <input
            id="orders-date-filter"
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="h-10 rounded-lg border border-[#E6DDD0] bg-white px-3 text-sm text-[#221813]"
          />
          {dateFilter && (
            <button
              type="button"
              onClick={() => setDateFilter('')}
              className="h-10 rounded-lg border border-[#E6DDD0] bg-white px-3 text-xs font-medium text-[#5A4A40] hover:bg-[#FAF7F2]"
            >
              Reset
            </button>
          )}
          <button
            type="button"
            onClick={() => void loadOrders()}
            aria-label="Segarkan daftar pesanan"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E6DDD0] bg-white text-[#221813] hover:bg-[#FAF7F2]"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Status Filter Tabs */}
      <div
        role="tablist"
        aria-label="Filter status pesanan"
        className="flex items-center gap-2 overflow-x-auto pb-1"
      >
        {STATUS_TABS.map((tab) => {
          const active = statusFilter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setStatusFilter(tab.key)}
              className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[#221813] text-white'
                  : 'border border-[#E6DDD0] bg-white text-[#5A4A40] hover:bg-[#F2ECE1]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-4 text-sm text-[#991B1B]"
        >
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-[#E6DDD0] bg-white">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#66564B]">
            Memuat pesanan...
          </div>
        ) : orders.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#66564B]">
            Belum ada pesanan untuk filter yang dipilih.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E6DDD0] bg-[#FAF7F2] text-xs font-semibold text-[#5A4A40]">
                <tr>
                  <th className="px-5 py-3">Kode</th>
                  <th className="px-5 py-3">Pelanggan</th>
                  <th className="px-5 py-3">Tipe</th>
                  <th className="px-5 py-3">Pembayaran</th>
                  <th className="px-5 py-3 text-right">Total</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE7DB]">
                {orders.map((order) => (
                  <tr key={order.id} className="hover:bg-[#FAF7F2]/60">
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#221813] tabular-nums whitespace-nowrap">
                      {order.order_code}
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-[#221813]">
                        {order.customer_name}
                      </p>
                      <p className="font-mono text-xs text-[#66564B] tabular-nums">
                        {order.customer_whatsapp}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-[#5A4A40] whitespace-nowrap">
                      {order.order_type === 'dine_in'
                        ? `Dine-in · ${order.table_number || '-'}`
                        : 'Takeaway'}
                    </td>
                    <td className="px-5 py-3.5 text-[#5A4A40] whitespace-nowrap">
                      {order.payment_method}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono font-semibold text-[#221813] tabular-nums whitespace-nowrap">
                      {formatRupiah(order.total_amount)}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <span
                        className={`inline-flex rounded px-2 py-0.5 text-xs font-semibold ${
                          order.status === 'completed'
                            ? 'bg-[#DCFCE7] text-[#14532D]'
                            : order.status === 'cancelled'
                              ? 'bg-[#FEE2E2] text-[#991B1B]'
                              : 'bg-[#FEF3C7] text-[#92400E]'
                        }`}
                      >
                        {ORDER_STATUS_LABELS[order.status]}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void openOrderDetail(order)}
                          aria-label={`Lihat rincian ${order.order_code}`}
                          className="inline-flex h-8 items-center gap-1 rounded-md border border-[#E6DDD0] bg-white px-2.5 text-xs font-medium text-[#221813] hover:bg-[#F2ECE1]"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Detail</span>
                        </button>
                        {order.status === 'pending' && (
                          <button
                            type="button"
                            disabled={updatingId === order.id}
                            onClick={() =>
                              void handleStatusChange(order.id, 'processing')
                            }
                            className="inline-flex h-8 items-center rounded-md bg-[#B87333] px-2.5 text-xs font-semibold text-white hover:bg-[#9F6226]"
                          >
                            Proses
                          </button>
                        )}
                        {order.status === 'processing' && (
                          <button
                            type="button"
                            disabled={updatingId === order.id}
                            onClick={() =>
                              void handleStatusChange(order.id, 'ready')
                            }
                            className="inline-flex h-8 items-center rounded-md bg-[#221813] px-2.5 text-xs font-semibold text-white hover:bg-[#3A2920]"
                          >
                            Siap
                          </button>
                        )}
                        {order.status === 'ready' && (
                          <button
                            type="button"
                            disabled={updatingId === order.id}
                            onClick={() =>
                              void handleStatusChange(order.id, 'completed')
                            }
                            className="inline-flex h-8 items-center rounded-md bg-[#15803D] px-2.5 text-xs font-semibold text-white hover:bg-[#166534]"
                          >
                            Selesai
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Order Detail Modal */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="order-detail-title"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-[#E6DDD0] pb-4">
              <div>
                <p className="text-xs text-[#66564B]">Detail Pesanan</p>
                <h2
                  id="order-detail-title"
                  className="font-mono text-xl font-bold text-[#221813]"
                >
                  {selectedOrder.order_code}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                aria-label="Tutup detail pesanan"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#5A4A40] hover:bg-[#F2ECE1]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-[#FAF7F2] p-4 text-sm">
              <div>
                <p className="text-xs text-[#66564B]">Pemesan</p>
                <p className="font-semibold text-[#221813]">
                  {selectedOrder.customer_name}
                </p>
                <p className="font-mono text-xs text-[#66564B]">
                  {selectedOrder.customer_whatsapp}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#66564B]">Layanan &amp; Bayar</p>
                <p className="font-semibold text-[#221813]">
                  {selectedOrder.order_type === 'dine_in'
                    ? `Dine-in (${selectedOrder.table_number})`
                    : 'Takeaway'}
                </p>
                <p className="text-xs text-[#66564B]">
                  {selectedOrder.payment_method}
                </p>
              </div>
            </div>

            <div className="mt-5">
              <h3 className="text-xs font-bold uppercase tracking-wide text-[#66564B]">
                Rincian Item &amp; Varian
              </h3>
              {loadingDetail ? (
                <p className="py-4 text-sm text-[#66564B]">
                  Memuat rincian item...
                </p>
              ) : (
                <ul className="mt-2 divide-y divide-[#EFE7DB]">
                  {selectedOrder.items.map((item) => {
                    const summary = formatVariantSummary(item.selected_variants);
                    return (
                      <li
                        key={item.id}
                        className="flex items-start justify-between gap-3 py-3 text-sm"
                      >
                        <div>
                          <p className="font-semibold text-[#221813]">
                            <span className="font-mono tabular-nums">
                              {item.quantity}x
                            </span>{' '}
                            {item.menu_name_snapshot}
                          </p>
                          {summary && (
                            <p className="text-xs text-[#66564B]">{summary}</p>
                          )}
                          {item.notes && (
                            <p className="mt-1 rounded bg-[#FEF3C7]/60 px-2 py-1 text-xs text-[#92400E]">
                              Catatan: {item.notes}
                            </p>
                          )}
                        </div>
                        <span className="font-mono font-semibold text-[#221813] tabular-nums">
                          {formatRupiah(item.subtotal)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
              <div className="mt-3 flex items-center justify-between border-t border-[#E6DDD0] pt-3">
                <span className="font-semibold text-[#221813]">Total</span>
                <span className="font-mono text-lg font-bold text-[#221813] tabular-nums">
                  {formatRupiah(selectedOrder.total_amount)}
                </span>
              </div>
            </div>

            {/* Status Action Buttons */}
            <div className="mt-6 border-t border-[#E6DDD0] pt-4">
              <p className="mb-2.5 text-xs font-semibold text-[#5A4A40]">
                Status Saat Ini: {ORDER_STATUS_LABELS[selectedOrder.status]}
              </p>
              <div className="flex flex-wrap gap-2">
                {selectedOrder.status === 'pending' && (
                  <button
                    type="button"
                    disabled={updatingId === selectedOrder.id}
                    onClick={() =>
                      void handleStatusChange(selectedOrder.id, 'processing')
                    }
                    className="min-h-[40px] rounded-lg bg-[#B87333] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9F6226]"
                  >
                    Proses Pesanan
                  </button>
                )}
                {selectedOrder.status === 'processing' && (
                  <button
                    type="button"
                    disabled={updatingId === selectedOrder.id}
                    onClick={() =>
                      void handleStatusChange(selectedOrder.id, 'ready')
                    }
                    className="min-h-[40px] rounded-lg bg-[#221813] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3A2920]"
                  >
                    Tandai Siap Diambil
                  </button>
                )}
                {(selectedOrder.status === 'processing' ||
                  selectedOrder.status === 'ready') && (
                  <button
                    type="button"
                    disabled={updatingId === selectedOrder.id}
                    onClick={() =>
                      void handleStatusChange(selectedOrder.id, 'completed')
                    }
                    className="min-h-[40px] rounded-lg bg-[#15803D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534]"
                  >
                    Selesaikan Pesanan
                  </button>
                )}
                {(selectedOrder.status === 'pending' ||
                  selectedOrder.status === 'processing' ||
                  selectedOrder.status === 'ready') && (
                  <button
                    type="button"
                    disabled={updatingId === selectedOrder.id}
                    onClick={() =>
                      void handleStatusChange(selectedOrder.id, 'cancelled')
                    }
                    className="min-h-[40px] rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-2 text-xs font-semibold text-[#991B1B] hover:bg-[#FEE2E2]"
                  >
                    Batalkan Pesanan
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
