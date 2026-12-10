import type {
  MenuVariantsConfig,
  OrderStatus,
  SelectedVariants,
  VariantSizeOption,
} from './types.ts';

export const DEFAULT_DRINK_VARIANTS: MenuVariantsConfig = {
  temperatures: ['Hot', 'Ice'],
  sizes: [
    { label: 'Regular', price_delta: 0 },
    { label: 'Large', price_delta: 5000 },
  ],
  sugar_levels: ['Normal', 'Less', 'No Sugar'],
};

export const DEFAULT_PASTRY_VARIANTS: MenuVariantsConfig = {
  temperatures: [],
  sizes: [],
  sugar_levels: [],
};

export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  return `Rp ${safe.toLocaleString('id-ID')}`;
}

export function getSizeOptionPricing(
  basePrice: number,
  sizeOption: Pick<VariantSizeOption, 'price_delta'> | undefined
): { totalPrice: number; upsizeDelta: number } {
  const base = Number.isFinite(basePrice) ? Math.max(0, Math.round(basePrice)) : 0;
  const rawDelta = Number(sizeOption?.price_delta ?? 0);
  const upsizeDelta = Number.isFinite(rawDelta)
    ? Math.max(0, Math.round(rawDelta))
    : 0;
  return {
    totalPrice: base + upsizeDelta,
    upsizeDelta,
  };
}

export function computeUnitPrice(
  basePrice: number,
  variantsConfig: MenuVariantsConfig,
  selected: SelectedVariants
): number {
  const base = Number.isFinite(basePrice) ? Math.max(0, Math.round(basePrice)) : 0;
  if (!variantsConfig.sizes || variantsConfig.sizes.length === 0) {
    return base;
  }
  const matchedSize = variantsConfig.sizes.find(
    (s) => s.label.toLowerCase() === (selected.size || '').toLowerCase()
  );
  return getSizeOptionPricing(base, matchedSize).totalPrice;
}

export function normalizeSelectedVariants(
  variantsConfig: MenuVariantsConfig,
  selected: SelectedVariants | undefined
): SelectedVariants {
  const out: SelectedVariants = {};

  if (variantsConfig.temperatures.length > 0) {
    const requested = selected?.temperature;
    const match = variantsConfig.temperatures.find((t) => t === requested);
    out.temperature = match || variantsConfig.temperatures[0];
  }

  if (variantsConfig.sizes.length > 0) {
    const requested = selected?.size;
    const match = variantsConfig.sizes.find((s) => s.label === requested);
    out.size = match ? match.label : variantsConfig.sizes[0].label;
  }

  if (variantsConfig.sugar_levels.length > 0) {
    const requested = selected?.sugar_level;
    const match = variantsConfig.sugar_levels.find((g) => g === requested);
    out.sugar_level = match || variantsConfig.sugar_levels[0];
  }

  return out;
}

export function formatVariantSummary(selected: SelectedVariants): string {
  const parts: string[] = [];
  if (selected.temperature) parts.push(selected.temperature);
  if (selected.size) parts.push(selected.size);
  if (selected.sugar_level)
    parts.push(`${selected.sugar_level} Sugar`.replace(' Sugar Sugar', ' Sugar'));
  return parts.join(' · ');
}

export function buildCartKey(
  menuId: string,
  selected: SelectedVariants,
  notes: string
): string {
  return [
    menuId,
    selected.temperature || '-',
    selected.size || '-',
    selected.sugar_level || '-',
    notes.trim(),
  ].join('|');
}

export function sanitizeNotes(raw: string): string {
  return String(raw || '').trim().slice(0, 100);
}

export function formatOrderCode(date: Date, sequence: number): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const seq = String(Math.max(1, sequence)).padStart(3, '0');
  return `#ORD-${yyyy}${mm}${dd}-${seq}`;
}

export function getJakartaDateParts(date: Date = new Date()): {
  dateKey: string;
  isoDate: string;
} {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const year = parts.find((p) => p.type === 'year')?.value || '2026';
  const month = parts.find((p) => p.type === 'month')?.value || '01';
  const day = parts.find((p) => p.type === 'day')?.value || '01';
  return {
    dateKey: `${year}${month}${day}`,
    isoDate: `${year}-${month}-${day}`,
  };
}

export function normalizeOrderCode(raw: string): string {
  const cleaned = String(raw || '').trim().toUpperCase();
  if (!cleaned) return '';
  return cleaned.startsWith('#') ? cleaned : `#${cleaned}`;
}

export function maskCustomerDisplay(name: string): string {
  const clean = name.trim();
  if (!clean) return 'Pelanggan';
  const parts = clean.split(/\s+/);
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[1].charAt(0).toUpperCase()}.`;
}

export function isShopOpenNow(openHours: string, now: Date = new Date()): boolean {
  const match = openHours.match(/(\d{1,2}):(\d{2})\s*[-–]\s*(\d{1,2}):(\d{2})/);
  if (!match) return true;
  const openMinutes = Number(match[1]) * 60 + Number(match[2]);
  const closeMinutes = Number(match[3]) * 60 + Number(match[4]);
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  if (closeMinutes >= openMinutes) {
    return currentMinutes >= openMinutes && currentMinutes <= closeMinutes;
  }
  return currentMinutes >= openMinutes || currentMinutes <= closeMinutes;
}

export function isValidSafeHttpUrl(raw: string): boolean {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (trimmed.startsWith('/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Menunggu Konfirmasi',
  processing: 'Diproses',
  ready: 'Siap Diambil',
  completed: 'Selesai',
  cancelled: 'Dibatalkan',
};

export const VALID_ORDER_STATUS_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ['processing', 'cancelled'],
  processing: ['ready', 'completed', 'cancelled'],
  ready: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
};
