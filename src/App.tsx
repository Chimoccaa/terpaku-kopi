/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { AdminCategories } from './components/admin/AdminCategories.tsx';
import { AdminDashboard } from './components/admin/AdminDashboard.tsx';
import { AdminLayout } from './components/admin/AdminLayout.tsx';
import { AdminLogin } from './components/admin/AdminLogin.tsx';
import { AdminMenus } from './components/admin/AdminMenus.tsx';
import { AdminOrders } from './components/admin/AdminOrders.tsx';
import { AdminProfile } from './components/admin/AdminProfile.tsx';
import { AboutFooter } from './components/customer/AboutFooter.tsx';
import { CartDrawer } from './components/customer/CartDrawer.tsx';
import { HeroSection } from './components/customer/HeroSection.tsx';
import { ItemCustomizeModal } from './components/customer/ItemCustomizeModal.tsx';
import { MenuCatalog } from './components/customer/MenuCatalog.tsx';
import { Navbar } from './components/customer/Navbar.tsx';
import { OrderTrackerView } from './components/customer/OrderTrackerView.tsx';
import { auth } from './firebase.ts';
import {
  DEFAULT_SHOP_PROFILE,
  adminLogout,
  fetchCategories,
  fetchMenus,
  fetchShopProfile,
  verifyCurrentAdminAccess,
  type AdminLoginResponse,
} from './lib/api.ts';
import type {
  CartItem,
  Category,
  MenuItem,
  Order,
  ShopProfile,
} from './lib/types.ts';

export default function App() {
  const [currentPath, setCurrentPath] = useState<string>(() => {
    return window.location.pathname || '/';
  });

  // Public storefront data
  const [profile, setProfile] = useState<ShopProfile>(DEFAULT_SHOP_PROFILE);
  const [categories, setCategories] = useState<Category[]>([]);
  const [menus, setMenus] = useState<MenuItem[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [loadingMenus, setLoadingMenus] = useState<boolean>(true);

  // Customer Cart & Modal state
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState<boolean>(false);
  const [customizingMenu, setCustomizingMenu] = useState<MenuItem | null>(null);
  const [latestOrder, setLatestOrder] = useState<Order | null>(null);

  // Firebase Auth Admin Session
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [adminSession, setAdminSession] = useState<AdminLoginResponse | null>(
    null
  );

  const navigate = useCallback((path: string) => {
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    if (window.location.pathname !== cleanPath) {
      window.history.pushState({}, '', cleanPath);
    }
    setCurrentPath(cleanPath);
    window.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setCurrentPath(window.location.pathname || '/');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        if (!cancelled) {
          setAdminSession(null);
          setAuthReady(true);
        }
        return;
      }
      const verified = await verifyCurrentAdminAccess();
      if (!cancelled) {
        setAdminSession(verified);
        setAuthReady(true);
      }
    });
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  const loadStorefrontBase = useCallback(async () => {
    try {
      const [prof, cats] = await Promise.all([
        fetchShopProfile(),
        fetchCategories(),
      ]);
      setProfile(prof);
      setCategories(cats);
    } catch (err) {
      console.error('Gagal memuat profil/kategori:', err);
    }
  }, []);

  const loadStorefrontMenus = useCallback(async () => {
    setLoadingMenus(true);
    try {
      const list = await fetchMenus({
        category: selectedCategory,
        search: searchQuery,
      });
      setMenus(list);
    } catch (err) {
      console.error('Gagal memuat menu:', err);
    } finally {
      setLoadingMenus(false);
    }
  }, [selectedCategory, searchQuery]);

  useEffect(() => {
    void loadStorefrontBase();
  }, [loadStorefrontBase]);

  useEffect(() => {
    void loadStorefrontMenus();
  }, [loadStorefrontMenus]);

  // Redirect unauthenticated /admin* routes to /admin/login once auth state settles
  useEffect(() => {
    if (
      authReady &&
      currentPath.startsWith('/admin') &&
      currentPath !== '/admin/login' &&
      !adminSession
    ) {
      navigate('/admin/login');
    }
  }, [authReady, currentPath, adminSession, navigate]);

  const handleAddToCart = (newItem: CartItem) => {
    setCart((prev) => {
      const existingIdx = prev.findIndex((i) => i.cartKey === newItem.cartKey);
      if (existingIdx >= 0) {
        return prev.map((item, idx) =>
          idx === existingIdx
            ? {
                ...item,
                quantity: Math.min(99, item.quantity + newItem.quantity),
                unavailableError: false,
              }
            : item
        );
      }
      return [...prev, newItem];
    });
  };

  const handleUpdateCartQty = (cartKey: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.cartKey === cartKey
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveCartItem = (cartKey: string) => {
    setCart((prev) => prev.filter((item) => item.cartKey !== cartKey));
  };

  const handleMarkCartUnavailable = (unavailableMenuIds: string[]) => {
    const idSet = new Set(unavailableMenuIds);
    setCart((prev) =>
      prev.map((item) =>
        idSet.has(item.menuId) ? { ...item, unavailableError: true } : item
      )
    );
    void loadStorefrontMenus();
  };

  const handleOrderSuccess = (order: Order) => {
    setCart([]);
    setCartOpen(false);
    setLatestOrder(order);
    navigate(`/track/${encodeURIComponent(order.order_code.replace(/^#/, ''))}`);
  };

  const handleAdminLogout = async () => {
    try {
      await adminLogout();
    } catch {
      // ignore signOut errors
    }
    setAdminSession(null);
    navigate('/admin/login');
  };

  const refreshStorefrontCatalog = useCallback(() => {
    void loadStorefrontBase();
    void loadStorefrontMenus();
  }, [loadStorefrontBase, loadStorefrontMenus]);

  // ========================
  // ADMIN ROUTES
  // ========================
  if (currentPath.startsWith('/admin')) {
    if (!authReady && currentPath !== '/admin/login') {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#FAF7F2] px-4">
          <div className="rounded-xl border border-[#E6DDD0] bg-white px-6 py-4 text-sm font-medium text-[#5A4A40]">
            Memeriksa sesi admin Terpaku Kopi...
          </div>
        </div>
      );
    }

    if (!adminSession || currentPath === '/admin/login') {
      return (
        <AdminLogin
          shopName={profile.name}
          onSuccess={(session) => {
            setAdminSession(session);
            navigate('/admin');
          }}
          onBackToShop={() => navigate('/')}
        />
      );
    }

    let adminView = (
      <AdminDashboard
        onNavigate={navigate}
        onAuthError={() => {
          setAdminSession(null);
          navigate('/admin/login');
        }}
        onCatalogChanged={refreshStorefrontCatalog}
      />
    );

    if (currentPath === '/admin/menus') {
      adminView = <AdminMenus onCatalogChanged={refreshStorefrontCatalog} />;
    } else if (currentPath === '/admin/categories') {
      adminView = (
        <AdminCategories onCatalogChanged={refreshStorefrontCatalog} />
      );
    } else if (currentPath === '/admin/orders') {
      adminView = <AdminOrders />;
    } else if (currentPath === '/admin/profile') {
      adminView = (
        <AdminProfile
          profile={profile}
          onProfileSaved={(updated) => setProfile(updated)}
        />
      );
    }

    return (
      <AdminLayout
        shopName={profile.name}
        adminName={adminSession.name}
        currentPath={currentPath}
        onNavigate={navigate}
        onLogout={() => void handleAdminLogout()}
      >
        {adminView}
      </AdminLayout>
    );
  }

  // ========================
  // CUSTOMER ROUTES
  // ========================
  const totalCartItems = cart.reduce((sum, i) => sum + i.quantity, 0);
  const isTrackRoute = currentPath.startsWith('/track');
  const trackCodeFromPath = isTrackRoute
    ? decodeURIComponent(currentPath.replace(/^\/track\/?/, ''))
    : '';

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#221813]">
      <Navbar
        shopName={profile.name}
        cartCount={totalCartItems}
        currentPath={currentPath}
        onNavigate={navigate}
        onOpenCart={() => setCartOpen(true)}
      />

      {isTrackRoute ? (
        <OrderTrackerView
          initialCode={trackCodeFromPath}
          initialOrder={
            latestOrder &&
            (!trackCodeFromPath ||
              latestOrder.order_code.replace(/^#/, '').toUpperCase() ===
                trackCodeFromPath.replace(/^#/, '').toUpperCase())
              ? latestOrder
              : null
          }
          onBackHome={() => navigate('/')}
        />
      ) : (
        <main>
          <HeroSection
            profile={profile}
            onExploreMenu={() => {
              document
                .getElementById('menu')
                ?.scrollIntoView({ behavior: 'smooth' });
            }}
          />

          <MenuCatalog
            categories={categories}
            menus={menus}
            selectedCategory={selectedCategory}
            searchQuery={searchQuery}
            loading={loadingMenus}
            onSelectCategory={setSelectedCategory}
            onSearchChange={setSearchQuery}
            onSelectMenu={(menu) => setCustomizingMenu(menu)}
          />

          <AboutFooter profile={profile} onNavigate={navigate} />
        </main>
      )}

      <ItemCustomizeModal
        menu={customizingMenu}
        onClose={() => setCustomizingMenu(null)}
        onAddToCart={handleAddToCart}
      />

      <CartDrawer
        open={cartOpen}
        items={cart}
        profile={profile}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onMarkUnavailable={handleMarkCartUnavailable}
        onOrderSuccess={handleOrderSuccess}
      />
    </div>
  );
}
