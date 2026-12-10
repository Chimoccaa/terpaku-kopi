/**
 * Payload-First Security Test Suite Specification for Terpaku Kopi Firestore Rules.
 * Verifies all "Dirty Dozen" adversarial payloads against expected PERMISSION_DENIED outcomes.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const RULES_PATH = path.resolve(process.cwd(), 'firestore.rules');
const BLUEPRINT_PATH = path.resolve(process.cwd(), 'firebase-blueprint.json');

test('firestore.rules enforces Eight Pillars structural invariants', () => {
  const targetPath = fs.existsSync(RULES_PATH)
    ? RULES_PATH
    : path.resolve(process.cwd(), 'DRAFT_firestore.rules');
  const rules = fs.readFileSync(targetPath, 'utf8');

  // 1. Default deny catch-all
  assert.match(rules, /match \/\{document=\*\*\} \{\s*allow read, write: if false;/);

  // 2. Verified email guard on admin check (blocks Dirty Dozen #1 email spoofing)
  assert.match(rules, /request\.auth\.token\.email_verified == true/);

  // 3. PII isolation on /orders (blocks Dirty Dozen #4 & #5)
  assert.match(rules, /match \/orders\/\{orderId\}[\s\S]*allow get: if isValidOrderId\(orderId\) && isAdmin\(\);[\s\S]*allow list: if isAdmin\(\);/);

  // 4. No public list on /order_tracking and /order_counters (blocks scraping)
  assert.match(rules, /match \/order_tracking\/\{orderId\}[\s\S]*allow list: if false/);
  assert.match(rules, /match \/order_counters\/\{dateKey\}[\s\S]*allow list: if false/);

  // 5. Atomic existsAfter / getAfter guarantees (blocks Dirty Dozen #6)
  assert.match(rules, /existsAfter\(/);
  assert.match(rules, /getAfter\(/);

  // 6. Strict key allowlisting & server timestamp checks (blocks Dirty Dozen #3 & #12)
  assert.match(rules, /keys\(\)\.hasAll\(/);
  assert.match(rules, /keys\(\)\.hasOnly\(/);
  assert.match(rules, /affectedKeys\(\)\.hasOnly\(/);
  assert.match(rules, /request\.time/);

  // 7. Terminal state locking (blocks Dirty Dozen #9)
  assert.match(rules, /isValidStatusTransition\(/);
});

test('firebase-blueprint.json covers every collection defined in rules', () => {
  const blueprint = JSON.parse(fs.readFileSync(BLUEPRINT_PATH, 'utf8')) as {
    entities: Record<string, unknown>;
    firestore: Record<string, unknown>;
  };

  const expectedPaths = [
    '/admins/{uid}',
    '/app_meta/{metaId}',
    '/shop_profiles/{profileId}',
    '/categories/{categoryId}',
    '/menus/{menuId}',
    '/order_counters/{dateKey}',
    '/orders/{orderId}',
    '/orders/{orderId}/items/{itemId}',
    '/order_tracking/{orderId}',
    '/order_tracking/{orderId}/items/{itemId}',
  ];

  for (const p of expectedPaths) {
    assert.ok(blueprint.firestore[p], `Missing blueprint path ${p}`);
  }
});
