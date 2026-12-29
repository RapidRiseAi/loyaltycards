# loyaltycards
online loyalty cards system

## Rapid Rise AI Loyalty

A working, browser-local prototype of a shared loyalty platform. One app can onboard several businesses with different stamp targets, minimum purchase amounts, branding and rewards. It runs without cloud credentials.

### Run it

Use Node.js 22.12 or later.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. To check the production bundle, run `npm test`, `npm run build` and `npm run preview`.

### Try a complete checkout

1. Pick **Juniper Coffee** or **Sunday Goods** in the business selector. The sample programmes and transactions are fictional.
2. Open **Customer view**, join with a nickname and keep the card tab open. Copy its member code. On the overview, **Counter sign** displays the separate public join QR and a printable sign.
3. Open **Checkout** for the same business in a second tab of the same browser. Enter the code or use the camera. The manual lookup works if camera access is unavailable. The camera requires localhost or HTTPS.
4. Add a stamp after a qualifying purchase. The card tab updates. **Try a demo card** also offers seeded cards close to their reward threshold. Redeeming uses exactly one reward’s worth of stamps.
5. Use **+ Business** to onboard another business, upload a logo and choose reward terms. **Programme** changes terms for newly issued cards and manages the simulated staff roster. Existing cards retain their original terms and balances.

### How the prototype works

The frontend is a static Vite app. The domain rules live in `src/model.js`. The IndexedDB adapter in `src/store.js` saves changes across refreshes and serialises checkout commands across tabs. Each ledger entry records the business, member card, cashier, operation ID and resulting balance. Retrying the same operation ID is idempotent.

All roles in this build are demonstrable from one browser. The cashier selector is a **simulation**. Local checks exercise the intended behaviour but do not authenticate staff or protect production data. A different browser or device has its own demo workspace. Clearing site data removes the local cards and transactions. Use fictional information.

### Supabase and Cloudflare handoff

- **Data model.** Use businesses, staff memberships, versioned programmes, member cards, and a stamp/redemption ledger. Scope memberships and ledger rows by business. A card keeps its programme version. Keep the business slug stable for printed signs.
- **Authentication and access.** Replace the demo role selector with real admin, owner, cashier and cardholder sessions. Authorise each role against its business and enable database row-level policies. Limit join pages to public branding and programme terms. Member QR codes are identifiers presented to staff. They must not grant ownership or card recovery.
- **Checkout writes.** Move award and redemption rules into an authorised backend operation. Verify active staff membership, merchant/card match and reward eligibility, then change the balance and append the audit entry in one database transaction. Use a unique business/operation ID for retries and lock the card row for concurrent checkouts. Never trust an amount entered by the customer.
- **Client adapter.** Replace browser-local reads/writes with scoped queries and named backend actions. Do not ship an entire production workspace to the client. Subscribe or refresh only the customer card or merchant view in use.
- **Account recovery.** Add verified member recovery and staff invitations using a configured email sender. The current build reopens a member’s card on the original browser only.
- **Hosting.** Cloudflare Pages can build with `npm run build` and serve `dist`. The app uses hash routes, so static navigation needs no server-side URL rewriting. Configure the final HTTPS domain before printing real counter signs. Supabase provisioning and hosting are deferred. Before using live balances, test tenant isolation, revoked staff, purchase retries, simultaneous redemptions, backup restoration and the camera on target phones.
