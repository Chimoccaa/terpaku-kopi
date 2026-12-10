import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import {
  createAdminMenu,
  deleteAdminMenu,
  fetchAdminMenus,
  fetchCategories,
  toggleAdminMenuStock,
  updateAdminMenu,
  uploadAdminImage,
} from '../../lib/api.ts';
import {
  DEFAULT_DRINK_VARIANTS,
  DEFAULT_PASTRY_VARIANTS,
  formatRupiah,
} from '../../lib/pricing.ts';
import type { Category, MenuItem, MenuVariantsConfig } from '../../lib/types.ts';
import { MenuVisual } from '../customer/MenuVisual.tsx';

interface AdminMenusProps {
  onCatalogChanged: () => void;
}

interface MenuFormState {
  category_id: string;
  name: string;
  description: string;
  base_price: string;
  image_url: string;
  is_available: boolean;
  is_best_seller: boolean;
  hasDrinkVariants: boolean;
  largePriceDelta: string;
}

export function AdminMenus({ onCatalogChanged }: AdminMenusProps) {
  const [menus, setMenus] = useState<MenuItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingMenu, setEditingMenu] = useState<MenuItem | null>(null);
  const [form, setForm] = useState<MenuFormState>({
    category_id: '',
    name: '',
    description: '',
    base_price: '25000',
    image_url: '',
    is_available: true,
    is_best_seller: false,
    hasDrinkVariants: true,
    largePriceDelta: '5000',
  });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [formError, setFormError] = useState('');

  const [deleteTarget, setDeleteTarget] = useState<MenuItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [menuList, catList] = await Promise.all([
        fetchAdminMenus(),
        fetchCategories(),
      ]);
      setMenus(menuList);
      setCategories(catList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat daftar menu.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openCreateModal = () => {
    setEditingMenu(null);
    setFormError('');
    setForm({
      category_id: categories[0]?.id || '',
      name: '',
      description: '',
      base_price: '28000',
      image_url: '',
      is_available: true,
      is_best_seller: false,
      hasDrinkVariants: true,
      largePriceDelta: '5000',
    });
    setModalOpen(true);
  };

  const openEditModal = (menu: MenuItem) => {
    setEditingMenu(menu);
    setFormError('');
    const hasVariants =
      menu.variants.temperatures.length > 0 ||
      menu.variants.sizes.length > 0 ||
      menu.variants.sugar_levels.length > 0;
    const largeSize = menu.variants.sizes.find(
      (s) => s.label.toLowerCase() === 'large'
    );
    setForm({
      category_id: menu.category_id,
      name: menu.name,
      description: menu.description,
      base_price: String(menu.base_price),
      image_url: menu.image_url,
      is_available: menu.is_available,
      is_best_seller: menu.is_best_seller,
      hasDrinkVariants: hasVariants,
      largePriceDelta: String(largeSize ? largeSize.price_delta : 0),
    });
    setModalOpen(true);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError('');

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setFormError('Format file harus JPG, PNG, atau WEBP.');
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setFormError('Ukuran gambar maksimal 2 MB.');
      return;
    }

    setUploading(true);
    try {
      const uploaded = await uploadAdminImage(file, 'menu-images');
      setForm((prev) => ({ ...prev, image_url: uploaded.url }));
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal mengunggah gambar.');
    } finally {
      setUploading(false);
    }
  };

  const handleSaveMenu = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const parsedPrice = Number(form.base_price);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setFormError('Harga dasar harus berupa angka >= 0.');
      return;
    }

    const largeDelta = Number(form.largePriceDelta || 0);
    if (!Number.isFinite(largeDelta) || largeDelta < 0) {
      setFormError('Selisih harga ukuran Large harus >= 0.');
      return;
    }

    const variants: MenuVariantsConfig = form.hasDrinkVariants
      ? {
          ...DEFAULT_DRINK_VARIANTS,
          sizes: [
            { label: 'Regular', price_delta: 0 },
            { label: 'Large', price_delta: Math.round(largeDelta) },
          ],
        }
      : DEFAULT_PASTRY_VARIANTS;

    const payload = {
      category_id: form.category_id,
      name: form.name.trim(),
      description: form.description.trim(),
      base_price: Math.round(parsedPrice),
      image_url: form.image_url.trim(),
      is_available: form.is_available,
      is_best_seller: form.is_best_seller,
      variants,
    };

    setSaving(true);
    try {
      if (editingMenu) {
        await updateAdminMenu(editingMenu.id, payload);
      } else {
        await createAdminMenu(payload);
      }
      setModalOpen(false);
      await loadData();
      onCatalogChanged();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan menu.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStock = async (menu: MenuItem) => {
    try {
      const res = await toggleAdminMenuStock(menu.id, !menu.is_available);
      setMenus((prev) =>
        prev.map((m) =>
          m.id === menu.id ? { ...m, is_available: res.is_available } : m
        )
      );
      onCatalogChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah status stok.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteAdminMenu(deleteTarget.id);
      setDeleteTarget(null);
      await loadData();
      onCatalogChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus menu.');
    } finally {
      setDeleting(false);
    }
  };

  const filteredMenus = menus.filter((m) => {
    const matchesCat =
      categoryFilter === 'all' || String(m.category_id) === categoryFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      m.name.toLowerCase().includes(q) ||
      m.description.toLowerCase().includes(q);
    return matchesCat && matchesSearch;
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#221813]">
            Manajemen Menu
          </h1>
          <p className="mt-1 text-sm text-[#66564B]">
            Tambah, ubah harga, atur varian minuman, dan kelola ketersediaan stok harian.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#B87333] px-4 py-2 text-sm font-semibold text-white hover:bg-[#9F6226] whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Tambah Menu</span>
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-4 text-sm text-[#991B1B]"
        >
          {error}
        </div>
      )}

      {/* Search & Filter Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#E6DDD0] bg-white p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#66564B]"
            aria-hidden="true"
          />
          <label htmlFor="admin-menu-search" className="sr-only">
            Cari menu
          </label>
          <input
            id="admin-menu-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama atau deskripsi menu..."
            className="h-10 w-full rounded-lg border border-[#E6DDD0] bg-[#FAF7F2] pl-9 pr-3 text-sm text-[#221813] focus:border-[#B87333] focus:bg-white focus:outline-none"
          />
        </div>

        <label htmlFor="admin-menu-cat" className="sr-only">
          Filter kategori
        </label>
        <select
          id="admin-menu-cat"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="h-10 rounded-lg border border-[#E6DDD0] bg-[#FAF7F2] px-3 text-sm text-[#221813] focus:border-[#B87333] focus:outline-none"
        >
          <option value="all">Semua Kategori</option>
          {categories.map((cat) => (
            <option key={cat.id} value={String(cat.id)}>
              {cat.name}
            </option>
          ))}
        </select>
      </div>

      {/* Menus Table */}
      <div className="overflow-hidden rounded-xl border border-[#E6DDD0] bg-white">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#66564B]">
            Memuat data menu...
          </div>
        ) : filteredMenus.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#66564B]">
            Tidak ada menu yang sesuai filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E6DDD0] bg-[#FAF7F2] text-xs font-semibold text-[#5A4A40]">
                <tr>
                  <th className="px-5 py-3">Menu</th>
                  <th className="px-5 py-3">Kategori</th>
                  <th className="px-5 py-3 text-right">Harga Regular / Large</th>
                  <th className="px-5 py-3">Stok</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE7DB]">
                {filteredMenus.map((menu) => {
                  const largeVariant = menu.variants.sizes.find(
                    (s) => s.label.toLowerCase() === 'large'
                  );
                  const largeDelta = largeVariant ? largeVariant.price_delta : 0;
                  return (
                  <tr key={menu.id} className="hover:bg-[#FAF7F2]/60">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="h-12 w-16 shrink-0 overflow-hidden rounded-lg border border-[#E6DDD0] bg-[#F2ECE1]">
                          <MenuVisual
                            imageUrl={menu.image_url}
                            name={menu.name}
                            categoryName={menu.category_name}
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-[#221813]">
                            {menu.name}
                            {menu.is_best_seller && (
                              <span className="ml-2 text-xs font-semibold text-[#9F6226]">
                                · Best Seller
                              </span>
                            )}
                          </p>
                          <p className="max-w-xs truncate text-xs text-[#66564B]">
                            {menu.description}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-[#5A4A40] whitespace-nowrap">
                      {menu.category_name}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono tabular-nums whitespace-nowrap">
                      <div className="font-semibold text-[#221813]">
                        {formatRupiah(menu.base_price)}
                      </div>
                      {largeVariant && (
                        <div className="mt-0.5 text-[11px] text-[#66564B]">
                          {largeDelta > 0
                            ? `Large: ${formatRupiah(menu.base_price + largeDelta)} (+${formatRupiah(largeDelta)})`
                            : `Large: ${formatRupiah(menu.base_price)}`}
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={menu.is_available}
                        aria-label={`Ubah ketersediaan ${menu.name}`}
                        onClick={() => void handleToggleStock(menu)}
                        className={`inline-flex min-h-[34px] items-center gap-2 rounded-lg border px-3 py-1 text-xs font-semibold transition-colors ${
                          menu.is_available
                            ? 'border-[#15803D]/30 bg-[#DCFCE7] text-[#14532D]'
                            : 'border-[#DC2626]/30 bg-[#FEE2E2] text-[#991B1B]'
                        }`}
                      >
                        <span>{menu.is_available ? 'Tersedia' : 'Habis'}</span>
                      </button>
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(menu)}
                          aria-label={`Edit ${menu.name}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E6DDD0] bg-white text-[#221813] hover:bg-[#F2ECE1]"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(menu)}
                          aria-label={`Hapus ${menu.name}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E6DDD0] bg-white text-[#991B1B] hover:bg-[#FEF2F2]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create/Edit Menu Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="menu-form-title"
        >
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E6DDD0] pb-4">
              <h2
                id="menu-form-title"
                className="font-display text-xl font-bold text-[#221813]"
              >
                {editingMenu ? 'Edit Menu' : 'Tambah Menu Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup form menu"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#5A4A40] hover:bg-[#F2ECE1]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <div
                role="alert"
                className="mt-4 rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] p-3 text-sm text-[#991B1B]"
              >
                {formError}
              </div>
            )}

            <form onSubmit={handleSaveMenu} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="menu-name"
                    className="block text-xs font-semibold text-[#221813]"
                  >
                    Nama Menu *
                  </label>
                  <input
                    id="menu-name"
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, name: e.target.value }))
                    }
                    className="mt-1.5 h-10 w-full rounded-lg border border-[#E6DDD0] px-3 text-sm text-[#221813] focus:border-[#B87333] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="menu-category"
                    className="block text-xs font-semibold text-[#221813]"
                  >
                    Kategori *
                  </label>
                  <select
                    id="menu-category"
                    value={form.category_id}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        category_id: e.target.value,
                      }))
                    }
                    className="mt-1.5 h-10 w-full rounded-lg border border-[#E6DDD0] bg-white px-3 text-sm text-[#221813] focus:border-[#B87333] focus:outline-none"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="menu-desc"
                  className="block text-xs font-semibold text-[#221813]"
                >
                  Deskripsi *
                </label>
                <textarea
                  id="menu-desc"
                  required
                  rows={2}
                  value={form.description}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, description: e.target.value }))
                  }
                  className="mt-1.5 w-full rounded-lg border border-[#E6DDD0] p-3 text-sm text-[#221813] focus:border-[#B87333] focus:outline-none"
                />
              </div>

              <div className="space-y-2.5">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="menu-price"
                      className="block text-xs font-semibold text-[#221813]"
                    >
                      Harga Regular / Dasar (Rp) *
                    </label>
                    <input
                      id="menu-price"
                      type="number"
                      min={0}
                      step={500}
                      required
                      value={form.base_price}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, base_price: e.target.value }))
                      }
                      className="mt-1.5 h-10 w-full rounded-lg border border-[#E6DDD0] px-3 font-mono text-sm text-[#221813] focus:border-[#B87333] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="menu-large-delta"
                      className="block text-xs font-semibold text-[#221813]"
                    >
                      Tambahan Harga Upsize Large (Rp)
                    </label>
                    <input
                      id="menu-large-delta"
                      type="number"
                      min={0}
                      step={500}
                      disabled={!form.hasDrinkVariants}
                      value={form.largePriceDelta}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          largePriceDelta: e.target.value,
                        }))
                      }
                      className="mt-1.5 h-10 w-full rounded-lg border border-[#E6DDD0] px-3 font-mono text-sm text-[#221813] disabled:bg-[#F7F4EF] focus:border-[#B87333] focus:outline-none"
                    />
                  </div>
                </div>

                {form.hasDrinkVariants && (() => {
                  const basePreview = Math.max(0, Math.round(Number(form.base_price) || 0));
                  const deltaPreview = Math.max(0, Math.round(Number(form.largePriceDelta) || 0));
                  const largeTotalPreview = basePreview + deltaPreview;
                  const looksLikeTotalPrice = basePreview > 0 && deltaPreview >= basePreview;
                  return (
                    <div className="space-y-2">
                      <p className="text-xs text-[#66564B]">
                        Pratinjau Pembeli: Regular{' '}
                        <span className="font-mono font-semibold text-[#221813]">
                          {formatRupiah(basePreview)}
                        </span>{' '}
                        · Large{' '}
                        <span className="font-mono font-semibold text-[#221813]">
                          {formatRupiah(largeTotalPreview)}
                        </span>
                        {deltaPreview > 0 ? ` (+${formatRupiah(deltaPreview)})` : ' (Tanpa biaya tambahan)'}
                      </p>

                      {looksLikeTotalPrice && (
                        <div className="flex flex-col gap-2 rounded-lg border border-[#F59E0B]/40 bg-[#FFFBEB] p-3 text-xs text-[#92400E] sm:flex-row sm:items-center sm:justify-between">
                          <span>
                            Kolom kanan adalah <strong>tambahan selisih upsize</strong>, bukan harga jual Large. Saat ini harga Large akan tampil{' '}
                            <strong className="font-mono">{formatRupiah(largeTotalPreview)}</strong>.
                          </span>
                          {deltaPreview > basePreview && (
                            <button
                              type="button"
                              onClick={() =>
                                setForm((prev) => ({
                                  ...prev,
                                  largePriceDelta: String(deltaPreview - basePreview),
                                }))
                              }
                              className="shrink-0 rounded-md border border-[#D97706] bg-white px-2.5 py-1.5 font-semibold text-[#92400E] hover:bg-[#FEF3C7]"
                            >
                              Konversi ke Selisih (+{formatRupiah(deltaPreview - basePreview)})
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>

              {/* Image URL or Upload <= 2MB */}
              <div>
                <label
                  htmlFor="menu-image-url"
                  className="block text-xs font-semibold text-[#221813]"
                >
                  Gambar Menu (URL atau Upload Maks. 2MB)
                </label>
                <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
                  <input
                    id="menu-image-url"
                    type="text"
                    value={form.image_url}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, image_url: e.target.value }))
                    }
                    placeholder="https://... (URL gambar atau unggah ke Storage)"
                    className="h-10 flex-1 rounded-lg border border-[#E6DDD0] px-3 text-sm text-[#221813] focus:border-[#B87333] focus:outline-none"
                  />
                  <label className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#E6DDD0] bg-[#FAF7F2] px-3.5 text-xs font-semibold text-[#221813] hover:bg-[#F2ECE1] whitespace-nowrap">
                    <Upload className="h-4 w-4" aria-hidden="true" />
                    <span>{uploading ? 'Mengunggah...' : 'Upload File'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleFileUpload}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>

              {/* Flags */}
              <div className="flex flex-wrap gap-5 pt-1">
                <label className="inline-flex items-center gap-2 text-sm text-[#221813]">
                  <input
                    type="checkbox"
                    checked={form.is_available}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        is_available: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-[#B87333]"
                  />
                  <span>Tersedia (Stok Ada)</span>
                </label>

                <label className="inline-flex items-center gap-2 text-sm text-[#221813]">
                  <input
                    type="checkbox"
                    checked={form.is_best_seller}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        is_best_seller: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-[#B87333]"
                  />
                  <span>Tandai Best Seller</span>
                </label>

                <label className="inline-flex items-center gap-2 text-sm text-[#221813]">
                  <input
                    type="checkbox"
                    checked={form.hasDrinkVariants}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        hasDrinkVariants: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-[#B87333]"
                  />
                  <span>Aktifkan Varian (Suhu, Ukuran, Gula)</span>
                </label>
              </div>

              <div className="flex justify-end gap-3 border-t border-[#E6DDD0] pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-[40px] rounded-lg border border-[#E6DDD0] px-4 py-2 text-sm font-medium text-[#5A4A40] hover:bg-[#FAF7F2]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving || uploading}
                  className="min-h-[40px] rounded-lg bg-[#B87333] px-5 py-2 text-sm font-semibold text-white hover:bg-[#9F6226] disabled:opacity-50"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Menu'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-menu-title"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <h2
              id="delete-menu-title"
              className="font-display text-lg font-bold text-[#221813]"
            >
              Hapus Menu?
            </h2>
            <p className="mt-2 text-sm text-[#66564B]">
              Menu <strong>{deleteTarget.name}</strong> akan dihapus dari katalog pelanggan. Data pesanan lama tetap tersimpan aman.
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="min-h-[40px] rounded-lg border border-[#E6DDD0] px-4 py-2 text-sm font-medium text-[#5A4A40]"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="min-h-[40px] rounded-lg bg-[#B91C1C] px-4 py-2 text-sm font-semibold text-white hover:bg-[#991B1B]"
              >
                {deleting ? 'Menghapus...' : 'Ya, Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
