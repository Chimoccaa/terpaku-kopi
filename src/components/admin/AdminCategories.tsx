import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  createAdminCategory,
  deleteAdminCategory,
  fetchCategories,
  updateAdminCategory,
} from '../../lib/api.ts';
import type { Category } from '../../lib/types.ts';

interface AdminCategoriesProps {
  onCatalogChanged: () => void;
}

export function AdminCategories({ onCatalogChanged }: AdminCategoriesProps) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [name, setName] = useState('');
  const [sortOrder, setSortOrder] = useState('1');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);

  const loadCategories = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await fetchCategories();
      setCategories(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat kategori.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setSortOrder(String(categories.length + 1));
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (cat: Category) => {
    setEditing(cat);
    setName(cat.name);
    setSortOrder(String(cat.sort_order));
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const parsedOrder = Number(sortOrder);
    if (!Number.isInteger(parsedOrder) || parsedOrder < 0) {
      setFormError('Urutan tampil harus angka bulat >= 0.');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await updateAdminCategory(editing.id, {
          name: name.trim(),
          sort_order: parsedOrder,
        });
      } else {
        await createAdminCategory({
          name: name.trim(),
          sort_order: parsedOrder,
        });
      }
      setModalOpen(false);
      await loadCategories();
      onCatalogChanged();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Gagal menyimpan kategori.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleteError('');
    setDeleting(true);
    try {
      await deleteAdminCategory(deleteTarget.id);
      setDeleteTarget(null);
      await loadCategories();
      onCatalogChanged();
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : 'Gagal menghapus kategori.'
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#221813]">
            Manajemen Kategori
          </h1>
          <p className="mt-1 text-sm text-[#66564B]">
            Atur kategori menu dan urutan tampilnya di halaman pembeli.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#B87333] px-4 py-2 text-sm font-semibold text-white hover:bg-[#9F6226] whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Tambah Kategori</span>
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

      <div className="overflow-hidden rounded-xl border border-[#E6DDD0] bg-white">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#66564B]">
            Memuat kategori...
          </div>
        ) : categories.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#66564B]">
            Belum ada kategori menu.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E6DDD0] bg-[#FAF7F2] text-xs font-semibold text-[#5A4A40]">
                <tr>
                  <th className="px-5 py-3">Urutan</th>
                  <th className="px-5 py-3">Nama Kategori</th>
                  <th className="px-5 py-3 text-right">Jumlah Menu Aktif</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE7DB]">
                {categories.map((cat) => (
                  <tr key={cat.id} className="hover:bg-[#FAF7F2]/60">
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#5A4A40] tabular-nums">
                      #{cat.sort_order}
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-[#221813]">
                      {cat.name}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-sm text-[#221813] tabular-nums">
                      {cat.menu_count ?? 0}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(cat)}
                          aria-label={`Edit kategori ${cat.name}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E6DDD0] bg-white text-[#221813] hover:bg-[#F2ECE1]"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteError('');
                            setDeleteTarget(cat);
                          }}
                          aria-label={`Hapus kategori ${cat.name}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E6DDD0] bg-white text-[#991B1B] hover:bg-[#FEF2F2]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create/Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="category-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E6DDD0] pb-4">
              <h2
                id="category-modal-title"
                className="font-display text-xl font-bold text-[#221813]"
              >
                {editing ? 'Edit Kategori' : 'Tambah Kategori Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup modal kategori"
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

            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="category-name"
                  className="block text-xs font-semibold text-[#221813]"
                >
                  Nama Kategori *
                </label>
                <input
                  id="category-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Signature Blend"
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#E6DDD0] px-3 text-sm text-[#221813] focus:border-[#B87333] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="category-order"
                  className="block text-xs font-semibold text-[#221813]"
                >
                  Urutan Tampil *
                </label>
                <input
                  id="category-order"
                  type="number"
                  min={0}
                  required
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#E6DDD0] px-3 font-mono text-sm text-[#221813] focus:border-[#B87333] focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-3 border-t border-[#E6DDD0] pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-[40px] rounded-lg border border-[#E6DDD0] px-4 py-2 text-sm font-medium text-[#5A4A40]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[40px] rounded-lg bg-[#B87333] px-5 py-2 text-sm font-semibold text-white hover:bg-[#9F6226]"
                >
                  {saving ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-cat-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2
              id="delete-cat-title"
              className="font-display text-lg font-bold text-[#221813]"
            >
              Hapus Kategori "{deleteTarget.name}"?
            </h2>
            <p className="mt-2 text-sm text-[#66564B]">
              Kategori hanya dapat dihapus jika tidak memiliki menu aktif di dalamnya.
            </p>

            {deleteError && (
              <div
                role="alert"
                className="mt-3 rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] p-3 text-sm text-[#991B1B]"
              >
                {deleteError}
              </div>
            )}

            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="min-h-[40px] rounded-lg border border-[#E6DDD0] px-4 py-2 text-sm font-medium text-[#5A4A40]"
              >
                Tutup
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleDelete()}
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
