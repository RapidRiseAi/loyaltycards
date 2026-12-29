import { displayCode, rand } from "./model.js";

export const e = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (ch) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        ch
      ],
  );
export const joinUrl = (s) =>
  location.origin + location.pathname + "#/join/" + s.slug;
const mark =
  '<span class="brandmark" aria-hidden="true"><i></i><i></i><i></i></span>';
export const brand = mark + "<span>Rapid Rise <b>AI</b></span>";
export const button = (label, href, secondary = false) =>
  `<a class="btn ${secondary ? "secondary" : ""}" href="${href}">${label}</a>`;
function initials(s) {
  return e(
    s.name
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0])
      .join("")
      .toUpperCase(),
  );
}
function logo(s) {
  return s.logo
    ? `<img class="monogram" alt="" src="${e(s.logo)}">`
    : `<span class="monogram">${initials(s)}</span>`;
}
export function shell(body, state, shop, route) {
  const nav = [
    ["overview", "Overview"],
    ["checkout", "Checkout"],
    ["programme", "Programme"],
  ];
  return `<header><div class="navinner"><a class="wordmark" href="#/overview/${shop.slug}">${brand}</a><span class="divider"></span><span class="product">Loyalty</span><span class="demo">Local demo</span></div></header>
  <main><div class="wsbar"><nav aria-label="Workspace">${nav.map(([url, label]) => `<a ${route === url ? 'aria-current="page"' : ""} href="#/${url}/${shop.slug}">${label}</a>`).join("")}</nav>
  <div class="shops"><label class="sr" for="shop">Business</label><select id="shop">${state.shops.map((s) => `<option value="${s.slug}" ${s.id === shop.id ? "selected" : ""}>${e(s.name)}</option>`).join("")}</select>${button("+ Business", "#/new/" + shop.slug, true)}</div></div>${body}</main>
  <footer>Rapid Rise AI Loyalty <span>Demo data is saved in this browser.</span></footer>`;
}
export function customerShell(body) {
  return `<header><div class="navinner"><span class="wordmark">${brand}</span><span class="demo">Local demo</span></div></header><main class="public">${body}</main>`;
}
function contrast(hex) {
  const linear = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722 > 0.179
    ? "#07121d"
    : "#ffffff";
}
export function pass(s, card) {
  const rules = card?.rules || s.rules;
  const balance = card?.balance || 0;
  return `<div class="pass" style="--card:${e(s.colour)};--ink:${contrast(s.colour)}">
    <div class="passhead">${logo(s)}<b>${e(s.name)}</b></div>
    <small>LOYALTY CARD</small><h2>${e(rules.reward)}</h2>
    <div class="stamps" aria-label="${balance} stamps, ${rules.target} needed per reward">${Array.from({ length: rules.target }, (_, i) => `<span class="stamp ${i < balance ? "filled" : ""}">${i < balance ? "✓" : i + 1}</span>`).join("")}</div>
    <div class="passfoot"><strong>${balance} ${balance === 1 ? "stamp" : "stamps"}</strong><span>${balance >= rules.target ? "Reward ready" : rules.target - balance + " to your reward"}</span></div>
  </div>`;
}
export function ruleText(r) {
  return r.minCents
    ? "One stamp per purchase of " + rand(r.minCents) + " or more."
    : "One stamp per paid visit.";
}
export function overview(state, shop) {
  const cards = state.cards.filter((c) => c.shopId === shop.id);
  const events = state.events
    .filter((v) => v.shopId === shop.id)
    .sort((a, b) => b.at - a.at);
  const counts = [
    [cards.length, "Member cards"],
    [events.filter((t) => t.type === "stamp").length, "Stamps awarded"],
    [events.filter((t) => t.type === "redeem").length, "Rewards redeemed"],
  ];
  const names = new Map(cards.map((c) => [c.code, c.name]));
  return `<div class="title"><div><p class="eyebrow">BUSINESS OVERVIEW</p><h1>${e(shop.name)}</h1></div>${button("Open checkout ↗", "#/checkout/" + shop.slug)}</div>
  <div class="columns"><div><section class="stats">${counts.map(([n, label]) => `<div><strong>${n}</strong><span>${label}</span></div>`).join("")}</section>
  <section class="panel"><h2>Recent activity</h2>${
    events.length
      ? `<ul class="activity">${events
          .slice(0, 6)
          .map(
            (t) =>
              `<li><i class="dot">${t.type === "stamp" ? "+" : "✓"}</i><div><b>${e(names.get(t.code))}</b><small>${t.type === "stamp" ? "Stamp awarded" : "Reward redeemed"} · ${e(t.staff)}</small></div><time>${e(new Date(t.at).toLocaleDateString("en-ZA", { day: "numeric", month: "short" }))}</time></li>`,
          )
          .join("")}</ul>`
      : '<p class="muted">Activity appears here after the first stamp.</p>'
  }</section></div>
  <aside class="panel"><p class="eyebrow">YOUR PROGRAMME</p>${pass(shop)}<p>${e(ruleText(shop.rules))} Earn the reward after ${shop.rules.target} stamps.</p>
  <div class="actions">${button("Customer view", "#/join/" + shop.slug, true)}${button("Counter sign", "#/sign/" + shop.slug, true)}</div></aside></div>`;
}
const field = (label, input) => `<label>${label}${input}</label>`;
function rulesFields(r = { target: 6, reward: "", minCents: 0 }) {
  return (
    field(
      "Reward",
      `<input name="reward" required maxlength="70" value="${e(r.reward)}" placeholder="e.g. A free upgrade">`,
    ) +
    '<div class="fields">' +
    field(
      "Stamps per reward",
      `<input name="target" type="number" min="2" max="20" required value="${r.target}">`,
    ) +
    field(
      "Minimum spend (R)",
      `<input name="minimum" inputmode="decimal" required value="${r.minCents / 100}">`,
    ) +
    "</div><small>Use R0 for one stamp per paid visit.</small>"
  );
}
export function setup(shop, isNew) {
  const fields = isNew
    ? field(
        "Business name",
        '<input name="name" required maxlength="55" autocomplete="organization">',
      ) +
      field(
        "Public link ending",
        '<input name="slug" required maxlength="48" placeholder="your-business">',
      ) +
      '<div class="fields">' +
      field(
        "Card colour",
        '<input name="colour" type="color" value="#21544b">',
      ) +
      field(
        "Logo (optional)",
        '<input name="logo" type="file" accept="image/png,image/jpeg,image/webp">',
      ) +
      "</div>"
    : "";
  return `<div class="title"><div><p class="eyebrow">${isNew ? "ONBOARDING" : e(shop.name)}</p><h1>${isNew ? "Add a business" : "Programme settings"}</h1></div></div>
  <form id="${isNew ? "new-form" : "rules-form"}" class="panel form">${fields}${rulesFields(isNew ? undefined : shop.rules)}
  ${isNew ? "" : '<p class="hint">Updated terms apply to newly issued cards. Existing members keep their original target, reward and balance.</p>'}
  <button>${isNew ? "Create business" : "Save programme"}</button></form>`;
}
export function staffPanel(shop) {
  return `<section class="panel team"><h2>Checkout staff</h2><p>Choose who can issue stamps in this demo business.</p><ul class="activity">${shop.staff
    .map(
      (person) =>
        `<li><div><b>${e(person.name)}</b><small>${person.active ? "Active" : "Disabled"}</small></div><button class="secondary" data-staff="${person.id}" data-active="${!person.active}">${person.active ? "Disable" : "Enable"}</button></li>`,
    )
    .join("")}</ul>
    <form id="staff-form" class="form">${field("Staff display name", '<input name="name" maxlength="40" required>')}<button>Add staff member</button></form></section>`;
}
export function customer(state, shop) {
  const card = state.cards.find(
    (c) => c.shopId === shop.id && c.code === state.wallet[shop.id],
  );
  return `<p class="eyebrow">${card ? "YOUR LOYALTY CARD" : "JOIN THE PROGRAMME"}</p><h1>${e(shop.name)}</h1>${pass(shop, card)}
  ${
    card
      ? `<div class="panel center"><h2>Show at checkout</h2><canvas data-qr="${e("RRL1:" + shop.slug + ":" + card.code)}" aria-label="Member QR code"></canvas>
  <strong class="code">${displayCode(card.code)}</strong><p>${e(card.name)} · ${e(ruleText(card.rules))}</p></div>`
      : `<form id="join-form" class="panel form"><h2>Get your card</h2><p>${e(ruleText(shop.rules))} Collect ${shop.rules.target} for your reward.</p>
  ${field("Display name", '<input name="name" maxlength="40" required placeholder="Your first name or nickname">')}<button>Join programme</button><small>Keep this link to reopen your card in this browser.</small></form>`
  }`;
}
export function sign(shop) {
  return `<section class="counter center"><p class="eyebrow">${e(shop.name)}</p><h1>Scan to join</h1><p>${e(ruleText(shop.rules))} Collect ${shop.rules.target} stamps for ${e(shop.rules.reward)}.</p>
  <canvas data-qr="${e(joinUrl(shop))}" aria-label="Join programme QR code"></canvas><p class="url">${e(joinUrl(shop))}</p></section>
  <div class="actions noprint"> <button id="print">Print counter sign</button>${button("Back to business", "#/overview/" + shop.slug, true)}</div>`;
}
export function checkout(state, shop, card, receipt, staffId) {
  const samples = state.cards.filter((c) => c.shopId === shop.id);
  const staff = shop.staff.filter((person) => person.active);
  if (!staff.length)
    return `<div class="title"><h1>Checkout</h1></div><div class="panel"><h2>No active cashier</h2><p>Add or enable a staff member in Programme settings to use checkout.</p>${button("Manage staff", "#/programme/" + shop.slug)}</div>`;
  const session = field(
    "Demo cashier session",
    `<select id="staff-session">${staff.map((person) => `<option value="${person.id}" ${staffId === person.id ? "selected" : ""}>${e(person.name)}</option>`).join("")}</select>`,
  );
  const search = `<section class="panel"><h2>Find a card</h2><div class="form session">${session}</div><form id="find-form" class="form">${field("Member code", '<input name="code" maxlength="32" required autocomplete="off" placeholder="XXXX-XXXX-XXXX">')}<div class="actions"><button>Find card</button><button type="button" class="secondary" id="camera">Use camera</button></div></form>
  <div id="camera-box" hidden><video muted playsinline></video><button id="cancel-camera" class="secondary">Close camera</button></div>
  ${
    samples.length
      ? `<details><summary>Try a demo card</summary><div class="samplecards">${samples
          .slice(0, 8)
          .map(
            (c) =>
              `<button class="secondary" data-card="${c.code}">${e(c.name)} · ${c.balance} stamps</button>`,
          )
          .join("")}</div></details>`
      : ""
  }</section>`;
  let action =
    '<section class="panel empty"><h2>Card details</h2><p>Find a member to award a stamp or redeem a reward.</p></section>';
  if (receipt)
    action = `<section class="panel"><p class="eyebrow">CHECKOUT COMPLETE</p><h2>${receipt.type === "stamp" ? "Stamp added" : "Reward redeemed"}</h2><p>${receipt.balance} stamps remaining on the card.</p><button id="next">Next customer</button></section>`;
  else if (card)
    action = `<section class="panel"><p class="eyebrow">MEMBER CARD</p><h2>${e(card.name)}</h2>${pass(shop, card)}<p>${e(ruleText(card.rules))}</p>
  <form id="stamp-form" class="form">${card.rules.minCents ? field("Paid purchase amount (R)", '<input name="amount" inputmode="decimal" placeholder="0.00" required>') : ""}<button>Add one stamp</button></form>
  <button id="redeem" class="secondary" ${card.balance < card.rules.target ? "disabled" : ""}>Redeem reward</button></section>`;
  return `<div class="title"><div><p class="eyebrow">${e(shop.name)}</p><h1>Checkout</h1></div></div><div class="columns checkout">${search}${action}</div>`;
}
