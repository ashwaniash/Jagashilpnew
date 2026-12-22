# Jagashilp Firebase Security Specification

## Data Invariants
1. Customer PII (`users/{userId}/private/info`) is strictly readable and writable only by the owning verified Firebase user (`request.auth.uid == userId`).
2. Saved addresses (`users/{userId}/addresses/{addressId}`) must have `customerId == userId == request.auth.uid` and a valid 6-digit Indian pincode.
3. Wishlists (`wishlists/{userId}`) are bounded to at most 100 string product IDs and readable/writable only by the owner.
4. Orders (`orders/{orderId}`) must be created with `customerId == request.auth.uid`, `orderStatus == 'new'`, `paymentStatus == 'pending'`, and non-negative totals. Owners can read/list only their own orders (`resource.data.customerId == request.auth.uid`). Terminal orders (`delivered`, `cancelled`) cannot be modified by non-admins.
5. Support tickets (`supportTickets/{ticketId}`) must be created with `customerId == request.auth.uid`, `status == 'open'`, and empty/absent `adminReply`. Owners cannot overwrite `adminReply` or resolve/escalate tickets directly.
6. Product reviews (`productReviews/{reviewId}`) are publicly readable; creation requires a verified signed-in user with `authorId == request.auth.uid`, integer `rating` between 1 and 5, and `helpfulCount == 0`.
7. Admin records (`admins/{userId}`) are strictly read/write locked from client SDKs.
8. All timestamps (`createdAt`, `updatedAt`) are strictly verified against `request.time`.

## Dirty Dozen Adversarial Payloads (all MUST return PERMISSION_DENIED)
1. **Identity Spoofing on Address Create:** User A writes `/users/userA/addresses/a1` with `{ customerId: "userB", ... }`.
2. **Cross-User PII Read:** User A attempts `get` on `/users/userB/private/info`.
3. **Blanket Order List Scraping:** User A runs `getDocs(collection(db, "orders"))` without `where("customerId", "==", userA.uid)`.
4. **Shadow Field Injection on Profile:** User A writes `/users/userA/private/info` with extra ghost field `isAdmin: true`.
5. **Unverified Email Admin Spoof:** User with `email: "jagashilpsupport@gmail.com"` and `email_verified: false` tries to read another user's order.
6. **Status Shortcutting on Order Create:** User A creates an order with `orderStatus: "delivered"` or `paymentStatus: "paid"`.
7. **Terminal State Mutation:** User A updates an order already in `delivered` state.
8. **Admin Reply Tampering:** User A updates their ticket with `affectedKeys: ["adminReply"]`.
9. **Resource Poisoning via Oversized ID:** User A attempts to create `/orders/` with a 500-character ID containing invalid symbols.
10. **Invalid Rating Type on Review:** User A submits a review with `rating: 10` or `rating: "five"`.
11. **Timestamp Forgery:** User A creates a ticket with client-supplied `createdAt: 2020-01-01`.
12. **Unbounded Wishlist Array:** User A writes `/wishlists/userA` with 150 items in `productIds`.
