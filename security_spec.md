# Terpaku Kopi — Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Admin Authority & Email Verification**: Only verified Google-authenticated users matching the bootstrapped admin email (`dimsur0818@gmail.com`) or listed in `/admins/{uid}` (`email_verified == true`) can create, update, or delete store profiles, categories, menus, admin records, or order statuses.
2. **PII Isolation**: Customer phone numbers (`customer_whatsapp`) and full names in `/orders/{orderId}` are strictly restricted to admins (`get`, `list`, `update`). Public order tracking uses `/order_tracking/{orderId}` (no phone PII, `allow list: if false;`, single-document `get` only with valid `ORD-YYYYMMDD-XXX` ID).
3. **Catalog Referential Integrity**: Every menu in `/menus/{menuId}` must reference an existing document in `/categories/{category_id}` (`exists(...)`), and public queries only list non-deleted items (`is_deleted == false`).
4. **Atomic Order & Tracking Sync**: Creating `/orders/{orderId}` requires atomic creation of `/order_tracking/{orderId}` in the same transaction (`existsAfter(...)`), with `status == 'pending'`, monotonic `order_counters/{dateKey}`, and server timestamps (`request.time`).
5. **Terminal State Locking**: Order transitions follow `pending -> processing/cancelled`, `processing -> ready/completed/cancelled`, `ready -> completed/cancelled`. Once `completed` or `cancelled`, `status` cannot change.
6. **Subcollection Master Gate**: Order line items under `/orders/{orderId}/items/{itemId}` and `/order_tracking/{orderId}/items/{itemId}` validate parent status via `getAfter(...)` and referenced menu existence via `exists(...)`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unverified Admin Email Spoof**: Request with `auth.token.email == 'dimsur0818@gmail.com'` and `auth.token.email_verified == false` attempting to write `/menus/espresso-1`.
2. **Self-Assigned Admin Escalation**: Regular signed-in user writing `/admins/{theirUid}` to grant themselves admin role.
3. **Ghost Field / Shadow Update**: Writing `/categories/cat-1` with an extra unauthorized field `is_featured_hack: true`.
4. **PII Order List Scraping**: Unauthenticated or non-admin user issuing a `list` query on `/orders` or `/order_tracking`.
5. **PII Single-Doc Order Read**: Unauthenticated user reading `/orders/ORD-20261210-001` directly instead of `/order_tracking/ORD-20261210-001`.
6. **Orphaned Order Without Tracking Sync**: Creating `/orders/ORD-20261210-099` without creating `/order_tracking/ORD-20261210-099` in the same batch.
7. **Status Bypass on Order Create**: Customer creating `/orders/ORD-20261210-002` with `status: 'completed'` instead of `'pending'`.
8. **Order Tampering After Creation**: Customer updating `total_amount` or `status` on `/orders/ORD-20261210-001`.
9. **Terminal State Reversal**: Admin or user attempting to move an order from `completed` back to `pending`.
10. **Counter Manipulation**: Client attempting to decrement or jump `/order_counters/20261210` from `seq: 5` to `seq: 1` or `seq: 100`.
11. **Oversized ID / Resource Poisoning**: Creating a document with a 500-character ID or invalid characters (`../hack`) or >1000-character `notes`.
12. **Client Timestamp Forgery**: Creating a menu, category, or order with backdated `created_at` instead of `request.time`.
