import test from "node:test";
import assert from "node:assert/strict";
import {
  seed,
  join,
  createShop,
  editRules,
  findCard,
  record,
  setStaffActive,
  addStaff,
  cents,
} from "../src/model.js";

function scenario() {
  const state = seed();
  const [shop, other] = state.shops;
  const card = join(state, shop.id, "New member");
  const act = (overrides = {}) =>
    record(state, {
      shopId: shop.id,
      code: card.code,
      type: "stamp",
      amount: 0,
      staffId: shop.staff[0].id,
      operation: crypto.randomUUID(),
      ...overrides,
    });
  return { state, shop, other, card, act };
}
test("a browser can join once per business and hold independent cards", () => {
  const { state, shop, other, card } = scenario();
  assert.equal(join(state, shop.id, "Member").code, card.code);
  const second = join(state, other.id, "Member");
  assert.notEqual(card.code, second.code);
  assert.throws(() => findCard(state, other.id, card.code), /not found/);
});
test("a repeated operation awards only one stamp", () => {
  const { state, card, act } = scenario();
  const n = state.events.length;
  const first = act({ operation: "same" });
  assert.equal(act({ operation: "same" }), first);
  assert.equal(card.balance, 1);
  assert.equal(state.events.length, n + 1);
  assert.throws(() => act({ operation: "same", amount: 100 }), /already/);
});
test("staff can only operate on their own business while active", () => {
  const { state, shop, other, card, act } = scenario();
  assert.throws(() => act({ shopId: other.id }), /not found/);
  assert.throws(() => act({ staffId: other.staff[0].id }), /active cashier/);
  setStaffActive(state, shop.id, shop.staff[0].id, false);
  assert.throws(() => act(), /active cashier/);
  const staff = addStaff(state, shop.id, "New cashier");
  assert.equal(act({ staffId: staff.id }).staff, "New cashier");
  assert.equal(card.balance, 1);
});
test("minimum spend, programme revisions and pre-existing balances", () => {
  const { state, shop, card, act } = scenario();
  editRules(state, shop.id, {
    target: 3,
    reward: "New reward",
    minCents: 5000,
  });
  act();
  assert.equal(card.rules.target, 6);
  const fresh = join(state, shop.id, "Another member", false);
  assert.equal(fresh.rules.target, 3);
  assert.throws(() => act({ code: fresh.code, amount: 4999 }), /qualify/);
  assert.equal(act({ code: fresh.code, amount: 5000 }).balance, 1);
});
test("redemption subtracts exactly one reward and preserves extra stamps", () => {
  const { card, act } = scenario();
  assert.throws(() => act({ type: "redeem" }), /More stamps/);
  for (let i = 0; i < card.rules.target + 1; i++) act();
  act({ type: "redeem", operation: "claim" });
  act({ type: "redeem", operation: "claim" });
  assert.equal(card.balance, 1);
  assert.throws(() => act({ type: "redeem" }), /More stamps/);
});
test("setup validates duplicate slugs and invalid programme targets", () => {
  const { state, shop } = scenario();
  const form = {
    name: "Demo",
    slug: shop.slug,
    colour: "#234567",
    reward: "One reward",
    target: 5,
    minCents: 0,
  };
  assert.throws(() => createShop(state, form), /taken/);
  assert.throws(
    () => createShop(state, { ...form, slug: "new-shop", target: 0 }),
    /2 to 20/,
  );
  assert.throws(
    () => createShop(state, { ...form, slug: "bad/path" }),
    /hyphens/,
  );
});
test("currency input rejects fractional cents, negative and malformed amounts", () => {
  assert.equal(cents("65,50"), 6550);
  for (const value of ["5.999", "-1", "", "abc"])
    assert.throws(() => cents(value));
});
