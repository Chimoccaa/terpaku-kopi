import { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';

interface NavbarProps {
  shopName: string;
  cartCount: number;
  currentPath: string;
  onNavigate: (path: string) => void;
  onOpenCart: () => void;
}

export function Navbar({
  shopName,
  cartCount,
  currentPath,
  onNavigate,
  onOpenCart,
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLinkClick = (path: string, hashId?: string) => {
    setMobileMenuOpen(false);
    if (hashId) {
      if (currentPath !== '/') {
        onNavigate('/');
        setTimeout(() => {
          document.getElementById(hashId)?.scrollIntoView({ behavior: 'smooth' });
        }, 80);
      } else {
        document.getElementById(hashId)?.scrollIntoView({ behavior: 'smooth' });
      }
      return;
    }
    onNavigate(path);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#E6DDD0] bg-[#FAF7F2]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="font-display text-xl font-bold tracking-tight text-[#221813] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B87333]"
        >
          {shopName}
        </a>

        {/* Zone 2: 4 Clean Single-Line Nav Links */}
        <nav
          aria-label="Navigasi Utama"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#5A4A40]"
        >
          <a
            href="/#menu"
            onClick={(e) => {
              e.preventDefault();
              handleLinkClick('/', 'menu');
            }}
            className="whitespace-nowrap shrink-0 transition-colors hover:text-[#221813] hover:underline underline-offset-4"
          >
            Menu
          </a>
          <a
            href="/#tentang"
            onClick={(e) => {
              e.preventDefault();
              handleLinkClick('/', 'tentang');
            }}
            className="whitespace-nowrap shrink-0 transition-colors hover:text-[#221813] hover:underline underline-offset-4"
          >
            Tentang Kami
          </a>
          <a
            href="/track"
            onClick={(e) => {
              e.preventDefault();
              handleLinkClick('/track');
            }}
            className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#221813] hover:underline underline-offset-4 ${
              currentPath.startsWith('/track')
                ? 'text-[#9F6226] font-semibold'
                : ''
            }`}
          >
            Lacak Pesanan
          </a>
          <a
            href="/admin"
            onClick={(e) => {
              e.preventDefault();
              handleLinkClick('/admin');
            }}
            className="whitespace-nowrap shrink-0 transition-colors hover:text-[#221813] hover:underline underline-offset-4"
          >
            Portal Admin
          </a>
        </nav>

        {/* Zone 3: 1 Primary Action + Mobile Menu Trigger */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`Buka Keranjang (${cartCount} item)`}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#B87333] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#9F6226] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#221813]"
          >
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            <span>Keranjang</span>
            <span className="font-mono text-xs tabular-nums rounded bg-black/20 px-1.5 py-0.5">
              {cartCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            aria-expanded={mobileMenuOpen}
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[#E6DDD0] bg-white text-[#221813] md:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Nav Drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="Navigasi Mobile"
          className="border-t border-[#E6DDD0] bg-[#FAF7F2] px-4 py-3 md:hidden"
        >
          <div className="flex flex-col gap-1">
            <a
              href="/#menu"
              onClick={(e) => {
                e.preventDefault();
                handleLinkClick('/', 'menu');
              }}
              className="rounded-lg px-3 py-2.5 text-sm font-medium text-[#221813] hover:bg-[#F2ECE1]"
            >
              Menu
            </a>
            <a
              href="/#tentang"
              onClick={(e) => {
                e.preventDefault();
                handleLinkClick('/', 'tentang');
              }}
              className="rounded-lg px-3 py-2.5 text-sm font-medium text-[#221813] hover:bg-[#F2ECE1]"
            >
              Tentang Kami
            </a>
            <a
              href="/track"
              onClick={(e) => {
                e.preventDefault();
                handleLinkClick('/track');
              }}
              className="rounded-lg px-3 py-2.5 text-sm font-medium text-[#221813] hover:bg-[#F2ECE1]"
            >
              Lacak Pesanan
            </a>
            <a
              href="/admin"
              onClick={(e) => {
                e.preventDefault();
                handleLinkClick('/admin');
              }}
              className="rounded-lg px-3 py-2.5 text-sm font-medium text-[#221813] hover:bg-[#F2ECE1]"
            >
              Portal Admin
            </a>
          </div>
        </nav>
      )}
    </header>
  );
}
