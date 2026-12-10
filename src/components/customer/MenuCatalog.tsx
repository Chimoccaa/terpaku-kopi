import { Plus, Search } from 'lucide-react';
import { formatRupiah } from '../../lib/pricing.ts';
import type { Category, MenuItem } from '../../lib/types.ts';
import { MenuVisual } from './MenuVisual.tsx';

interface MenuCatalogProps {
  categories: Category[];
  menus: MenuItem[];
  selectedCategory: string;
  searchQuery: string;
  loading: boolean;
  onSelectCategory: (categoryId: string) => void;
  onSearchChange: (q: string) => void;
  onSelectMenu: (menu: MenuItem) => void;
}

export function MenuCatalog({
  categories,
  menus,
  selectedCategory,
  searchQuery,
  loading,
  onSelectCategory,
  onSearchChange,
  onSelectMenu,
}: MenuCatalogProps) {
  return (
    <section id="menu" className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#221813] sm:text-3xl">
            Daftar Menu Pilihan
          </h2>
          <p className="mt-1 text-sm text-[#66564B]">
            Klik menu untuk memilih suhu, ukuran gelas, tingkat gula, dan catatan khusus.
          </p>
        </div>

        {/* Real-time Search */}
        <div className="relative w-full md:w-80">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#66564B]"
            aria-hidden="true"
          />
          <label htmlFor="menu-search" className="sr-only">
            Cari menu kopi atau pastry
          </label>
          <input
            id="menu-search"
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Cari kopi, matcha, atau pastry..."
            className="h-11 w-full rounded-lg border border-[#E6DDD0] bg-white pl-10 pr-4 text-sm text-[#221813] placeholder:text-[#8E7D71] focus:border-[#B87333] focus:outline-none focus:ring-2 focus:ring-[#B87333]/20"
          />
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div
        role="tablist"
        aria-label="Filter kategori menu"
        className="mt-6 flex items-center gap-2 overflow-x-auto pb-2"
      >
        <button
          type="button"
          role="tab"
          aria-selected={selectedCategory === 'all'}
          onClick={() => onSelectCategory('all')}
          className={`min-h-[40px] rounded-lg px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
            selectedCategory === 'all'
              ? 'bg-[#221813] text-white'
              : 'border border-[#E6DDD0] bg-white text-[#5A4A40] hover:bg-[#F2ECE1]'
          }`}
        >
          Semua Menu
        </button>
        {categories.map((cat) => {
          const isActive = selectedCategory === String(cat.id);
          return (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onSelectCategory(String(cat.id))}
              className={`min-h-[40px] rounded-lg px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-[#221813] text-white'
                  : 'border border-[#E6DDD0] bg-white text-[#5A4A40] hover:bg-[#F2ECE1]'
              }`}
            >
              {cat.name}
            </button>
          );
        })}
      </div>

      {/* Menu Grid */}
      {loading ? (
        <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="overflow-hidden rounded-xl border border-[#E6DDD0] bg-white"
            >
              <div className="aspect-[4/3] w-full animate-pulse bg-[#EFE7DB]" />
              <div className="space-y-3 p-5">
                <div className="h-3 w-28 animate-pulse rounded bg-[#EFE7DB]" />
                <div className="h-5 w-44 animate-pulse rounded bg-[#EFE7DB]" />
                <div className="h-4 w-full animate-pulse rounded bg-[#EFE7DB]" />
              </div>
            </div>
          ))}
        </div>
      ) : menus.length === 0 ? (
        <div className="mt-8 rounded-xl border border-[#E6DDD0] bg-white p-10 text-center">
          {selectedCategory === 'all' && !searchQuery.trim() ? (
            <>
              <p className="font-display text-lg font-semibold text-[#221813]">
                Katalog Menu Belum Terisi
              </p>
              <p className="mt-1 text-sm text-[#66564B]">
                Belum ada menu yang tersimpan di Cloud Firestore. Pengelola toko dapat masuk ke Portal Admin untuk mengisi katalog awal atau menambahkan menu baru.
              </p>
            </>
          ) : (
            <>
              <p className="font-display text-lg font-semibold text-[#221813]">
                Menu tidak ditemukan
              </p>
              <p className="mt-1 text-sm text-[#66564B]">
                Coba ubah kata kunci pencarian atau pilih kategori lain.
              </p>
              <button
                type="button"
                onClick={() => {
                  onSelectCategory('all');
                  onSearchChange('');
                }}
                className="mt-4 inline-flex min-h-[40px] items-center rounded-lg border border-[#E6DDD0] bg-[#FAF7F2] px-4 py-2 text-sm font-medium text-[#221813] hover:bg-[#F2ECE1]"
              >
                Tampilkan Semua Menu
              </button>
            </>
          )}
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {menus.map((menu) => {
            const soldOut = !menu.is_available;
            return (
              <article
                key={menu.id}
                className="group flex flex-col overflow-hidden rounded-xl border border-[#E6DDD0] bg-white transition-transform duration-200 hover:-translate-y-0.5"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F2ECE1]">
                  <MenuVisual
                    imageUrl={menu.image_url}
                    name={menu.name}
                    categoryName={menu.category_name}
                    className={soldOut ? 'grayscale opacity-55' : 'transition-transform duration-300 group-hover:scale-[1.03]'}
                  />

                  {soldOut && (
                    <div className="absolute inset-0 bg-[#221813]/30 p-3">
                      <span className="inline-flex rounded-md bg-[#FAF7F2] px-3 py-1 text-xs font-bold tracking-wide text-[#991B1B] shadow-sm">
                        Habis
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex flex-1 flex-col p-5">
                  {/* Unboxed zero-pill metadata */}
                  <div className="flex items-center gap-2 text-xs font-medium text-[#66564B]">
                    <span>{menu.category_name}</span>
                    {menu.is_best_seller && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-[#9F6226]">
                          Best Seller
                        </span>
                      </>
                    )}
                  </div>

                  <h3 className="mt-1.5 text-lg font-semibold leading-snug text-[#221813]">
                    {menu.name}
                  </h3>

                  <p className="mt-1.5 flex-1 text-sm leading-relaxed text-[#66564B] line-clamp-2">
                    {menu.description}
                  </p>

                  <div className="mt-4 flex items-center justify-between gap-3 border-t border-[#EFE7DB] pt-4">
                    <span className="font-mono text-base font-semibold text-[#221813] tabular-nums">
                      {formatRupiah(menu.base_price)}
                    </span>

                    <button
                      type="button"
                      disabled={soldOut}
                      onClick={() => onSelectMenu(menu)}
                      aria-label={
                        soldOut ? `${menu.name} habis` : `Pesan ${menu.name}`
                      }
                      className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        soldOut
                          ? 'cursor-not-allowed bg-[#EFE7DB] text-[#8E7D71]'
                          : 'bg-[#B87333] text-white hover:bg-[#9F6226]'
                      }`}
                    >
                      {!soldOut && <Plus className="h-4 w-4" aria-hidden="true" />}
                      <span>{soldOut ? 'Habis' : 'Tambah'}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
