# NOVAAI MARKET Seller Dashboard — Read-only Production Schema Audit

**Date:** 10 December 2026  
**Production project:** `nxplffvklkopwfjaqexo`  
**Repository branch:** `seller-dashboard-analytics-plan`  
**Scope:** Read-only inspection only. No production SQL, migrations, frontend files, data, or deployment were changed.

## Executive result

The live production database already contains some foundations that the earlier design plan treated as proposed:

- Seller stores and marketplace-specific seller permissions exist.
- Store likes and follows tables exist and are protected by RLS.
- The aggregate `get_seller_store_engagement(uuid)` function exists.
- Advertising campaigns, banner payment records, advertiser enquiries, ad share events, ad visit events, and ad metric events exist.

However, the production database does **not** yet expose the complete seller-facing dashboard/analytics system described in the implementation plan. In particular, no product-level share event table, general store/product view event table, seller-owned customer enquiry inbox, or seller verification review table was found in the inspected schemas.

## 1. Seller identity and marketplace authorization

Production has:

- `public.seller_stores`: one store per user, store name/slug, status, primary marketplace and branding/contact fields.
- `public.seller_marketplace_permissions`: separate approval status per marketplace.
- `public.Products`: seller-owned product records with `seller_id`, category and listing status.
- Admin authorization via `public.novaai_admins` and `public.is_novaai_admin()`.

The Products RLS policies enforce seller ownership, approved store status, and an approved marketplace permission that matches the product category. This is a sound authorization boundary to preserve for dashboard queries.

**Design rule:** every seller-facing aggregate must be filtered by the authenticated seller and the relevant approved marketplace. Never accept an arbitrary seller ID from browser input as the authority for access.

## 2. Store likes and followers — already live in production

Production contains:

- `public.seller_store_likes(store_user_id, customer_id, created_at)`
- `public.seller_store_follows(store_user_id, customer_id, created_at)`
- `public.get_seller_store_engagement(p_store_user_id)`

The migration history includes `20261116153448 add_store_likes_and_follows`. The tables have RLS enabled. The inspected policies allow customers to read/delete their own engagement rows and insert only their own like/follow against an approved store; direct table access does not reveal other customers' rows.

The RPC returns aggregate likes/followers counts and the caller's own liked/following flags. It is declared SECURITY DEFINER and in the public schema, so before expanding its use we must verify its effective EXECUTE grants, function body, role behavior and approval helper. Do not create duplicate likes/follows tables or rerun the older candidate migration.

The repository's old review document says the migration was only proposed and not executed. That documentation is now stale relative to the live production migration history and must be corrected in a separate documentation update.

## 3. Advertising and promotion foundations — already live, but admin-facing

Production contains:

- `public.novaai_ad_campaigns` with board slots, creative, destination, campaign status, start/end dates, impression_count and click_count.
- `public.novaai_banner_payments` with user_id, placement, duration, amount, payment status, campaign payload and payment verification/activation fields.
- Admin RPCs for listing, saving, reviewing and deleting campaigns.
- `private.novaai_ad_metric_events`, `private.novaai_ad_share_events`, and `private.novaai_ad_visit_events`.

The current campaign RLS policies permit public reads of active campaigns and admin-only campaign management. The payment workflow includes admin approval and verified-payment checks for paid campaigns.

**Implication:** do not build a parallel ad system or let sellers write directly to `novaai_ad_campaigns`. A seller promotions workflow needs a separately authorized seller submission/management path that creates a pending request/payment lifecycle and preserves current admin approval, verified payment, board eligibility, rotation and expiry rules.

Existing ad share/visit analytics are campaign-level events. They are not product share analytics and must remain separate.

## 4. Customer enquiries — current table is not a buyer enquiry inbox

Production contains `public.novaai_advertiser_enquiries`, which records external business/advertiser enquiries and is admin-managed. It is not a table of buyers enquiring about a seller's product.

No seller-owned product/customer enquiry table was found in the inspected public/private schema names. The current marketplace contact model (direct WhatsApp/phone) cannot reveal the contents or outcomes of off-platform conversations.

**Implication:** either keep reporting accurately named contact-button/WhatsApp click events, or design a new on-platform enquiry workflow with seller ownership, customer privacy, RLS and clear status handling. Do not reuse advertiser enquiries for buyer enquiries.

## 5. Product and store views / product shares

The inspected schemas contain advertisement view/visit events, ad metric events and ad share events. No general product-detail view event or product share-action event table was found.

The retail frontend already has product share buttons with product ID, marketplace, source location and canonical product URL data attributes. This is a useful event source, but an event must only be recorded after the user intentionally invokes the native share sheet or copy-link fallback. A card render or product view must not be counted as a share.

**Implication:** create a distinct product-share event design, not a reinterpretation of advertisement share events. Store and product views also need explicit event definitions and anti-duplication/rate-limit rules. A share action is not proof of delivery, a unique recipient, a visit or a sale.

## 6. Verified sellers

The inspected seller approval model has `seller_stores.status` and marketplace permission statuses. No separate seller identity/business verification table was found in the inspected schemas.

**Implication:** seller application approval is not a verified badge. Add a distinct admin-reviewed verification workflow only after defining what evidence is collected, why it is needed, who can access it, retention/deletion, expiry/review and badge display rules.

## 7. Staging environment limitation

The staging project `ywuiwvzzllwzpflfopzr` returned a database-accessibility error during the table inventory request. Its schema was therefore not verified. Do not assume staging matches production. Retry staging inspection when it is available, before using it for migration testing.

## 8. Recommended next implementation sequence

1. Reconcile repository documentation with the actual production migration history, especially the likes/follows migration status.
2. Inspect the full definitions and effective grants for `get_seller_store_engagement`, its private approval helper, and the existing ad event RPCs. Verify no unintended public execution or data disclosure.
3. Read the existing seller portal's full authorization and rendering flow; add a read-only dashboard shell only after the data access contract is finalized.
4. Design a separate product/store analytics event model: store view, product detail view, product share action. Include event IDs, seller/product ownership derived server-side, timestamps, marketplace/source labels, retention and rate limiting.
5. Decide whether buyer enquiries remain off-platform or become a true on-platform enquiry feature.
6. Design seller promotion requests around the existing payment/admin approval workflow; do not grant direct campaign table writes.
7. Design verification separately from store approval.
8. Test in staging with anonymous, customer, seller A, seller B, pending seller and admin roles before any production migration.

## 9. Changes made

- A GitHub development branch was created for this work.
- The seller dashboard implementation plan was committed to that branch.
- This read-only audit is being added to the same branch.
- No Supabase data or schema was changed.
- No production website files or deployments were changed.

**Audit conclusion:** proceed with a carefully staged design and frontend shell, but do not apply new production SQL yet. Several foundations already exist and must be reused; product-level analytics, buyer enquiries, seller promotions access and seller verification still require distinct designs and security review.
