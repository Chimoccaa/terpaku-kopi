import { useEffect, useState } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import {
  buildCartKey,
  computeUnitPrice,
  formatRupiah,
  getSizeOptionPricing,
  normalizeSelectedVariants,
  sanitizeNotes,
} from '../../lib/pricing.ts';
import type { CartItem, MenuItem, SelectedVariants } from '../../lib/types.ts';
import { MenuVisual } from './MenuVisual.tsx';

interface ItemCustomizeModalProps {
  menu: MenuItem | null;
  onClose: () => void;
  onAddToCart: (item: CartItem) => void;
}

export function ItemCustomizeModal({
  menu,
  onClose,
  onAddToCart,
}: ItemCustomizeModalProps) {
  const [selected, setSelected] = useState<SelectedVariants>({});
  const [notes, setNotes] = useState('');
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (menu) {
      setSelected(normalizeSelectedVariants(menu.variants, {}));
      setNotes('');
      setQuantity(1);
    }
  }, [menu]);

  useEffect(() => {
    if (!menu) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menu, onClose]);

  if (!menu) return null;

  const unitPrice = computeUnitPrice(menu.base_price, menu.variants, selected);
  const subtotal = unitPrice * quantity;
  const hasVariants =
    menu.variants.temperatures.length > 0 ||
    menu.variants.sizes.length > 0 ||
    menu.variants.sugar_levels.length > 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNotes = sanitizeNotes(notes);
    const normalized = normalizeSelectedVariants(menu.variants, selected);
    const finalUnit = computeUnitPrice(menu.base_price, menu.variants, normalized);

    onAddToCart({
      cartKey: buildCartKey(menu.id, normalized, cleanNotes),
      menuId: menu.id,
      name: menu.name,
      categoryName: menu.category_name || '',
      basePrice: menu.base_price,
      imageUrl: menu.image_url,
      selectedVariants: normalized,
      unitPrice: finalUnit,
      quantity,
      notes: cleanNotes,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="customize-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-[#FAF7F2] shadow-xl sm:rounded-2xl">
        <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#F2ECE1]">
          <MenuVisual
            imageUrl={menu.image_url}
            name={menu.name}
            categoryName={menu.category_name}
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal kustomisasi"
            className="absolute right-3 top-3 inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-[#221813] shadow-sm transition-colors hover:bg-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-[#66564B]">
                {menu.category_name}
                {menu.is_best_seller ? ' · Best Seller' : ''}
              </p>
              <h2
                id="customize-modal-title"
                className="mt-1 font-display text-2xl font-bold text-[#221813]"
              >
                {menu.name}
              </h2>
            </div>
            <span className="font-mono text-base font-semibold text-[#221813] tabular-nums shrink-0">
              {formatRupiah(unitPrice)}
            </span>
          </div>

          <p className="mt-2 text-sm leading-relaxed text-[#66564B]">
            {menu.description}
          </p>

          {hasVariants && (
            <div className="mt-5 space-y-5 border-t border-[#E6DDD0] pt-5">
              {/* Suhu */}
              {menu.variants.temperatures.length > 0 && (
                <div>
                  <span className="block text-sm font-semibold text-[#221813]">
                    Pilih Suhu
                  </span>
                  <div className="mt-2 grid grid-cols-2 gap-2.5">
                    {menu.variants.temperatures.map((temp) => {
                      const active = selected.temperature === temp;
                      return (
                        <button
                          key={temp}
                          type="button"
                          onClick={() =>
                            setSelected((prev) => ({ ...prev, temperature: temp }))
                          }
                          className={`min-h-[42px] rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                            active
                              ? 'border-[#B87333] bg-[#B87333]/10 text-[#8F531D] font-semibold'
                              : 'border-[#E6DDD0] bg-white text-[#5A4A40] hover:bg-[#F2ECE1]'
                          }`}
                        >
                          {temp}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Ukuran */}
              {menu.variants.sizes.length > 0 && (
                <div>
                  <span className="block text-sm font-semibold text-[#221813]">
                    Ukuran Gelas
                  </span>
                  <div className="mt-2 grid grid-cols-2 gap-2.5">
                    {menu.variants.sizes.map((size) => {
                      const active = selected.size === size.label;
                      const { totalPrice, upsizeDelta } = getSizeOptionPricing(
                        menu.base_price,
                        size
                      );
                      return (
                        <button
                          key={size.label}
                          type="button"
                          onClick={() =>
                            setSelected((prev) => ({ ...prev, size: size.label }))
                          }
                          className={`flex min-h-[48px] items-center justify-between gap-2 rounded-lg border px-3.5 py-2 text-sm transition-colors ${
                            active
                              ? 'border-[#B87333] bg-[#B87333]/10 text-[#8F531D] font-semibold'
                              : 'border-[#E6DDD0] bg-white text-[#5A4A40] hover:bg-[#F2ECE1]'
                          }`}
                        >
                          <span>{size.label}</span>
                          <span className="flex flex-col items-end font-mono text-xs leading-tight tabular-nums">
                            <span>{formatRupiah(totalPrice)}</span>
                            {upsizeDelta > 0 && (
                              <span className="text-[11px] font-normal opacity-80">
                                +{formatRupiah(upsizeDelta)}
                              </span>
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Tingkat Gula */}
              {menu.variants.sugar_levels.length > 0 && (
                <div>
                  <span className="block text-sm font-semibold text-[#221813]">
                    Tingkat Gula
                  </span>
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    {menu.variants.sugar_levels.map((sugar) => {
                      const active = selected.sugar_level === sugar;
                      return (
                        <button
                          key={sugar}
                          type="button"
                          onClick={() =>
                            setSelected((prev) => ({ ...prev, sugar_level: sugar }))
                          }
                          className={`min-h-[40px] rounded-lg border px-2.5 py-2 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                            active
                              ? 'border-[#B87333] bg-[#B87333]/10 text-[#8F531D] font-semibold'
                              : 'border-[#E6DDD0] bg-white text-[#5A4A40] hover:bg-[#F2ECE1]'
                          }`}
                        >
                          {sugar}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Notes */}
          <div className="mt-5 border-t border-[#E6DDD0] pt-4">
            <div className="flex items-center justify-between">
              <label
                htmlFor="item-notes"
                className="text-sm font-semibold text-[#221813]"
              >
                Catatan Tambahan (Opsional)
              </label>
              <span className="font-mono text-xs text-[#66564B] tabular-nums">
                {notes.length}/100
              </span>
            </div>
            <input
              id="item-notes"
              type="text"
              maxLength={100}
              value={notes}
              onChange={(e) => setNotes(e.target.value.slice(0, 100))}
              placeholder="Contoh: Es sedikit, jangan terlalu manis"
              className="mt-2 h-11 w-full rounded-lg border border-[#E6DDD0] bg-white px-3.5 text-sm text-[#221813] placeholder:text-[#8E7D71] focus:border-[#B87333] focus:outline-none focus:ring-2 focus:ring-[#B87333]/20"
            />
          </div>

          {/* Quantity & Add CTA */}
          <div className="mt-6 flex items-center justify-between gap-4 border-t border-[#E6DDD0] pt-5">
            <div className="flex items-center gap-2 rounded-lg border border-[#E6DDD0] bg-white p-1">
              <button
                type="button"
                aria-label="Kurangi jumlah"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="inline-flex h-9 w-9 items-center justify-center rounded-md text-[#221813] hover:bg-[#F2ECE1]"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span
                aria-label="Jumlah item"
                className="min-w-[2rem] text-center font-mono text-sm font-semibold tabular-nums"
              >
                {quantity}
              </span>
              <button
                type="button"
                aria-label="Tambah jumlah"
                onClick={() => setQuantity((q) => Math.min(99, q + 1))}
                className="inline-flex h-9 w-9 items-center justify-center rounded-md text-[#221813] hover:bg-[#F2ECE1]"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <button
              type="submit"
              className="flex-1 min-h-[46px] rounded-lg bg-[#B87333] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#9F6226]"
            >
              Tambah ke Keranjang ·{' '}
              <span className="font-mono tabular-nums">{formatRupiah(subtotal)}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
