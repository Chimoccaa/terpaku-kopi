import { useState } from 'react';
import { Check, Upload } from 'lucide-react';
import { updateAdminProfile, uploadAdminImage } from '../../lib/api.ts';
import type { ShopProfile } from '../../lib/types.ts';

interface AdminProfileProps {
  profile: ShopProfile;
  onProfileSaved: (updated: ShopProfile) => void;
}

const ALL_PAYMENT_OPTIONS = ['QRIS', 'Transfer Bank', 'Bayar di Kasir'];

export function AdminProfile({
  profile,
  onProfileSaved,
}: AdminProfileProps) {
  const [form, setForm] = useState<Omit<ShopProfile, 'id'>>({
    name: profile.name,
    tagline: profile.tagline,
    description: profile.description,
    address: profile.address,
    maps_url: profile.maps_url,
    open_hours: profile.open_hours,
    whatsapp_number: profile.whatsapp_number,
    instagram_handle: profile.instagram_handle,
    hero_banner_url: profile.hero_banner_url,
    payment_methods: profile.payment_methods,
  });

  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [savedSuccess, setSavedSuccess] = useState(false);

  const togglePaymentMethod = (method: string) => {
    setForm((prev) => {
      const exists = prev.payment_methods.includes(method);
      const next = exists
        ? prev.payment_methods.filter((m) => m !== method)
        : [...prev.payment_methods, method];
      return { ...prev, payment_methods: next };
    });
  };

  const handleBannerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Format gambar harus JPG, PNG, atau WEBP.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError('Ukuran gambar maksimal 2 MB.');
      return;
    }

    setUploading(true);
    try {
      const res = await uploadAdminImage(file, 'shop-banners');
      setForm((prev) => ({ ...prev, hero_banner_url: res.url }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengunggah banner.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSavedSuccess(false);

    if (form.payment_methods.length === 0) {
      setError('Pilih minimal 1 metode pembayaran aktif.');
      return;
    }

    setSaving(true);
    try {
      const updated = await updateAdminProfile(form);
      onProfileSaved(updated);
      setSavedSuccess(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal menyimpan profil kedai.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#221813]">
          Pengaturan Profil Kedai
        </h1>
        <p className="mt-1 text-sm text-[#66564B]">
          Perbarui identitas kedai, jam operasional, lokasi Google Maps, dan metode pembayaran aktif.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-4 text-sm text-[#991B1B]"
        >
          {error}
        </div>
      )}

      {savedSuccess && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-[#86EFAC] bg-[#F0FDF4] p-4 text-sm font-medium text-[#166534]"
        >
          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Profil kedai berhasil diperbarui dan langsung aktif di halaman pembeli.</span>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-2xl border border-[#E6DDD0] bg-white p-6"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="shop-name"
              className="block text-xs font-semibold text-[#221813]"
            >
              Nama Kedai *
            </label>
            <input
              id="shop-name"
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              className="mt-1.5 h-10 w-full rounded-lg border border-[#E6DDD0] px-3 text-sm text-[#221813] focus:border-[#B87333] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="shop-hours"
              className="block text-xs font-semibold text-[#221813]"
            >
              Jam Operasional *
            </label>
            <input
              id="shop-hours"
              type="text"
              required
              value={form.open_hours}
              onChange={(e) =>
                setForm((p) => ({ ...p, open_hours: e.target.value }))
              }
              placeholder="Setiap Hari, 08:00 - 22:00"
              className="mt-1.5 h-10 w-full rounded-lg border border-[#E6DDD0] px-3 text-sm text-[#221813] focus:border-[#B87333] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="shop-tagline"
            className="block text-xs font-semibold text-[#221813]"
          >
            Tagline Hero *
          </label>
          <input
            id="shop-tagline"
            type="text"
            required
            value={form.tagline}
            onChange={(e) => setForm((p) => ({ ...p, tagline: e.target.value }))}
            className="mt-1.5 h-10 w-full rounded-lg border border-[#E6DDD0] px-3 text-sm text-[#221813] focus:border-[#B87333] focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="shop-description"
            className="block text-xs font-semibold text-[#221813]"
          >
            Deskripsi Tentang Kami
          </label>
          <textarea
            id="shop-description"
            rows={3}
            value={form.description}
            onChange={(e) =>
              setForm((p) => ({ ...p, description: e.target.value }))
            }
            className="mt-1.5 w-full rounded-lg border border-[#E6DDD0] p-3 text-sm text-[#221813] focus:border-[#B87333] focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="shop-address"
            className="block text-xs font-semibold text-[#221813]"
          >
            Alamat Lengkap *
          </label>
          <input
            id="shop-address"
            type="text"
            required
            value={form.address}
            onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
            className="mt-1.5 h-10 w-full rounded-lg border border-[#E6DDD0] px-3 text-sm text-[#221813] focus:border-[#B87333] focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="shop-maps"
            className="block text-xs font-semibold text-[#221813]"
          >
            Link Google Maps
          </label>
          <input
            id="shop-maps"
            type="url"
            value={form.maps_url}
            onChange={(e) => setForm((p) => ({ ...p, maps_url: e.target.value }))}
            placeholder="https://maps.google.com/?q=..."
            className="mt-1.5 h-10 w-full rounded-lg border border-[#E6DDD0] px-3 text-sm text-[#221813] focus:border-[#B87333] focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="shop-wa"
              className="block text-xs font-semibold text-[#221813]"
            >
              Nomor WhatsApp *
            </label>
            <input
              id="shop-wa"
              type="text"
              required
              value={form.whatsapp_number}
              onChange={(e) =>
                setForm((p) => ({ ...p, whatsapp_number: e.target.value }))
              }
              className="mt-1.5 h-10 w-full rounded-lg border border-[#E6DDD0] px-3 font-mono text-sm text-[#221813] focus:border-[#B87333] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="shop-ig"
              className="block text-xs font-semibold text-[#221813]"
            >
              Handle Instagram
            </label>
            <input
              id="shop-ig"
              type="text"
              value={form.instagram_handle}
              onChange={(e) =>
                setForm((p) => ({ ...p, instagram_handle: e.target.value }))
              }
              placeholder="@terpakukopi"
              className="mt-1.5 h-10 w-full rounded-lg border border-[#E6DDD0] px-3 text-sm text-[#221813] focus:border-[#B87333] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="shop-banner"
            className="block text-xs font-semibold text-[#221813]"
          >
            URL Gambar Banner Utama
          </label>
          <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
            <input
              id="shop-banner"
              type="text"
              value={form.hero_banner_url}
              onChange={(e) =>
                setForm((p) => ({ ...p, hero_banner_url: e.target.value }))
              }
              className="h-10 flex-1 rounded-lg border border-[#E6DDD0] px-3 text-sm text-[#221813] focus:border-[#B87333] focus:outline-none"
            />
            <label className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#E6DDD0] bg-[#FAF7F2] px-3.5 text-xs font-semibold text-[#221813] hover:bg-[#F2ECE1] whitespace-nowrap">
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>{uploading ? 'Mengunggah...' : 'Upload Banner'}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleBannerUpload}
                className="sr-only"
              />
            </label>
          </div>
        </div>

        <div>
          <span className="block text-xs font-semibold text-[#221813]">
            Metode Pembayaran Aktif *
          </span>
          <div className="mt-2 flex flex-wrap gap-3">
            {ALL_PAYMENT_OPTIONS.map((method) => {
              const checked = form.payment_methods.includes(method);
              return (
                <label
                  key={method}
                  className={`inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg border px-3.5 py-2 text-sm ${
                    checked
                      ? 'border-[#B87333] bg-[#B87333]/10 font-semibold text-[#8F531D]'
                      : 'border-[#E6DDD0] bg-[#FAF7F2] text-[#5A4A40]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => togglePaymentMethod(method)}
                    className="h-4 w-4 accent-[#B87333]"
                  />
                  <span>{method}</span>
                </label>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end border-t border-[#E6DDD0] pt-4">
          <button
            type="submit"
            disabled={saving || uploading}
            className="min-h-[44px] rounded-lg bg-[#B87333] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#9F6226] disabled:opacity-50"
          >
            {saving ? 'Menyimpan...' : 'Simpan Profil Kedai'}
          </button>
        </div>
      </form>
    </div>
  );
}
