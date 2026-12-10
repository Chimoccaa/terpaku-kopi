import { signInWithPopup, signOut } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import {
  auth,
  db,
  googleProvider,
  resolvedFirebaseConfig,
  storage,
} from '../firebase.ts';
import { OperationType, handleFirestoreError } from './firestoreErrors.ts';
import {
  DEFAULT_DRINK_VARIANTS,
  DEFAULT_PASTRY_VARIANTS,
  computeUnitPrice,
  formatOrderCode,
  getJakartaDateParts,
  isValidSafeHttpUrl,
  maskCustomerDisplay,
  normalizeOrderCode,
  normalizeSelectedVariants,
  sanitizeNotes,
  VALID_ORDER_STATUS_TRANSITIONS,
} from './pricing.ts';
import type {
  AdminDashboardStats,
  Category,
  MenuItem,
  MenuVariantsConfig,
  Order,
  OrderItem,
  OrderStatus,
  OrderType,
  SelectedVariants,
  ShopProfile,
} from './types.ts';

export class ApiError extends Error {
  status: number;
  unavailableMenuIds?: string[];
  unavailableNames?: string[];

  constructor(
    message: string,
    status: number,
    extra?: { unavailableMenuIds?: string[]; unavailableNames?: string[] }
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.unavailableMenuIds = extra?.unavailableMenuIds;
    this.unavailableNames = extra?.unavailableNames;
  }
}

export interface AdminLoginResponse {
  uid: string;
  email: string;
  name: string;
}

export const DEFAULT_SHOP_PROFILE: ShopProfile = {
  id: 'main',
  name: 'Terpaku Kopi',
  tagline: 'Seduhan jujur dari biji pilihan Nusantara, disiapkan perlahan setiap pagi.',
  description:
    'Terpaku Kopi menghadirkan racikan espresso seimbang, seduh manual single origin dari Gayo hingga Flores, serta pastry panggang harian yang hangat di sudut tenang Kemang.',
  address: 'Jl. Kemang Timur No. 48, Jakarta Selatan 12730',
  maps_url: 'https://maps.google.com/?q=Kemang+Timur+Jakarta+Selatan',
  open_hours: 'Setiap Hari, 08:00 - 22:00',
  whatsapp_number: '6281290001234',
  instagram_handle: '@terpakukopi',
  hero_banner_url: '/src/assets/images/hero_terpaku_kopi_1796831504669.jpg',
  payment_methods: ['QRIS', 'Transfer Bank', 'Bayar di Kasir'],
};

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (val && typeof (val as { toDate?: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === 'string' && val) return val;
  return new Date().toISOString();
}

function makeSlugId(prefix: string, name: string): string {
  const clean = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}_${clean || 'item'}_${rand}`;
}

function sanitizeVariantsConfig(input: unknown): MenuVariantsConfig {
  const obj = (input && typeof input === 'object' ? input : {}) as Record<
    string,
    unknown
  >;
  const temperatures = Array.isArray(obj.temperatures)
    ? obj.temperatures
        .map((t) => String(t).trim().slice(0, 30))
        .filter((t) => t.length > 0)
        .slice(0, 6)
    : [];

  const sizes = Array.isArray(obj.sizes)
    ? obj.sizes
        .map((s) => {
          const item = (s && typeof s === 'object' ? s : {}) as Record<
            string,
            unknown
          >;
          const label = String(item.label || '').trim().slice(0, 30);
          const delta = Number(item.price_delta);
          return {
            label,
            price_delta:
              Number.isFinite(delta) && delta >= 0 ? Math.round(delta) : 0,
          };
        })
        .filter((s) => s.label.length > 0)
        .slice(0, 6)
    : [];

  const sugar_levels = Array.isArray(obj.sugar_levels)
    ? obj.sugar_levels
        .map((g) => String(g).trim().slice(0, 30))
        .filter((g) => g.length > 0)
        .slice(0, 6)
    : [];

  return { temperatures, sizes, sugar_levels };
}

function parseNonNegativeInt(raw: unknown): number {
  const num = Number(raw);
  return Number.isFinite(num) && num > 0 ? Math.round(num) : 0;
}

function parseVariants(raw: unknown): MenuVariantsConfig {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<
    string,
    unknown
  >;
  return {
    temperatures: Array.isArray(obj.temperatures)
      ? obj.temperatures.map(String)
      : [],
    sizes: Array.isArray(obj.sizes)
      ? obj.sizes.map((s) => {
          const entry = (s && typeof s === 'object' ? s : {}) as Record<
            string,
            unknown
          >;
          const rawDelta =
            entry.price_delta ??
            entry.priceDelta ??
            entry.additional_price ??
            entry.price ??
            0;
          return {
            label: String(entry.label || ''),
            price_delta: parseNonNegativeInt(rawDelta),
          };
        })
      : [],
    sugar_levels: Array.isArray(obj.sugar_levels)
      ? obj.sugar_levels.map(String)
      : [],
  };
}

// ========================
// FIRESTORE REST FALLBACK (FOR BLOCKED WEBCHANNEL PROXIES)
// ========================

function isOfflineOrUnavailableError(err: unknown): boolean {
  const code = String((err as { code?: string })?.code || '').toLowerCase();
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    code === 'unavailable' ||
    msg.includes('client is offline') ||
    msg.includes('failed to get document') ||
    msg.includes('could not reach cloud firestore backend')
  );
}

type FirestoreRestValue = {
  nullValue?: null;
  booleanValue?: boolean;
  integerValue?: string;
  doubleValue?: number;
  timestampValue?: string;
  stringValue?: string;
  arrayValue?: { values?: FirestoreRestValue[] };
  mapValue?: { fields?: Record<string, FirestoreRestValue> };
};

interface FirestoreRestDoc {
  name: string;
  fields?: Record<string, FirestoreRestValue>;
}

function decodeRestValue(val: FirestoreRestValue | undefined): unknown {
  if (!val) return undefined;
  if ('nullValue' in val) return null;
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('timestampValue' in val) return String(val.timestampValue);
  if ('stringValue' in val) return String(val.stringValue);
  if ('arrayValue' in val) {
    return (val.arrayValue?.values || []).map((v) => decodeRestValue(v));
  }
  if ('mapValue' in val) {
    return decodeRestFields(val.mapValue?.fields);
  }
  return undefined;
}

function decodeRestFields(
  fields?: Record<string, FirestoreRestValue>
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!fields) return out;
  for (const [k, v] of Object.entries(fields)) {
    out[k] = decodeRestValue(v);
  }
  return out;
}

function restBaseUrl(): string {
  const { projectId, firestoreDatabaseId } = resolvedFirebaseConfig;
  const dbId = firestoreDatabaseId || '(default)';
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(dbId)}/documents`;
}

async function fetchRestDocument(
  docPath: string
): Promise<{ id: string; data: Record<string, unknown> } | null> {
  const url = `${restBaseUrl()}/${docPath}?key=${encodeURIComponent(
    resolvedFirebaseConfig.apiKey
  )}`;
  const res = await fetch(url);
  if (res.status === 404) return null;
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Firestore REST error (${res.status}): ${text}`);
  }
  const json = (await res.json()) as FirestoreRestDoc;
  const id = json.name.split('/').pop() || '';
  return { id, data: decodeRestFields(json.fields) };
}

async function fetchRestCollection(
  collectionPath: string,
  pageSize = 100
): Promise<Array<{ id: string; data: Record<string, unknown> }>> {
  const url = `${restBaseUrl()}/${collectionPath}?pageSize=${pageSize}&key=${encodeURIComponent(
    resolvedFirebaseConfig.apiKey
  )}`;
  const res = await fetch(url);
  if (res.status === 404) return [];
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Firestore REST error (${res.status}): ${text}`);
  }
  const json = (await res.json()) as { documents?: FirestoreRestDoc[] };
  return (json.documents || []).map((d) => ({
    id: d.name.split('/').pop() || '',
    data: decodeRestFields(d.fields),
  }));
}

async function fetchRestActiveMenus(
  limitCount = 100
): Promise<Array<{ id: string; data: Record<string, unknown> }>> {
  const url = `${restBaseUrl()}:runQuery?key=${encodeURIComponent(
    resolvedFirebaseConfig.apiKey
  )}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: 'menus' }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'is_deleted' },
            op: 'EQUAL',
            value: { booleanValue: false },
          },
        },
        limit: limitCount,
      },
    }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Firestore REST query error (${res.status}): ${text}`);
  }
  const rows = (await res.json()) as Array<{ document?: FirestoreRestDoc }>;
  return rows
    .filter((r): r is { document: FirestoreRestDoc } => Boolean(r.document))
    .map((r) => ({
      id: r.document.name.split('/').pop() || '',
      data: decodeRestFields(r.document.fields),
    }));
}

function mapShopProfileData(id: string, d: Record<string, unknown>): ShopProfile {
  return {
    id,
    name: String(d.name || DEFAULT_SHOP_PROFILE.name),
    tagline: String(d.tagline || DEFAULT_SHOP_PROFILE.tagline),
    description: String(d.description || ''),
    address: String(d.address || DEFAULT_SHOP_PROFILE.address),
    maps_url: String(d.maps_url || ''),
    open_hours: String(d.open_hours || DEFAULT_SHOP_PROFILE.open_hours),
    whatsapp_number: String(
      d.whatsapp_number || DEFAULT_SHOP_PROFILE.whatsapp_number
    ),
    instagram_handle: String(d.instagram_handle || ''),
    hero_banner_url: String(d.hero_banner_url || ''),
    payment_methods: Array.isArray(d.payment_methods)
      ? d.payment_methods.map(String)
      : DEFAULT_SHOP_PROFILE.payment_methods,
  };
}

// ========================
// PUBLIC STOREFRONT API
// ========================

export async function fetchShopProfile(): Promise<ShopProfile> {
  const path = 'shop_profiles/main';
  try {
    const snap = await getDoc(doc(db, 'shop_profiles', 'main'));
    if (!snap.exists()) {
      return DEFAULT_SHOP_PROFILE;
    }
    return mapShopProfileData(snap.id, snap.data());
  } catch (err) {
    if (isOfflineOrUnavailableError(err)) {
      try {
        const restDoc = await fetchRestDocument(path);
        if (!restDoc) return DEFAULT_SHOP_PROFILE;
        return mapShopProfileData(restDoc.id, restDoc.data);
      } catch (restErr) {
        handleFirestoreError(restErr, OperationType.GET, path);
      }
    }
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function fetchCategories(): Promise<Category[]> {
  const mapCategoriesFromDocs = (
    catDocs: Array<{ id: string; data: Record<string, unknown> }>,
    menuDocs: Array<{ id: string; data: Record<string, unknown> }>
  ): Category[] => {
    const counts = new Map<string, number>();
    for (const mDoc of menuDocs) {
      if (mDoc.data.is_deleted === true) continue;
      const catId = String(mDoc.data.category_id || '');
      counts.set(catId, (counts.get(catId) || 0) + 1);
    }

    return catDocs
      .map((d) => ({
        id: d.id,
        name: String(d.data.name || ''),
        sort_order: Number(d.data.sort_order ?? 0),
        menu_count: counts.get(d.id) || 0,
      }))
      .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name));
  };

  try {
    const [catSnap, menuSnap] = await Promise.all([
      getDocs(
        query(collection(db, 'categories'), orderBy('sort_order', 'asc'), limit(50))
      ),
      getDocs(
        query(
          collection(db, 'menus'),
          where('is_deleted', '==', false),
          limit(100)
        )
      ),
    ]);

    return mapCategoriesFromDocs(
      catSnap.docs.map((d) => ({ id: d.id, data: d.data() })),
      menuSnap.docs.map((d) => ({ id: d.id, data: d.data() }))
    );
  } catch (err) {
    if (isOfflineOrUnavailableError(err)) {
      try {
        const [catDocs, menuDocs] = await Promise.all([
          fetchRestCollection('categories', 50),
          fetchRestActiveMenus(100),
        ]);
        return mapCategoriesFromDocs(catDocs, menuDocs);
      } catch (restErr) {
        handleFirestoreError(restErr, OperationType.LIST, 'categories');
      }
    }
    handleFirestoreError(err, OperationType.LIST, 'categories');
  }
}

export async function fetchMenus(params?: {
  category?: string;
  search?: string;
}): Promise<MenuItem[]> {
  const buildMenuList = (
    catDocs: Array<{ id: string; data: Record<string, unknown> }>,
    menuDocs: Array<{ id: string; data: Record<string, unknown> }>
  ): MenuItem[] => {
    const catOrder = new Map<string, { name: string; sort_order: number }>();
    for (const c of catDocs) {
      catOrder.set(c.id, {
        name: String(c.data.name || ''),
        sort_order: Number(c.data.sort_order ?? 0),
      });
    }

    const catFilter = (params?.category || '').trim();
    const searchFilter = (params?.search || '').trim().toLowerCase();

    const list: Array<MenuItem & { _sortOrder: number }> = [];
    for (const docSnap of menuDocs) {
      const d = docSnap.data;
      if (d.is_deleted === true) continue;

      const catId = String(d.category_id || '');
      const catMeta = catOrder.get(catId);
      const catName = catMeta?.name || String(d.category_name || '');

      if (
        catFilter &&
        catFilter !== 'all' &&
        catId !== catFilter &&
        catName.toLowerCase() !== catFilter.toLowerCase()
      ) {
        continue;
      }

      const name = String(d.name || '');
      const description = String(d.description || '');
      if (
        searchFilter &&
        !name.toLowerCase().includes(searchFilter) &&
        !description.toLowerCase().includes(searchFilter)
      ) {
        continue;
      }

      list.push({
        id: docSnap.id,
        category_id: catId,
        category_name: catName,
        name,
        description,
        base_price: parseNonNegativeInt(d.base_price),
        image_url: String(d.image_url || ''),
        is_available: Boolean(d.is_available),
        is_best_seller: Boolean(d.is_best_seller),
        variants: parseVariants(d.variants),
        _sortOrder: catMeta?.sort_order ?? 999,
      });
    }

    list.sort((a, b) => {
      if (a._sortOrder !== b._sortOrder) return a._sortOrder - b._sortOrder;
      if (a.is_best_seller !== b.is_best_seller) {
        return a.is_best_seller ? -1 : 1;
      }
      return a.name.localeCompare(b.name);
    });

    return list.map(({ _sortOrder: _, ...rest }) => rest);
  };

  try {
    const [catSnap, menuSnap] = await Promise.all([
      getDocs(
        query(collection(db, 'categories'), orderBy('sort_order', 'asc'), limit(50))
      ),
      getDocs(
        query(
          collection(db, 'menus'),
          where('is_deleted', '==', false),
          limit(100)
        )
      ),
    ]);

    return buildMenuList(
      catSnap.docs.map((d) => ({ id: d.id, data: d.data() })),
      menuSnap.docs.map((d) => ({ id: d.id, data: d.data() }))
    );
  } catch (err) {
    if (isOfflineOrUnavailableError(err)) {
      try {
        const [catDocs, menuDocs] = await Promise.all([
          fetchRestCollection('categories', 50),
          fetchRestActiveMenus(100),
        ]);
        return buildMenuList(catDocs, menuDocs);
      } catch (restErr) {
        handleFirestoreError(restErr, OperationType.LIST, 'menus');
      }
    }
    handleFirestoreError(err, OperationType.LIST, 'menus');
  }
}

export interface CreateOrderPayload {
  customer_name: string;
  customer_whatsapp: string;
  order_type: OrderType;
  table_number: string | null;
  payment_method: string;
  items: Array<{
    menu_id: string;
    quantity: number;
    selected_variants: SelectedVariants;
    notes: string;
  }>;
}

export async function createOrder(payload: CreateOrderPayload): Promise<Order> {
  const customerName = payload.customer_name.trim().slice(0, 100);
  const customerWhatsapp = payload.customer_whatsapp.trim().slice(0, 20);
  const orderType = payload.order_type;
  const tableNumber =
    orderType === 'dine_in'
      ? String(payload.table_number || '').trim().slice(0, 30)
      : '';
  const paymentMethod = payload.payment_method.trim().slice(0, 40);

  if (customerName.length < 2) {
    throw new ApiError('Nama pemesan wajib diisi (minimal 2 karakter).', 400);
  }

  const digits = customerWhatsapp.replace(/[^\d]/g, '');
  if (digits.length < 8 || digits.length > 16) {
    throw new ApiError(
      'Nomor WhatsApp tidak valid (8–16 digit angka).',
      400
    );
  }

  if (orderType !== 'dine_in' && orderType !== 'takeaway') {
    throw new ApiError('Tipe pesanan harus Dine-in atau Takeaway.', 400);
  }

  if (orderType === 'dine_in' && !tableNumber) {
    throw new ApiError('Nomor meja wajib diisi untuk pesanan Dine-in.', 400);
  }

  if (!Array.isArray(payload.items) || payload.items.length === 0) {
    throw new ApiError('Keranjang belanja masih kosong.', 400);
  }
  if (payload.items.length > 50) {
    throw new ApiError('Maksimal 50 baris item per pesanan.', 400);
  }

  for (const item of payload.items) {
    if (!item.menu_id || !/^[a-zA-Z0-9_-]+$/.test(item.menu_id)) {
      throw new ApiError('ID menu pada keranjang tidak valid.', 400);
    }
    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99) {
      throw new ApiError(
        'Kuantitas setiap menu minimal 1 dan maksimal 99.',
        400
      );
    }
  }

  const now = new Date();
  const { dateKey, isoDate } = getJakartaDateParts(now);

  try {
    return await runTransaction(db, async (tx) => {
      // Phase 1: ALL transaction reads first
      const profileRef = doc(db, 'shop_profiles', 'main');
      const counterRef = doc(db, 'order_counters', dateKey);

      const uniqueMenuIds = [...new Set(payload.items.map((i) => i.menu_id))];
      const [profileSnap, counterSnap, ...menuSnaps] = await Promise.all([
        tx.get(profileRef),
        tx.get(counterRef),
        ...uniqueMenuIds.map((id) => tx.get(doc(db, 'menus', id))),
      ]);

      const allowedPayments = profileSnap.exists()
        ? (profileSnap.data().payment_methods as string[]) ||
          DEFAULT_SHOP_PROFILE.payment_methods
        : DEFAULT_SHOP_PROFILE.payment_methods;

      if (!paymentMethod || !allowedPayments.includes(paymentMethod)) {
        throw new ApiError(
          'Metode pembayaran tidak tersedia atau tidak valid.',
          400
        );
      }

      const menuMap = new Map<string, Record<string, unknown>>();
      uniqueMenuIds.forEach((id, idx) => {
        const snap = menuSnaps[idx];
        if (snap.exists()) {
          menuMap.set(id, snap.data());
        }
      });

      const unavailableMenuIds: string[] = [];
      const unavailableNames: string[] = [];
      const preparedLines: Array<{
        menuId: string;
        name: string;
        variants: SelectedVariants;
        notes: string;
        quantity: number;
        unitPrice: number;
        subtotal: number;
      }> = [];

      for (const reqItem of payload.items) {
        const menuData = menuMap.get(reqItem.menu_id);
        if (!menuData || menuData.is_deleted === true) {
          unavailableMenuIds.push(reqItem.menu_id);
          unavailableNames.push(`Menu #${reqItem.menu_id}`);
          continue;
        }
        if (menuData.is_available !== true) {
          const name = String(menuData.name || reqItem.menu_id);
          unavailableMenuIds.push(reqItem.menu_id);
          if (!unavailableNames.includes(name)) {
            unavailableNames.push(name);
          }
          continue;
        }

        const config = parseVariants(menuData.variants);
        const normalizedVariants = normalizeSelectedVariants(
          config,
          reqItem.selected_variants
        );
        const unitPrice = computeUnitPrice(
          parseNonNegativeInt(menuData.base_price),
          config,
          normalizedVariants
        );
        const subtotal = unitPrice * reqItem.quantity;

        preparedLines.push({
          menuId: reqItem.menu_id,
          name: String(menuData.name),
          variants: normalizedVariants,
          notes: sanitizeNotes(reqItem.notes),
          quantity: reqItem.quantity,
          unitPrice,
          subtotal,
        });
      }

      if (unavailableMenuIds.length > 0) {
        throw new ApiError(
          `Stok habis untuk menu: ${unavailableNames.join(', ')}. Hapus menu yang habis dari keranjang untuk melanjutkan.`,
          400,
          {
            unavailableMenuIds: [...new Set(unavailableMenuIds)],
            unavailableNames,
          }
        );
      }

      const totalAmount = preparedLines.reduce((sum, l) => sum + l.subtotal, 0);
      const nextSeq = counterSnap.exists()
        ? Number(counterSnap.data().seq || 0) + 1
        : 1;
      const orderCode = formatOrderCode(now, nextSeq);
      const orderId = orderCode.replace(/^#/, '');

      // Phase 2: ALL transaction writes atomically
      if (counterSnap.exists()) {
        tx.update(counterRef, { seq: nextSeq, updated_at: serverTimestamp() });
      } else {
        tx.set(counterRef, { seq: 1, updated_at: serverTimestamp() });
      }

      const orderRef = doc(db, 'orders', orderId);
      const trackingRef = doc(db, 'order_tracking', orderId);

      tx.set(orderRef, {
        order_code: orderCode,
        customer_name: customerName,
        customer_whatsapp: customerWhatsapp,
        order_type: orderType,
        table_number: tableNumber,
        payment_method: paymentMethod,
        total_amount: totalAmount,
        item_count: preparedLines.length,
        status: 'pending',
        created_date_jakarta: isoDate,
        created_at: serverTimestamp(),
        updated_at: serverTimestamp(),
      });

      tx.set(trackingRef, {
        order_code: orderCode,
        customer_display: maskCustomerDisplay(customerName),
        order_type: orderType,
        table_number: tableNumber,
        payment_method: paymentMethod,
        total_amount: totalAmount,
        status: 'pending',
        created_at: serverTimestamp(),
        updated_at: serverTimestamp(),
      });

      const hydratedItems: OrderItem[] = [];
      preparedLines.forEach((line, idx) => {
        const itemId = `item_${idx + 1}`;
        const itemPayload = {
          order_id: orderId,
          menu_id: line.menuId,
          menu_name_snapshot: line.name,
          selected_variants: line.variants,
          notes: line.notes,
          quantity: line.quantity,
          unit_price: line.unitPrice,
          subtotal: line.subtotal,
        };
        tx.set(doc(db, 'orders', orderId, 'items', itemId), itemPayload);
        tx.set(doc(db, 'order_tracking', orderId, 'items', itemId), itemPayload);
        hydratedItems.push({ id: itemId, ...itemPayload });
      });

      return {
        id: orderId,
        order_code: orderCode,
        customer_name: customerName,
        customer_whatsapp: customerWhatsapp,
        order_type: orderType,
        table_number: orderType === 'dine_in' ? tableNumber : null,
        payment_method: paymentMethod,
        total_amount: totalAmount,
        item_count: preparedLines.length,
        status: 'pending',
        created_at: now.toISOString(),
        items: hydratedItems,
      };
    });
  } catch (err) {
    if (err instanceof ApiError) throw err;
    handleFirestoreError(err, OperationType.WRITE, 'orders');
  }
}

export async function fetchOrderByCode(orderCode: string): Promise<Order> {
  const normalized = normalizeOrderCode(orderCode);
  if (!normalized) {
    throw new ApiError('Kode pesanan wajib diisi.', 400);
  }
  const orderId = normalized.replace(/^#/, '');
  if (!/^ORD-\d{8}-\d{3,}$/.test(orderId)) {
    throw new ApiError(
      `Format kode pesanan tidak valid (${normalized}). Contoh: #ORD-20261210-001.`,
      400
    );
  }

  const mapTrackedOrder = (
    trackId: string,
    d: Record<string, unknown>,
    itemDocs: Array<{ id: string; data: Record<string, unknown> }>
  ): Order => {
    const items: OrderItem[] = itemDocs.map((itemDoc) => {
      const it = itemDoc.data;
      return {
        id: itemDoc.id,
        order_id: String(it.order_id || orderId),
        menu_id: String(it.menu_id || ''),
        menu_name_snapshot: String(it.menu_name_snapshot || ''),
        selected_variants: (it.selected_variants || {}) as SelectedVariants,
        notes: String(it.notes || ''),
        quantity: Number(it.quantity || 1),
        unit_price: Number(it.unit_price || 0),
        subtotal: Number(it.subtotal || 0),
      };
    });

    return {
      id: trackId,
      order_code: String(d.order_code || normalized),
      customer_name: String(d.customer_display || 'Pelanggan'),
      customer_whatsapp: 'Terlindungi',
      order_type: String(d.order_type) as OrderType,
      table_number: d.table_number ? String(d.table_number) : null,
      payment_method: String(d.payment_method || ''),
      total_amount: Number(d.total_amount || 0),
      status: String(d.status) as OrderStatus,
      created_at: toIsoString(d.created_at),
      items,
    };
  };

  const path = `order_tracking/${orderId}`;
  try {
    const [trackSnap, itemsSnap] = await Promise.all([
      getDoc(doc(db, 'order_tracking', orderId)),
      getDocs(query(collection(db, 'order_tracking', orderId, 'items'), limit(50))),
    ]);

    if (!trackSnap.exists()) {
      throw new ApiError(
        `Pesanan dengan kode ${normalized} tidak ditemukan.`,
        404
      );
    }

    return mapTrackedOrder(
      trackSnap.id,
      trackSnap.data(),
      itemsSnap.docs.map((itemDoc) => ({ id: itemDoc.id, data: itemDoc.data() }))
    );
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (isOfflineOrUnavailableError(err)) {
      try {
        const [trackDoc, itemDocs] = await Promise.all([
          fetchRestDocument(path),
          fetchRestCollection(`${path}/items`, 50),
        ]);
        if (!trackDoc) {
          throw new ApiError(
            `Pesanan dengan kode ${normalized} tidak ditemukan.`,
            404
          );
        }
        return mapTrackedOrder(trackDoc.id, trackDoc.data, itemDocs);
      } catch (restErr) {
        if (restErr instanceof ApiError) throw restErr;
        handleFirestoreError(restErr, OperationType.GET, path);
      }
    }
    handleFirestoreError(err, OperationType.GET, path);
  }
}

// ========================
// ADMIN AUTH & SEEDING
// ========================

export async function verifyCurrentAdminAccess(): Promise<AdminLoginResponse | null> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return null;
  try {
    // Only verified admins can read app_meta/{id} per firestore.rules
    await getDoc(doc(db, 'app_meta', 'seed_v1'));
    return {
      uid: user.uid,
      email: user.email || '',
      name: user.displayName || user.email || 'Admin Terpaku Kopi',
    };
  } catch {
    return null;
  }
}

export async function signInAdminWithGoogle(): Promise<AdminLoginResponse> {
  const result = await signInWithPopup(auth, googleProvider);
  const admin = await verifyCurrentAdminAccess();
  if (!admin) {
    const usedEmail = result.user.email || 'akun tersebut';
    await signOut(auth);
    throw new ApiError(
      `Akun Google (${usedEmail}) belum terdaftar sebagai Admin Terpaku Kopi. Masuk dengan akun admin yang berwenang atau tambahkan UID (${result.user.uid}) ke koleksi Firestore "admins".`,
      403
    );
  }
  return admin;
}

export async function adminLogout(): Promise<void> {
  await signOut(auth);
}

export async function checkAdminSeedNeeded(): Promise<boolean> {
  try {
    const [metaSnap, catSnap] = await Promise.all([
      getDoc(doc(db, 'app_meta', 'seed_v1')),
      getDocs(query(collection(db, 'categories'), limit(1))),
    ]);
    return !metaSnap.exists() && catSnap.empty;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'app_meta/seed_v1');
  }
}

export async function seedInitialStoreData(): Promise<void> {
  const user = auth.currentUser;
  if (!user) {
    throw new ApiError('Sesi admin tidak valid.', 401);
  }

  try {
    const metaRef = doc(db, 'app_meta', 'seed_v1');
    const metaSnap = await getDoc(metaRef);
    if (metaSnap.exists()) return;

    const batch = writeBatch(db);

    batch.set(doc(db, 'shop_profiles', 'main'), {
      name: DEFAULT_SHOP_PROFILE.name,
      tagline: DEFAULT_SHOP_PROFILE.tagline,
      description: DEFAULT_SHOP_PROFILE.description,
      address: DEFAULT_SHOP_PROFILE.address,
      maps_url: DEFAULT_SHOP_PROFILE.maps_url,
      open_hours: DEFAULT_SHOP_PROFILE.open_hours,
      whatsapp_number: DEFAULT_SHOP_PROFILE.whatsapp_number,
      instagram_handle: DEFAULT_SHOP_PROFILE.instagram_handle,
      hero_banner_url: DEFAULT_SHOP_PROFILE.hero_banner_url,
      payment_methods: DEFAULT_SHOP_PROFILE.payment_methods,
      updated_at: serverTimestamp(),
    });

    const categories = [
      { id: 'cat_espresso_based', name: 'Espresso Based', sort_order: 1 },
      { id: 'cat_non_coffee', name: 'Non-Coffee', sort_order: 2 },
      { id: 'cat_manual_brew', name: 'Manual Brew', sort_order: 3 },
      { id: 'cat_pastry_food', name: 'Pastry & Food', sort_order: 4 },
    ];

    for (const c of categories) {
      batch.set(doc(db, 'categories', c.id), {
        name: c.name,
        sort_order: c.sort_order,
        created_at: serverTimestamp(),
        updated_at: serverTimestamp(),
      });
    }

    const menus = [
      {
        id: 'menu_kopi_gula_aren',
        category_id: 'cat_espresso_based',
        category_name: 'Espresso Based',
        name: 'Es Kopi Susu Gula Aren',
        description:
          'House blend arabika Jawa Barat dengan susu segar creamy dan sirup gula aren organik.',
        base_price: 26000,
        image_url: '/src/assets/images/menu_kopi_gula_aren_1796831504398.jpg',
        is_available: true,
        is_best_seller: true,
        variants: DEFAULT_DRINK_VARIANTS,
      },
      {
        id: 'menu_cappuccino',
        category_id: 'cat_espresso_based',
        category_name: 'Espresso Based',
        name: 'Cappuccino Artisanal',
        description:
          'Double ristretto berkarakter cokelat panggang dengan microfoam susu hangat yang lembut.',
        base_price: 30000,
        image_url: '/src/assets/images/menu_cappuccino_art_1796831504976.jpg',
        is_available: true,
        is_best_seller: true,
        variants: DEFAULT_DRINK_VARIANTS,
      },
      {
        id: 'menu_cafe_latte',
        category_id: 'cat_espresso_based',
        category_name: 'Espresso Based',
        name: 'Café Latte',
        description:
          'Espresso seimbang berpadu susu steamed halus, cocok dinikmati hangat atau dingin sepanjang hari.',
        base_price: 29000,
        image_url: '',
        is_available: true,
        is_best_seller: false,
        variants: DEFAULT_DRINK_VARIANTS,
      },
      {
        id: 'menu_uji_matcha',
        category_id: 'cat_non_coffee',
        category_name: 'Non-Coffee',
        name: 'Ceremonial Uji Matcha Latte',
        description:
          'Bubuk matcha Uji Jepang grade seremonial dikocok manual dengan susu dingin bertekstur velvety.',
        base_price: 34000,
        image_url: '/src/assets/images/menu_iced_matcha_1796831506478.jpg',
        is_available: true,
        is_best_seller: true,
        variants: DEFAULT_DRINK_VARIANTS,
      },
      {
        id: 'menu_earl_grey_milk_tea',
        category_id: 'cat_non_coffee',
        category_name: 'Non-Coffee',
        name: 'Earl Grey Milk Tea',
        description:
          'Seduhan daun teh bergamot harum dipadukan susu krim lembut dan madu hutan.',
        base_price: 30000,
        image_url: '',
        is_available: false,
        is_best_seller: false,
        variants: DEFAULT_DRINK_VARIANTS,
      },
      {
        id: 'menu_v60_gayo',
        category_id: 'cat_manual_brew',
        category_name: 'Manual Brew',
        name: 'V60 Single Origin Gayo',
        description:
          'Seduh manual V60 dengan profil rasa jeruk manis, madu, dan aftertaste teh hitam yang bersih.',
        base_price: 35000,
        image_url: '/src/assets/images/menu_v60_pourover_1796831506200.jpg',
        is_available: true,
        is_best_seller: true,
        variants: {
          temperatures: ['Hot', 'Ice'],
          sizes: [
            { label: 'Regular', price_delta: 0 },
            { label: 'Large', price_delta: 6000 },
          ],
          sugar_levels: ['No Sugar', 'Less', 'Normal'],
        },
      },
      {
        id: 'menu_butter_croissant',
        category_id: 'cat_pastry_food',
        category_name: 'Pastry & Food',
        name: 'Classic Butter Croissant',
        description:
          'Croissant renyah berlapis mentega Prancis yang dipanggang segar setiap pagi di dapur kami.',
        base_price: 28000,
        image_url: '/src/assets/images/menu_artisan_croissant_1796831505694.jpg',
        is_available: true,
        is_best_seller: true,
        variants: DEFAULT_PASTRY_VARIANTS,
      },
      {
        id: 'menu_almond_brioche',
        category_id: 'cat_pastry_food',
        category_name: 'Pastry & Food',
        name: 'Almond Brioche Toast',
        description:
          'Roti brioche panggang hangat dengan olesan krim almond panggang dan taburan irisan almond.',
        base_price: 32000,
        image_url: '',
        is_available: true,
        is_best_seller: false,
        variants: DEFAULT_PASTRY_VARIANTS,
      },
    ];

    for (const m of menus) {
      batch.set(doc(db, 'menus', m.id), {
        category_id: m.category_id,
        category_name: m.category_name,
        name: m.name,
        description: m.description,
        base_price: m.base_price,
        image_url: m.image_url,
        is_available: m.is_available,
        is_best_seller: m.is_best_seller,
        is_deleted: false,
        variants: m.variants,
        created_at: serverTimestamp(),
        updated_at: serverTimestamp(),
      });
    }

    batch.set(metaRef, {
      seeded: true,
      seeded_by: user.uid,
      seeded_at: serverTimestamp(),
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'app_meta/seed_v1');
  }
}

// ========================
// ADMIN PROTECTED API
// ========================

export async function uploadAdminImage(
  file: File,
  folder: 'menu-images' | 'shop-banners' = 'menu-images'
): Promise<{ url: string }> {
  const allowed: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
  };
  const ext = allowed[file.type.toLowerCase()];
  if (!ext) {
    throw new ApiError('Format gambar harus JPG, PNG, atau WEBP.', 400);
  }
  if (file.size === 0 || file.size > 2 * 1024 * 1024) {
    throw new ApiError('Ukuran file gambar maksimal 2 MB.', 400);
  }

  const rand = Math.random().toString(36).slice(2, 10);
  const objectPath = `${folder}/${Date.now()}_${rand}.${ext}`;
  const storageRef = ref(storage, objectPath);

  try {
    await uploadBytes(storageRef, file, {
      contentType: file.type,
      cacheControl: 'public, max-age=31536000',
    });
    const url = await getDownloadURL(storageRef);
    return { url };
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    if (
      code.includes('storage/unauthorized') ||
      code.includes('storage/unauthenticated') ||
      code.includes('storage/unknown')
    ) {
      throw new ApiError(
        'Firebase Storage belum aktif atau aturan Storage belum diterapkan di Firebase Console. Aktifkan Storage dan deploy storage.rules, atau masukkan URL gambar https:// secara langsung.',
        403
      );
    }
    throw new ApiError(
      err instanceof Error ? err.message : 'Gagal mengunggah gambar ke Firebase Storage.',
      500
    );
  }
}

export async function updateAdminProfile(
  payload: Omit<ShopProfile, 'id'>
): Promise<ShopProfile> {
  const name = payload.name.trim().slice(0, 100);
  const tagline = payload.tagline.trim().slice(0, 200);
  const description = payload.description.trim().slice(0, 1000);
  const address = payload.address.trim().slice(0, 250);
  const maps_url = payload.maps_url.trim().slice(0, 400);
  const open_hours = payload.open_hours.trim().slice(0, 100);
  const whatsapp_number = payload.whatsapp_number.trim().slice(0, 25);
  const instagram_handle = payload.instagram_handle.trim().slice(0, 60);
  const hero_banner_url = payload.hero_banner_url.trim().slice(0, 600);
  const payment_methods = payload.payment_methods
    .map((m) => m.trim().slice(0, 40))
    .filter((m) => m.length >= 2)
    .slice(0, 6);

  if (
    name.length < 2 ||
    tagline.length < 2 ||
    address.length < 3 ||
    open_hours.length < 3 ||
    whatsapp_number.length < 6
  ) {
    throw new ApiError(
      'Nama kedai, tagline, alamat, jam buka, dan nomor WhatsApp wajib diisi.',
      400
    );
  }
  if (maps_url && !isValidSafeHttpUrl(maps_url)) {
    throw new ApiError(
      'URL Google Maps harus diawali http:// atau https://',
      400
    );
  }
  if (hero_banner_url && !isValidSafeHttpUrl(hero_banner_url)) {
    throw new ApiError('URL banner tidak valid.', 400);
  }
  if (payment_methods.length === 0) {
    throw new ApiError('Pilih minimal 1 metode pembayaran aktif.', 400);
  }

  const path = 'shop_profiles/main';
  try {
    await setDoc(doc(db, 'shop_profiles', 'main'), {
      name,
      tagline,
      description,
      address,
      maps_url,
      open_hours,
      whatsapp_number,
      instagram_handle,
      hero_banner_url,
      payment_methods,
      updated_at: serverTimestamp(),
    });
    return {
      id: 'main',
      name,
      tagline,
      description,
      address,
      maps_url,
      open_hours,
      whatsapp_number,
      instagram_handle,
      hero_banner_url,
      payment_methods,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function createAdminCategory(payload: {
  name: string;
  sort_order: number;
}): Promise<Category> {
  const name = payload.name.trim().slice(0, 60);
  const sortOrder = Math.round(payload.sort_order);
  if (name.length < 2) {
    throw new ApiError('Nama kategori minimal 2 karakter.', 400);
  }
  if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 9999) {
    throw new ApiError(
      'Urutan kategori harus berupa angka bulat 0–9999.',
      400
    );
  }

  try {
    const existing = await getDocs(query(collection(db, 'categories'), limit(50)));
    const dup = existing.docs.find(
      (d) => String(d.data().name || '').toLowerCase() === name.toLowerCase()
    );
    if (dup) {
      throw new ApiError(`Kategori "${name}" sudah ada.`, 400);
    }

    const id = makeSlugId('cat', name);
    await setDoc(doc(db, 'categories', id), {
      name,
      sort_order: sortOrder,
      created_at: serverTimestamp(),
      updated_at: serverTimestamp(),
    });
    return { id, name, sort_order: sortOrder, menu_count: 0 };
  } catch (err) {
    if (err instanceof ApiError) throw err;
    handleFirestoreError(err, OperationType.CREATE, 'categories');
  }
}

export async function updateAdminCategory(
  id: string,
  payload: { name: string; sort_order: number }
): Promise<Category> {
  const name = payload.name.trim().slice(0, 60);
  const sortOrder = Math.round(payload.sort_order);
  if (name.length < 2) {
    throw new ApiError('Nama kategori minimal 2 karakter.', 400);
  }
  if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 9999) {
    throw new ApiError(
      'Urutan kategori harus berupa angka bulat 0–9999.',
      400
    );
  }

  try {
    const existing = await getDocs(query(collection(db, 'categories'), limit(50)));
    const dup = existing.docs.find(
      (d) =>
        d.id !== id &&
        String(d.data().name || '').toLowerCase() === name.toLowerCase()
    );
    if (dup) {
      throw new ApiError(`Kategori "${name}" sudah digunakan.`, 400);
    }

    await updateDoc(doc(db, 'categories', id), {
      name,
      sort_order: sortOrder,
      updated_at: serverTimestamp(),
    });

    const menusSnap = await getDocs(
      query(
        collection(db, 'menus'),
        where('category_id', '==', id),
        where('is_deleted', '==', false),
        limit(100)
      )
    );
    return { id, name, sort_order: sortOrder, menu_count: menusSnap.size };
  } catch (err) {
    if (err instanceof ApiError) throw err;
    handleFirestoreError(err, OperationType.UPDATE, `categories/${id}`);
  }
}

export async function deleteAdminCategory(id: string): Promise<void> {
  try {
    const activeMenus = await getDocs(
      query(
        collection(db, 'menus'),
        where('category_id', '==', id),
        where('is_deleted', '==', false),
        limit(1)
      )
    );
    if (!activeMenus.empty) {
      throw new ApiError(
        'Kategori tidak dapat dihapus karena masih memiliki menu aktif. Pindahkan atau hapus menu terlebih dahulu.',
        400
      );
    }
    await deleteDoc(doc(db, 'categories', id));
  } catch (err) {
    if (err instanceof ApiError) throw err;
    handleFirestoreError(err, OperationType.DELETE, `categories/${id}`);
  }
}

export async function fetchAdminMenus(): Promise<MenuItem[]> {
  return fetchMenus();
}

export interface MenuMutationPayload {
  category_id: string;
  name: string;
  description: string;
  base_price: number;
  image_url: string;
  is_available: boolean;
  is_best_seller: boolean;
  variants: MenuVariantsConfig;
}

export async function createAdminMenu(
  payload: MenuMutationPayload
): Promise<MenuItem> {
  const categoryId = payload.category_id.trim();
  const name = payload.name.trim().slice(0, 100);
  const description = payload.description.trim().slice(0, 500);
  const basePrice = Math.round(Number(payload.base_price));
  const imageUrl = payload.image_url.trim().slice(0, 600);
  const variants = sanitizeVariantsConfig(payload.variants);

  if (!categoryId) throw new ApiError('Kategori wajib dipilih.', 400);
  if (name.length < 2) {
    throw new ApiError('Nama menu wajib diisi (minimal 2 karakter).', 400);
  }
  if (description.length < 5) {
    throw new ApiError(
      'Deskripsi menu wajib diisi (minimal 5 karakter).',
      400
    );
  }
  if (!Number.isFinite(basePrice) || basePrice < 0 || basePrice > 10000000) {
    throw new ApiError('Harga dasar harus berupa angka >= 0.', 400);
  }
  if (imageUrl && !isValidSafeHttpUrl(imageUrl)) {
    throw new ApiError('URL gambar tidak valid.', 400);
  }

  try {
    const catSnap = await getDoc(doc(db, 'categories', categoryId));
    if (!catSnap.exists()) {
      throw new ApiError('Kategori yang dipilih tidak ditemukan.', 400);
    }
    const categoryName = String(catSnap.data().name || '');
    const id = makeSlugId('menu', name);

    await setDoc(doc(db, 'menus', id), {
      category_id: categoryId,
      category_name: categoryName,
      name,
      description,
      base_price: basePrice,
      image_url: imageUrl,
      is_available: Boolean(payload.is_available),
      is_best_seller: Boolean(payload.is_best_seller),
      is_deleted: false,
      variants,
      created_at: serverTimestamp(),
      updated_at: serverTimestamp(),
    });

    return {
      id,
      category_id: categoryId,
      category_name: categoryName,
      name,
      description,
      base_price: basePrice,
      image_url: imageUrl,
      is_available: Boolean(payload.is_available),
      is_best_seller: Boolean(payload.is_best_seller),
      variants,
    };
  } catch (err) {
    if (err instanceof ApiError) throw err;
    handleFirestoreError(err, OperationType.CREATE, 'menus');
  }
}

export async function updateAdminMenu(
  id: string,
  payload: MenuMutationPayload
): Promise<MenuItem> {
  const categoryId = payload.category_id.trim();
  const name = payload.name.trim().slice(0, 100);
  const description = payload.description.trim().slice(0, 500);
  const basePrice = Math.round(Number(payload.base_price));
  const imageUrl = payload.image_url.trim().slice(0, 600);
  const variants = sanitizeVariantsConfig(payload.variants);

  if (!categoryId) throw new ApiError('Kategori wajib dipilih.', 400);
  if (name.length < 2) {
    throw new ApiError('Nama menu minimal 2 karakter.', 400);
  }
  if (description.length < 5) {
    throw new ApiError('Deskripsi menu minimal 5 karakter.', 400);
  }
  if (!Number.isFinite(basePrice) || basePrice < 0 || basePrice > 10000000) {
    throw new ApiError('Harga dasar harus >= 0.', 400);
  }
  if (imageUrl && !isValidSafeHttpUrl(imageUrl)) {
    throw new ApiError('URL gambar tidak valid.', 400);
  }

  try {
    const catSnap = await getDoc(doc(db, 'categories', categoryId));
    if (!catSnap.exists()) {
      throw new ApiError('Kategori tidak ditemukan.', 400);
    }
    const categoryName = String(catSnap.data().name || '');

    await updateDoc(doc(db, 'menus', id), {
      category_id: categoryId,
      category_name: categoryName,
      name,
      description,
      base_price: basePrice,
      image_url: imageUrl,
      is_available: Boolean(payload.is_available),
      is_best_seller: Boolean(payload.is_best_seller),
      variants,
      updated_at: serverTimestamp(),
    });

    return {
      id,
      category_id: categoryId,
      category_name: categoryName,
      name,
      description,
      base_price: basePrice,
      image_url: imageUrl,
      is_available: Boolean(payload.is_available),
      is_best_seller: Boolean(payload.is_best_seller),
      variants,
    };
  } catch (err) {
    if (err instanceof ApiError) throw err;
    handleFirestoreError(err, OperationType.UPDATE, `menus/${id}`);
  }
}

export async function toggleAdminMenuStock(
  id: string,
  isAvailable: boolean
): Promise<{ id: string; is_available: boolean }> {
  try {
    await updateDoc(doc(db, 'menus', id), {
      is_available: Boolean(isAvailable),
      updated_at: serverTimestamp(),
    });
    return { id, is_available: Boolean(isAvailable) };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `menus/${id}`);
  }
}

export async function deleteAdminMenu(id: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'menus', id), {
      is_deleted: true,
      is_available: false,
      updated_at: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `menus/${id}`);
  }
}

function mapOrderDoc(
  docSnap: { id: string; data: () => Record<string, unknown> },
  items: OrderItem[] = []
): Order {
  const d = docSnap.data();
  return {
    id: docSnap.id,
    order_code: String(d.order_code || `#${docSnap.id}`),
    customer_name: String(d.customer_name || ''),
    customer_whatsapp: String(d.customer_whatsapp || ''),
    order_type: String(d.order_type) as OrderType,
    table_number: d.table_number ? String(d.table_number) : null,
    payment_method: String(d.payment_method || ''),
    total_amount: Number(d.total_amount || 0),
    item_count: Number(d.item_count ?? items.length),
    status: String(d.status) as OrderStatus,
    created_at: toIsoString(d.created_at),
    items,
  };
}

export async function fetchAdminOrderItems(orderId: string): Promise<OrderItem[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'orders', orderId, 'items'), limit(50))
    );
    return snap.docs.map((itemDoc) => {
      const it = itemDoc.data();
      return {
        id: itemDoc.id,
        order_id: String(it.order_id || orderId),
        menu_id: String(it.menu_id || ''),
        menu_name_snapshot: String(it.menu_name_snapshot || ''),
        selected_variants: (it.selected_variants || {}) as SelectedVariants,
        notes: String(it.notes || ''),
        quantity: Number(it.quantity || 1),
        unit_price: Number(it.unit_price || 0),
        subtotal: Number(it.subtotal || 0),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `orders/${orderId}/items`);
  }
}

export async function fetchAdminOrders(filters?: {
  status?: string;
  date?: string;
}): Promise<Order[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'orders'), orderBy('created_at', 'desc'), limit(100))
    );

    return snap.docs
      .filter((d) => {
        const data = d.data();
        if (
          filters?.status &&
          filters.status !== 'all' &&
          String(data.status) !== filters.status
        ) {
          return false;
        }
        if (
          filters?.date &&
          String(data.created_date_jakarta || '') !== filters.date
        ) {
          return false;
        }
        return true;
      })
      .map((d) => mapOrderDoc(d));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'orders');
  }
}

export async function updateAdminOrderStatus(
  orderId: string,
  nextStatus: OrderStatus
): Promise<Order> {
  try {
    const orderRef = doc(db, 'orders', orderId);
    const trackRef = doc(db, 'order_tracking', orderId);

    const existingSnap = await getDoc(orderRef);
    if (!existingSnap.exists()) {
      throw new ApiError('Pesanan tidak ditemukan.', 404);
    }

    const currentStatus = String(existingSnap.data().status) as OrderStatus;
    const allowed = VALID_ORDER_STATUS_TRANSITIONS[currentStatus] || [];
    if (!allowed.includes(nextStatus)) {
      throw new ApiError(
        `Perubahan status dari "${currentStatus}" ke "${nextStatus}" tidak diizinkan.`,
        400
      );
    }

    const batch = writeBatch(db);
    batch.update(orderRef, { status: nextStatus, updated_at: serverTimestamp() });
    batch.update(trackRef, { status: nextStatus, updated_at: serverTimestamp() });
    await batch.commit();

    const items = await fetchAdminOrderItems(orderId);
    const updatedSnap = await getDoc(orderRef);
    return mapOrderDoc(
      { id: updatedSnap.id, data: () => updatedSnap.data() || {} },
      items
    );
  } catch (err) {
    if (err instanceof ApiError) throw err;
    handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function fetchAdminStats(): Promise<AdminDashboardStats> {
  try {
    const { isoDate } = getJakartaDateParts(new Date());
    const snap = await getDocs(
      query(collection(db, 'orders'), orderBy('created_at', 'desc'), limit(80))
    );

    let todayRevenue = 0;
    let todayOrderCount = 0;
    let activeOrderCount = 0;

    const allOrders = snap.docs.map((d) => {
      const data = d.data();
      const status = String(data.status) as OrderStatus;
      const dateStr = String(data.created_date_jakarta || '');

      if (dateStr === isoDate) {
        todayOrderCount += 1;
        if (
          status === 'completed' ||
          status === 'processing' ||
          status === 'ready'
        ) {
          todayRevenue += Number(data.total_amount || 0);
        }
      }
      if (status === 'pending' || status === 'processing' || status === 'ready') {
        activeOrderCount += 1;
      }

      return mapOrderDoc(d);
    });

    // Compute best-selling item from up to 12 recent non-cancelled orders (bounded read)
    const sampleForBestSeller = allOrders
      .filter((o) => o.status !== 'cancelled')
      .slice(0, 12);
    const itemLists = await Promise.all(
      sampleForBestSeller.map((o) => fetchAdminOrderItems(o.id))
    );
    const qtyByMenu = new Map<string, number>();
    for (const list of itemLists) {
      for (const it of list) {
        qtyByMenu.set(
          it.menu_name_snapshot,
          (qtyByMenu.get(it.menu_name_snapshot) || 0) + it.quantity
        );
      }
    }

    let bestSellingMenu: { name: string; totalQty: number } | null = null;
    for (const [name, totalQty] of qtyByMenu.entries()) {
      if (!bestSellingMenu || totalQty > bestSellingMenu.totalQty) {
        bestSellingMenu = { name, totalQty };
      }
    }

    const recentOrders = [...allOrders]
      .sort((a, b) => {
        const aActive =
          a.status === 'pending' || a.status === 'processing' || a.status === 'ready'
            ? 0
            : 1;
        const bActive =
          b.status === 'pending' || b.status === 'processing' || b.status === 'ready'
            ? 0
            : 1;
        if (aActive !== bActive) return aActive - bActive;
        return b.created_at.localeCompare(a.created_at);
      })
      .slice(0, 6);

    return {
      todayRevenue,
      todayOrderCount,
      activeOrderCount,
      bestSellingMenu,
      recentOrders,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'orders');
  }
}
