import { useState, type ReactNode } from 'react';
import {
  ClipboardList,
  Coffee,
  ExternalLink,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  Store,
  X,
} from 'lucide-react';

interface AdminLayoutProps {
  shopName: string;
  adminName: string;
  currentPath: string;
  onNavigate: (path: string) => void;
  onLogout: () => void;
  children: ReactNode;
}

const NAV_ITEMS = [
  { path: '/admin', label: 'Ringkasan', icon: LayoutDashboard },
  { path: '/admin/orders', label: 'Pesanan', icon: ClipboardList },
  { path: '/admin/menus', label: 'Manajemen Menu', icon: Coffee },
  { path: '/admin/categories', label: 'Kategori', icon: FolderKanban },
  { path: '/admin/profile', label: 'Profil Kedai', icon: Store },
];

export function AdminLayout({
  shopName,
  adminName,
  currentPath,
  onNavigate,
  onLogout,
  children,
}: AdminLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const activeItem =
    NAV_ITEMS.find((item) => item.path === currentPath) || NAV_ITEMS[0];

  return (
    <div className="flex min-h-screen bg-[#F7F4EF] text-[#221813]">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-[#E6DDD0] bg-white transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-[#E6DDD0] px-5">
          <div>
            <p className="font-display text-lg font-bold text-[#221813] leading-tight">
              {shopName}
            </p>
            <p className="text-xs text-[#66564B]">Portal Pengelola</p>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Tutup menu admin"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#5A4A40] hover:bg-[#F2ECE1] lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav aria-label="Navigasi Admin" className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = currentPath === item.path;
            return (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => {
                  e.preventDefault();
                  setSidebarOpen(false);
                  onNavigate(item.path);
                }}
                className={`flex min-h-[42px] items-center gap-3 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[#221813] text-white'
                    : 'text-[#5A4A40] hover:bg-[#F2ECE1] hover:text-[#221813]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </a>
            );
          })}
        </nav>

        <div className="border-t border-[#E6DDD0] p-3">
          <div className="mb-2 px-3 py-1">
            <p className="text-xs text-[#66564B]">Masuk sebagai</p>
            <p className="truncate text-sm font-semibold text-[#221813]">
              {adminName}
            </p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="flex min-h-[40px] w-full items-center gap-3 rounded-lg px-3.5 py-2 text-sm font-medium text-[#991B1B] hover:bg-[#FEF2F2]"
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[#E6DDD0] bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Buka menu navigasi admin"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E6DDD0] text-[#221813] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm">
              <span className="hidden text-[#66564B] sm:inline">Portal Admin</span>
              <span className="hidden text-[#CBBFB2] sm:inline">/</span>
              <span className="font-semibold text-[#221813]">
                {activeItem.label}
              </span>
            </div>
          </div>

          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#E6DDD0] bg-[#FAF7F2] px-3.5 py-1.5 text-xs font-semibold text-[#221813] hover:bg-[#F2ECE1] whitespace-nowrap shrink-0"
          >
            <span>Lihat Toko</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
