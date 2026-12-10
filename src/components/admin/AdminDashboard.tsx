import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Database, RefreshCw } from 'lucide-react';
import {
  checkAdminSeedNeeded,
  fetchAdminStats,
  seedInitialStoreData,
  updateAdminOrderStatus,
} from '../../lib/api.ts';
import { formatRupiah, ORDER_STATUS_LABELS } from '../../lib/pricing.ts';
import type { AdminDashboardStats, OrderStatus } from '../../lib/types.ts';

interface AdminDashboardProps {
  onNavigate: (path: string) => void;
  onAuthError: () => void;
  onCatalogChanged: () => void;
}

export function AdminDashboard({
  onNavigate,
  onAuthError,
  onCatalogChanged,
}: AdminDashboardProps) {
  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [seedNeeded, setSeedNeeded] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [data, needsSeed] = await Promise.all([
        fetchAdminStats(),
        checkAdminSeedNeeded(),
      ]);
      setStats(data);
      setSeedNeeded(needsSeed);
    } catch (err) {
      if (
        err instanceof Error &&
        (err.message.includes('permission-denied') ||
          err.message.includes('unauthenticated'))
      ) {
        onAuthError();
        return;
      }
      setError(
        err instanceof Error ? err.message : 'Gagal memuat ringkasan dashboard.'
      );
    } finally {
      setLoading(false);
    }
  }, [onAuthError]);

  useEffect(() => {
    void loadStats();
  }, [loadStats]);

  const handleSeedInitial = async () => {
    setSeeding(true);
    setError('');
    try {
      await seedInitialStoreData();
      setSeedNeeded(false);
      onCatalogChanged();
      await loadStats();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal mengisi data awal kedai.'
      );
    } finally {
      setSeeding(false);
    }
  };

  const handleQuickStatus = async (orderId: string, nextStatus: OrderStatus) => {
    setUpdatingId(orderId);
    try {
      await updateAdminOrderStatus(orderId, nextStatus);
      await loadStats();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui status.');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#221813]">
            Ringkasan Hari Ini
          </h1>
          <p className="mt-1 text-sm text-[#66564B]">
            Pantau performa penjualan dan kelola pesanan masuk secara cepat.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadStats()}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#E6DDD0] bg-white px-4 py-2 text-sm font-medium text-[#221813] hover:bg-[#FAF7F2]"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Segarkan</span>
        </button>
      </div>

      {seedNeeded && (
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-[#D97706]/40 bg-[#FFFBEB] p-5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#B87333]/15 text-[#9F6226]">
              <Database className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-[#221813]">
                Katalog Firestore Masih Kosong
              </h2>
              <p className="mt-0.5 text-sm text-[#5A4A40]">
                Klik tombol di samping untuk mengisi 1 profil Terpaku Kopi, 4 kategori, dan 8 menu awal ke Cloud Firestore sekali saja.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={seeding}
            onClick={() => void handleSeedInitial()}
            className="inline-flex min-h-[42px] shrink-0 items-center justify-center rounded-lg bg-[#B87333] px-4 py-2 text-sm font-semibold text-white hover:bg-[#9F6226] disabled:opacity-60"
          >
            {seeding ? 'Mengisi Data...' : 'Inisialisasi Data Awal'}
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-4 text-sm text-[#991B1B]"
        >
          {error}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E6DDD0] bg-white p-5">
          <p className="text-xs font-medium text-[#66564B]">
            Pendapatan Hari Ini
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-[#221813] tabular-nums">
            {stats ? formatRupiah(stats.todayRevenue) : '—'}
          </p>
          <p className="mt-1 text-xs text-[#66564B]">
            Dari pesanan diproses &amp; selesai
          </p>
        </div>

        <div className="rounded-xl border border-[#E6DDD0] bg-white p-5">
          <p className="text-xs font-medium text-[#66564B]">
            Pesanan Masuk Hari Ini
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-[#221813] tabular-nums">
            {stats ? stats.todayOrderCount : '—'}
          </p>
          <p className="mt-1 text-xs text-[#66564B]">Total transaksi hari ini</p>
        </div>

        <div className="rounded-xl border border-[#E6DDD0] bg-white p-5">
          <p className="text-xs font-medium text-[#66564B]">Pesanan Aktif</p>
          <p className="mt-2 font-mono text-2xl font-bold text-[#9F6226] tabular-nums">
            {stats ? stats.activeOrderCount : '—'}
          </p>
          <p className="mt-1 text-xs text-[#66564B]">
            Menunggu, diproses, atau siap diambil
          </p>
        </div>

        <div className="rounded-xl border border-[#E6DDD0] bg-white p-5">
          <p className="text-xs font-medium text-[#66564B]">Menu Terlaris</p>
          <p className="mt-2 truncate text-lg font-bold text-[#221813]">
            {stats?.bestSellingMenu ? stats.bestSellingMenu.name : 'Belum ada data'}
          </p>
          <p className="mt-1 font-mono text-xs text-[#66564B] tabular-nums">
            {stats?.bestSellingMenu
              ? `${stats.bestSellingMenu.totalQty} porsi terjual`
              : '—'}
          </p>
        </div>
      </div>

      {/* Recent Orders Quick Action Table */}
      <section className="rounded-xl border border-[#E6DDD0] bg-white">
        <div className="flex items-center justify-between border-b border-[#E6DDD0] px-5 py-4">
          <h2 className="font-display text-lg font-bold text-[#221813]">
            Pesanan Terbaru &amp; Antrean Aktif
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('/admin/orders')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#9F6226] hover:underline"
          >
            <span>Lihat Semua Pesanan</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {!stats || stats.recentOrders.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#66564B]">
            Belum ada pesanan yang tercatat.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E6DDD0] bg-[#FAF7F2] text-xs font-semibold text-[#5A4A40]">
                <tr>
                  <th className="px-5 py-3">Kode</th>
                  <th className="px-5 py-3">Pelanggan</th>
                  <th className="px-5 py-3">Layanan</th>
                  <th className="px-5 py-3 text-right">Total</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Aksi Cepat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE7DB]">
                {stats.recentOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-[#FAF7F2]/60">
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#221813] tabular-nums">
                      {order.order_code}
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-[#221813]">
                        {order.customer_name}
                      </p>
                      <p className="text-xs text-[#66564B]">
                        {order.item_count ?? order.items.length} item ·{' '}
                        {order.payment_method}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-[#5A4A40]">
                      {order.order_type === 'dine_in'
                        ? `Dine-in (${order.table_number || '-'})`
                        : 'Takeaway'}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono font-semibold text-[#221813] tabular-nums">
                      {formatRupiah(order.total_amount)}
                    </td>
                    <td className="px-5 py-3.5">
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
                    <td className="px-5 py-3.5 text-right">
                      {order.status === 'pending' && (
                        <button
                          type="button"
                          disabled={updatingId === order.id}
                          onClick={() => void handleQuickStatus(order.id, 'processing')}
                          className="rounded-md bg-[#B87333] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#9F6226] disabled:opacity-50 whitespace-nowrap"
                        >
                          Proses
                        </button>
                      )}
                      {order.status === 'processing' && (
                        <button
                          type="button"
                          disabled={updatingId === order.id}
                          onClick={() => void handleQuickStatus(order.id, 'ready')}
                          className="rounded-md bg-[#221813] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#3A2920] disabled:opacity-50 whitespace-nowrap"
                        >
                          Siap Diambil
                        </button>
                      )}
                      {order.status === 'ready' && (
                        <button
                          type="button"
                          disabled={updatingId === order.id}
                          onClick={() => void handleQuickStatus(order.id, 'completed')}
                          className="rounded-md bg-[#15803D] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#166534] disabled:opacity-50 whitespace-nowrap"
                        >
                          Selesaikan
                        </button>
                      )}
                      {(order.status === 'completed' ||
                        order.status === 'cancelled') && (
                        <span className="text-xs text-[#8E7D71]">Selesai</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
