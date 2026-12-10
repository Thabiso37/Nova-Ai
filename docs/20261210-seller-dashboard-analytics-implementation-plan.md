# NOVAAI MARKET — Seller Dashboard & Store Analytics Implementation Plan

**Status:** Design specification only — no production code, database objects, or deployment changed.  
**Repository:** `Thabiso37/Nova-Ai`  
**Scope:** Existing seller portal and retail marketplace only. NOVAAI MALLS is explicitly out of scope.

## 1. Product structure

Keep one seller account and the existing marketplace-specific approval/permission model. Extend the current seller portal; do not create a second seller login or bypass seller approvals.

The portal should expose five distinct areas:

1. **Dashboard** — overview cards and shortcuts to the seller's existing listings and tools.
2. **Store Analytics** — read-only reporting of store and product performance.
3. **Customer Enquiries** — the seller's enquiry inbox and status workflow.
4. **Store Promotions** — seller-facing view and management of eligible paid advertising campaigns.
5. **Seller Verification** — application/status information for the separate verification review.

Analytics is a reporting area. It must not become the place where sellers edit listings, reply to enquiries, buy promotions, or approve themselves.

## 2. Dashboard overview

Show real values only after their underlying event sources are implemented and tested. Suggested overview cards:

- Active / pending / rejected listings (from the seller's own approved marketplace scope).
- Store views for the selected period.
- Product views for the selected period.
- Followers and likes, when the existing engagement migration is reconciled and approved.
- Product share actions.
- New and open enquiries, once an enquiry workflow exists.
- Active promotions and their recorded delivery results, once promotion tracking exists.
- Verification status: Not applied / Pending review / Verified / Rejected / Expired, according to an admin-controlled status.

Use explicit empty states such as “Analytics will appear once tracking is enabled.” Never display sample figures as if they were live.

## 3. Analytics definitions

Provide a default date range (last 30 days) and allow 7 days, 30 days, 90 days, and a custom range if practical.

| Metric | Definition | Important limitation |
|---|---|---|
| Store views | Recorded storefront page loads | Not a count of unique people unless a privacy-safe deduplication design is added. |
| Product views | Recorded product-detail opens | Do not count every card render as a product detail view. |
| Likes | Aggregate likes for the seller's store/products, according to the approved schema | Do not expose customer identities. |
| Followers | Aggregate followers for the seller's store | Do not expose follower identities by default. |
| Product share actions | Share-sheet/copy-link actions recorded for a product | A share action does not prove that a recipient received, opened, or bought the item. |
| Most-shared products | Products with the highest recorded share-action count in the selected period | Rank only products in the seller's own scope. |
| Enquiries | Count of enquiries received by the seller | Enquiry contents and customer contact details belong in the Enquiries area, not Analytics. |
| Promotion results | Impressions/clicks/attributed visits actually recorded for a campaign | Do not promise reach or sales; distinguish impressions, clicks and attributed visits. |

The existing `novaai-share-visits.js` file is specifically for attributed advertisement landing-page visits. It is not product-share tracking and must not be repurposed or relabelled as such.

## 4. Product sharing and “most shared”

- Preserve the existing retail share-button behavior and canonical product URL.
- Add a product-share event only at the point the user intentionally invokes a supported share action (native share sheet or copy-link fallback).
- Store a random event ID, product ID, seller/store ID, marketplace, event type, timestamp, and a limited source label (for example product card or detail page).
- Enforce seller/product ownership on the server/database side; never trust a seller ID supplied by the browser.
- Prevent accidental duplicate events from repeated handlers and apply reasonable rate limiting / abuse controls.
- Do not store address-book contacts, recipient details, message contents, or external app identities.
- Label the metric “Share actions” rather than “people who shared” or “shares delivered.”
- If tracking fails, sharing must still work normally.

## 5. Customer Enquiries

The marketplace currently directs buyers to contact sellers directly (including WhatsApp/phone). Do not claim that these off-platform conversations can be tracked.

Before building an enquiry inbox, define an actual on-platform enquiry event or form. A minimal safe record should include the seller/store, listing, customer account reference where available, enquiry text/contact route, timestamps, and a status such as New / Viewed / Responded / Closed. Restrict each seller to their own enquiries; restrict administrators by existing admin authorization. Avoid collecting unnecessary personal data.

If NOVAAI keeps the current WhatsApp/direct-contact model, analytics may show only explicitly recorded enquiry-button or WhatsApp-click actions (if added), not messages or completed conversations. Name those metrics accurately, e.g. “Contact button clicks.”

## 6. Store Promotions

Promotions must connect to NOVAAI MARKET's existing advertising inventory and admin-controlled pricing/board rules. Do not create a parallel payment system.

- Seller can view available eligible board placements, prices, duration, campaign status, start/end dates, and recorded results.
- A promotion is not live until payment confirmation and admin/placement eligibility checks succeed.
- Preserve the current once-off advertising model; do not introduce subscriptions, commissions, seller listing fees, escrow, or payouts.
- Enforce campaign expiry and no-repeat/rotation rules in the existing ad-serving system.
- Clearly distinguish pending payment, pending review, scheduled, active, expired, rejected, and refunded/cancelled states where supported.
- Do not expose another seller's campaign or performance data.

## 7. Verified Sellers

Seller marketplace approval and identity/business verification are separate decisions.

- Existing `seller_stores.status='approved'` and marketplace permission approval mean the seller is permitted to list in that marketplace; they do not automatically mean “Verified.”
- Add a public verified badge only after a distinct authorized verification review and explicit status.
- Keep the evidence collection minimal and consistent with the published privacy notice. Do not introduce routine ID-number/document collection without a separate lawful, documented decision.
- Store review status, reviewer, timestamps, expiry/re-check state and an auditable decision reason with appropriate access controls.
- Never allow sellers to set their own verified status from the browser.

## 8. Database and security prerequisites

Before writing or applying migrations:

1. Inspect the live production and staging schemas read-only.
2. Reconcile `docs/sql/20261116-seller-store-likes-followers.sql` with the older `docs/sql/20261115-seller-storefront-branding.sql`; the older candidate may define overlapping engagement objects. Do not apply both blindly.
3. Confirm current seller/product ownership keys, marketplace permission constraints, admin authorization, RLS policies, and existing event/advertisement tables.
4. Design event tables with narrow columns, indexes for seller + event time and product + event time, idempotency keys, retention rules, and RLS.
5. Use server-side functions or trusted database policies for ownership checks and event validation. Never grant broad public insert/select access to analytics tables.
6. Return aggregates only to sellers; do not return customer identities or raw event rows to analytics screens.
7. Test anonymous, authenticated customer, seller A, seller B, pending seller, rejected seller, and admin roles.

No SQL migration should be executed against production as part of this design step.

## 9. Implementation order

**Phase A — Foundation**
- Inspect and reconcile the live schema and existing frontend share implementation.
- Build a no-write, read-only seller dashboard shell behind the existing seller authentication and marketplace authorization.
- Add accurate empty states and period filters.

**Phase B — Event tracking**
- Implement store views, product-detail views, and product share-action tracking.
- Test duplicate handling, failure behavior, ownership, RLS, and mobile share/copy fallbacks.
- Add aggregate-only analytics queries.

**Phase C — Engagement and enquiries**
- Reconcile and test likes/followers before surfacing counts.
- Decide whether NOVAAI will keep direct WhatsApp/phone contact or add an actual on-platform enquiry workflow. Do not imply off-platform messages are visible.

**Phase D — Promotions and verification**
- Integrate promotions with the existing ad and payment lifecycle.
- Implement distinct admin-reviewed verification status and badge rules.

**Phase E — Quality checks**
- Test retail, motors, and property seller scopes separately.
- Verify a seller cannot read another seller's data.
- Verify no marketplace permission is implicitly granted.
- Check Android/mobile layout, empty/loading/error states, date filtering, and accessibility.
- Confirm existing listing creation/editing, seller approval, WhatsApp/phone contact, ad rotation, and expiry still work.

## 10. Acceptance criteria

- Sellers see only their own store/listing aggregates and records.
- Analytics never fabricates numbers or treats a share action as a sale.
- “Most shared” is calculated from actual product share-action events.
- Existing share buttons continue working if analytics tracking is unavailable.
- Enquiry metrics reflect only events NOVAAI actually records.
- Promotion metrics reflect the actual ad lifecycle and distinguish clicks/visits from impressions.
- Marketplace approval never automatically grants a verified badge.
- No seller can change their own verification status or another seller's campaign/listings.
- No new subscription, commission, escrow, payout, or listing fee is introduced.
- NOVAAI MALLS remains untouched.

**Current state:** This document records the careful implementation contract. It does not claim any of these new modules or metrics are live.
