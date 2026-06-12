# Firebase Security Specification (TDD)

## 1. Data Invariants
- **Users**:
  - Every user document MUST have a unique ID that matches the document path ID.
  - A user cannot modify another user's profile.
  - Sensitive information (`email`, `uid`) cannot be altered post-creation.
- **Products**:
  - Every product listing MUST have a valid title, price, and seller_uid.
  - Product price must be greater than or equal to zero.
  - Non-owners cannot update product details, except incrementing the public views or likes fields.
- **Messages**:
  - A message MUST have a valid sender_uid and receiver_uid.
  - Only the message sender or recipient is permitted to read comments or chats.
  - Only the sender can create a message room or send messages under their identity.

---

## 2. The "Dirty Dozen" Threat Payloads

### Identity Spoofing & Privilege Escalation
1. **Payload 1: Register User with Different UID**
   Attempts to create a `/users/attacker` document with a payload where `uid` is set to `"victim"`.
2. **Payload 2: Alter Email Post-Registration**
   Attempts to update `/users/alice` changing the `email` from `alice@gmail.com` to `malicious@gmail.com`.
3. **Payload 3: Self-Assigned Star Rating**
   Attempts to update `/users/attacker` field `rating` directly to `5.0` or increase it arbitrarily.

### Product Collection Exploitation
4. **Payload 4: Post Product as Someone Else**
   Attempts to create a product document on `/products/prod_123` setting `seller_uid` mismatching the authenticated client.
5. **Payload 5: Price Poisoning**
   Attempts to create a product list with a price like `-100` or a very large string data block to crash computation.
6. **Payload 6: Unauthorized Information Modification**
   Authenticated attacker tries to modify the `title` or `price` of a listing where `seller_uid` belongs to `victim`.
7. **Payload 7: State Lock Bypass**
   A user tries to list or update a product's status to a disallowed enum value or terminal type unsafely.

### Conversation & Chat Exploitation
8. **Payload 8: Identity-Theft Messages**
   Attacker tries to POST a message where `sender_uid` is assigned to a target `victim`.
9. **Payload 9: Chat Eavesdropping**
   A logged-in third-party user who is neither sender nor receiver tries to fetch/listen to a private document in `/messages`.
10. **Payload 10: Unauthorized Message Read Confirmation**
    Recipient or seller attempts to modify a message's entire content body instead of only updating `is_read`.

### Denial of Wallet & ID Poisoning
11. **Payload 11: 1MB Giant Path Variable Attack**
    Attacker tries to make a single document target write using a 1MB junk string ID to trigger index-building billing.
12. **Payload 12: Anonymous Write Access**
    Unauthenticated guest tries to bypass custom auth controls and create database records or listings.

---

## 3. Test Runner
We use a complete configuration simulation (`firestore.rules.test.ts` or local emulator) to assert that all 12 payloads return `PERMISSION_DENIED` and are blocked at the Master Gate.
