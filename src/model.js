// Plain data and business rules. The demo store executes each command atomically.
export const normalCode = (value) =>
  String(value).toUpperCase().replace(/[\s-]/g, "");
export const displayCode = (code) => code.match(/.{1,4}/g).join("-");
const key = () => crypto.randomUUID();
const newCode = () => key().replaceAll("-", "").slice(0, 12).toUpperCase();
export const rand = (cents) =>
  new Intl.NumberFormat("en-ZA", {
    style: "currency",
    currency: "ZAR",
    minimumFractionDigits: cents % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(cents / 100);
export function cents(value) {
  const input = String(value ?? "")
    .trim()
    .replace(",", ".");
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(input))
    throw Error("Enter a valid rand amount, such as 65.50.");
  return Math.round(Number(input) * 100);
}
function text(value, max, label) {
  const trimmed = String(value ?? "").trim();
  if (!trimmed || trimmed.length > max)
    throw Error("Enter " + label + " (up to " + max + " characters).");
  return trimmed;
}
function programme(input) {
  const target = Number(input.target);
  if (!Number.isInteger(target) || target < 2 || target > 20)
    throw Error("Choose 2 to 20 stamps.");
  const minCents = input.minCents;
  if (!Number.isSafeInteger(minCents) || minCents < 0)
    throw Error("Enter a valid minimum spend.");
  return { target, minCents, reward: text(input.reward, 70, "a reward") };
}
export function createShop(state, input) {
  const name = text(input.name, 55, "a business name");
  const slug = String(input.slug).trim().toLowerCase();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 48)
    throw Error("Use a short business link with letters, numbers and hyphens.");
  if (state.shops.some((s) => s.slug === slug))
    throw Error("That business link is already taken.");
  if (!/^#[0-9a-f]{6}$/i.test(input.colour))
    throw Error("Choose a valid card colour.");
  const shop = {
    id: key(),
    slug,
    name,
    colour: input.colour,
    logo: input.logo || "",
    rules: programme(input),
    staff: [{ id: key(), name: "Demo cashier", active: true }],
  };
  state.shops.push(shop);
  return shop;
}
export function addStaff(state, shopId, name) {
  const shop = state.shops.find((s) => s.id === shopId);
  if (!shop) throw Error("Business not found.");
  const member = {
    id: key(),
    name: text(name, 40, "a staff name"),
    active: true,
  };
  shop.staff.push(member);
  return member;
}
export function setStaffActive(state, shopId, staffId, active) {
  const member = state.shops
    .find((s) => s.id === shopId)
    ?.staff.find((s) => s.id === staffId);
  if (!member) throw Error("Staff member not found in this business.");
  member.active = active;
}
export function editRules(state, shopId, input) {
  const shop = state.shops.find((s) => s.id === shopId);
  if (!shop) throw Error("Business not found.");
  shop.rules = programme(input);
}
export function join(state, shopId, name, wallet = true) {
  const shop = state.shops.find((s) => s.id === shopId);
  if (!shop) throw Error("Business not found.");
  if (wallet && state.wallet[shopId])
    return findCard(state, shopId, state.wallet[shopId]);
  const label = text(name, 40, "a display name");
  let code;
  do {
    code = newCode();
  } while (state.cards.some((card) => card.code === code));
  const card = {
    shopId,
    code,
    name: label,
    rules: { ...shop.rules },
    balance: 0,
    joined: Date.now(),
  };
  state.cards.push(card);
  if (wallet) state.wallet[shopId] = code;
  return card;
}
export function findCard(state, shopId, raw) {
  const card = state.cards.find(
    (c) => c.shopId === shopId && c.code === normalCode(raw),
  );
  if (!card)
    throw Error(
      "Card not found for this business. Check the code or switch business.",
    );
  return card;
}
export function record(
  state,
  { shopId, code, type, amount, operation, staffId, at = Date.now() },
) {
  const card = findCard(state, shopId, code);
  const staff = state.shops
    .find((s) => s.id === shopId)
    ?.staff.find((s) => s.id === staffId && s.active);
  if (!staff) throw Error("Select an active cashier from this business.");
  if (!operation || !["stamp", "redeem"].includes(type))
    throw Error("Invalid checkout action.");
  const previous = state.events.find(
    (e) => e.shopId === shopId && e.operation === operation,
  );
  if (previous) {
    if (
      previous.code !== card.code ||
      previous.type !== type ||
      previous.amount !== amount ||
      previous.staffId !== staffId
    )
      throw Error("This action reference has already been used.");
    return previous;
  }
  if (type === "stamp") {
    if (!Number.isSafeInteger(amount) || amount < card.rules.minCents)
      throw Error("This purchase does not qualify for a stamp.");
    card.balance += 1;
  } else {
    if (card.balance < card.rules.target)
      throw Error("More stamps are needed to redeem this reward.");
    card.balance -= card.rules.target;
  }
  const event = {
    shopId,
    code: card.code,
    type,
    amount,
    staff: staff.name,
    staffId,
    at,
    operation,
    balance: card.balance,
  };
  state.events.push(event);
  return event;
}
export function seed() {
  const state = { version: 1, shops: [], cards: [], events: [], wallet: {} };
  const examples = [
    [
      "Juniper Coffee",
      "juniper-coffee",
      "#21544B",
      "A coffee on the house",
      6,
      0,
    ],
    [
      "Sunday Goods",
      "sunday-goods",
      "#404974",
      "R50 off your next purchase",
      5,
      10000,
    ],
  ];
  for (const [name, slug, colour, reward, target, minCents] of examples) {
    const shop = createShop(state, {
      name,
      slug,
      colour,
      reward,
      target,
      minCents,
    });
    for (const [i, person] of ["Sam", "Alex", "Jo"].entries()) {
      const card = join(state, shop.id, person, false);
      const count = [target - 1, 2, target][i];
      for (let n = 0; n < count; n++)
        record(state, {
          shopId: shop.id,
          code: card.code,
          type: "stamp",
          amount: minCents,
          operation: key(),
          staffId: shop.staff[0].id,
          at: Date.now() - (count - n) * 86400000 - i * 3600000,
        });
    }
  }
  return state;
}
