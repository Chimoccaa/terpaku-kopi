import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCartKey,
  computeUnitPrice,
  DEFAULT_DRINK_VARIANTS,
  DEFAULT_PASTRY_VARIANTS,
  formatOrderCode,
  formatRupiah,
  formatVariantSummary,
  getSizeOptionPricing,
  isShopOpenNow,
  isValidSafeHttpUrl,
  normalizeOrderCode,
  normalizeSelectedVariants,
  sanitizeNotes,
} from './pricing.ts';

test('computeUnitPrice adds size delta accurately and ignores unknown sizes', () => {
  assert.equal(
    computeUnitPrice(26000, DEFAULT_DRINK_VARIANTS, {
      temperature: 'Ice',
      size: 'Regular',
      sugar_level: 'Normal',
    }),
    26000
  );
  assert.equal(
    computeUnitPrice(26000, DEFAULT_DRINK_VARIANTS, {
      temperature: 'Ice',
      size: 'Large',
      sugar_level: 'Less',
    }),
    31000
  );
  assert.equal(
    computeUnitPrice(28000, DEFAULT_PASTRY_VARIANTS, { size: 'Large' }),
    28000
  );
});

test('getSizeOptionPricing returns Regular base price when price_delta is 0 and total + upsize delta when positive', () => {
  assert.deepEqual(getSizeOptionPricing(28000, { price_delta: 0 }), {
    totalPrice: 28000,
    upsizeDelta: 0,
  });
  assert.deepEqual(getSizeOptionPricing(28000, { price_delta: 5000 }), {
    totalPrice: 33000,
    upsizeDelta: 5000,
  });
  assert.deepEqual(getSizeOptionPricing(28000, { price_delta: -1000 }), {
    totalPrice: 28000,
    upsizeDelta: 0,
  });
});

test('normalizeSelectedVariants fills safe defaults and strips invalid selections', () => {
  const normalized = normalizeSelectedVariants(DEFAULT_DRINK_VARIANTS, {
    temperature: 'InvalidTemp',
    size: 'Large',
  });
  assert.deepEqual(normalized, {
    temperature: 'Hot',
    size: 'Large',
    sugar_level: 'Normal',
  });
});

test('formatVariantSummary and buildCartKey distinguish different customizations', () => {
  const key1 = buildCartKey(
    'menu-1',
    { temperature: 'Ice', size: 'Large', sugar_level: 'Less' },
    'extra ice'
  );
  const key2 = buildCartKey(
    'menu-1',
    { temperature: 'Hot', size: 'Large', sugar_level: 'Less' },
    'extra ice'
  );
  assert.notEqual(key1, key2);
  assert.equal(
    formatVariantSummary({ temperature: 'Ice', size: 'Large', sugar_level: 'Less' }),
    'Ice · Large · Less Sugar'
  );
});

test('formatOrderCode and normalizeOrderCode produce standard #ORD-YYYYMMDD-XXX codes', () => {
  const sampleDate = new Date('2026-12-09T10:00:00');
  assert.equal(formatOrderCode(sampleDate, 1), '#ORD-20261209-001');
  assert.equal(formatOrderCode(sampleDate, 42), '#ORD-20261209-042');
  assert.equal(normalizeOrderCode('ord-20261209-001'), '#ORD-20261209-001');
  assert.equal(normalizeOrderCode('#ORD-20261209-001'), '#ORD-20261209-001');
});

test('isShopOpenNow detects open and closed hours correctly', () => {
  const morning = new Date('2026-12-09T09:30:00');
  const lateNight = new Date('2026-12-09T23:15:00');
  assert.equal(isShopOpenNow('08:00 - 22:00', morning), true);
  assert.equal(isShopOpenNow('08:00 - 22:00', lateNight), false);
});

test('sanitizeNotes truncates at 100 chars and isValidSafeHttpUrl blocks javascript:', () => {
  const longNote = 'a'.repeat(150);
  assert.equal(sanitizeNotes(longNote).length, 100);
  assert.equal(isValidSafeHttpUrl('https://maps.google.com/?q=terpaku'), true);
  assert.equal(isValidSafeHttpUrl('/src/assets/images/hero.jpg'), true);
  assert.equal(isValidSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(formatRupiah(28000).includes('28.000'), true);
});
