import QRCode from "qrcode";
import {
  cents,
  createShop,
  addStaff,
  setStaffActive,
  editRules,
  join,
  findCard,
  record,
} from "./model.js";
import { read, write, onChange } from "./store.js";
import {
  shell,
  customerShell,
  overview,
  setup,
  staffPanel,
  customer,
  sign,
  checkout,
  e,
} from "./views.js";
import { scan, stopCamera } from "./scanner.js";
import "./style.css";

const root = document.querySelector("#app");
const notice = document.querySelector("#notice");
const routes = new Set([
  "overview",
  "checkout",
  "programme",
  "new",
  "sign",
  "join",
]);
let activeCode = "",
  selectedStaff = "",
  receipt,
  currentRoute = "",
  busy = false,
  renderId = 0,
  noticeTimeout;
function tell(message) {
  clearTimeout(noticeTimeout);
  notice.textContent = message;
  noticeTimeout = setTimeout(() => {
    notice.textContent = "";
  }, 6000);
}
const alignSlug = (name) =>
  name
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 48)
    .replace(/^-|-$/g, "");
async function logoData(file) {
  if (!file?.size) return "";
  if (
    file.size > 4 * 1024 * 1024 ||
    !["image/png", "image/webp", "image/jpeg"].includes(file.type)
  )
    throw Error("Choose a PNG, JPEG or WebP logo under 4 MB.");
  const image = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, 240 / Math.max(image.width, image.height));
  canvas.width = Math.max(1, Math.round(scale * image.width));
  canvas.height = Math.max(1, Math.round(scale * image.height));
  canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return canvas.toDataURL("image/png");
}
async function render() {
  const version = ++renderId;
  stopCamera();
  const state = await read();
  if (version !== renderId) return;
  const [route = "overview", slug = state.shops[0].slug, ...extra] =
    location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  const shop = state.shops.find((s) => s.slug === slug);
  if (!shop || !routes.has(route) || extra.length) {
    root.innerHTML = customerShell(
      '<h1>Page unavailable</h1><p>This link is unknown in this browser.</p><a href="#/overview">Open demo workspace</a>',
    );
    return;
  }
  const path = route + "/" + slug;
  if (path !== currentRoute) {
    activeCode = "";
    selectedStaff = "";
    receipt = undefined;
    currentRoute = path;
  }
  const card = activeCode ? findCard(state, shop.id, activeCode) : null;
  const staffId =
    shop.staff.find((s) => s.active && s.id === selectedStaff)?.id ||
    shop.staff.find((s) => s.active)?.id;
  const views = {
    overview: () => overview(state, shop),
    programme: () => setup(shop, false) + staffPanel(shop),
    new: () => setup(shop, true),
    checkout: () => checkout(state, shop, card, receipt, staffId),
    join: () => customer(state, shop),
    sign: () => sign(shop),
  };
  root.innerHTML =
    route === "join"
      ? customerShell(views.join())
      : shell(views[route](), state, shop, route);
  document.title = shop.name + " · Rapid Rise Loyalty";
  await Promise.all(
    [...root.querySelectorAll("[data-qr]")].map((el) =>
      QRCode.toCanvas(el, el.dataset.qr, {
        width: 228,
        margin: 4,
        errorCorrectionLevel: "M",
      }),
    ),
  );
  if (version !== renderId) return;
  const el = (selector) => root.querySelector(selector);
  const bind = (selector, event, handler) =>
    el(selector)?.addEventListener(event, handler);
  const submit = (selector, handler) =>
    bind(selector, "submit", async (ev) => {
      ev.preventDefault();
      if (busy) return;
      busy = true;
      const button = ev.submitter;
      if (button) button.disabled = true;
      try {
        await handler(new FormData(ev.target));
      } catch (err) {
        tell(err.message);
      } finally {
        busy = false;
        if (button) button.disabled = false;
      }
    });
  bind("#shop", "change", (ev) => {
    location.hash =
      "/" + (route === "new" ? "overview" : route) + "/" + ev.target.value;
  });
  bind("#print", "click", () => window.print());
  let customSlug = false;
  bind('[name="slug"]', "input", () => {
    customSlug = true;
  });
  bind('#new-form [name="name"]', "input", (ev) => {
    if (!customSlug) el('[name="slug"]').value = alignSlug(ev.target.value);
  });
  function rules(data) {
    return {
      reward: data.get("reward"),
      target: Number(data.get("target")),
      minCents: cents(data.get("minimum")),
    };
  }
  submit("#new-form", async (data) => {
    const input = {
      ...rules(data),
      name: data.get("name"),
      slug: data.get("slug"),
      colour: data.get("colour"),
      logo: await logoData(data.get("logo")),
    };
    const added = await write((d) => createShop(d, input));
    location.hash = "/overview/" + added.slug;
    tell("Business created.");
  });
  submit("#rules-form", async (data) => {
    await write((d) => editRules(d, shop.id, rules(data)));
    tell("Programme saved for new cards.");
    await render();
  });
  submit("#staff-form", async (data) => {
    await write((d) => addStaff(d, shop.id, data.get("name")));
    await render();
    tell("Staff member added.");
  });
  for (const button of root.querySelectorAll("[data-staff]"))
    button.onclick = async () => {
      try {
        await write((d) =>
          setStaffActive(
            d,
            shop.id,
            button.dataset.staff,
            button.dataset.active === "true",
          ),
        );
        await render();
      } catch (err) {
        tell(err.message);
      }
    };
  bind("#staff-session", "change", (ev) => {
    selectedStaff = ev.target.value;
    receipt = undefined;
    refresh();
  });
  submit("#join-form", async (data) => {
    await write((d) => join(d, shop.id, data.get("name")));
    await render();
    tell("Your card is ready.");
  });
  async function selectCard(raw) {
    const found = findCard(await read(), shop.id, raw);
    if (currentRoute !== path) return;
    activeCode = found.code;
    receipt = undefined;
    await render();
  }
  submit("#find-form", (data) => selectCard(data.get("code")));
  for (const button of root.querySelectorAll("[data-card]"))
    button.onclick = () =>
      selectCard(button.dataset.card).catch((err) => tell(err.message));
  bind("#next", "click", () => {
    receipt = undefined;
    activeCode = "";
    refresh();
  });
  const operation = crypto.randomUUID();
  async function apply(type, amount) {
    const done = await write((d) =>
      record(d, {
        shopId: shop.id,
        code: card.code,
        type,
        amount,
        operation,
        staffId,
      }),
    );
    if (currentRoute !== path) return;
    receipt = done;
    activeCode = "";
    await render();
  }
  submit("#stamp-form", (data) =>
    apply("stamp", card.rules.minCents ? cents(data.get("amount")) : 0),
  );
  bind("#redeem", "click", async () => {
    if (busy) return;
    busy = true;
    try {
      await apply("redeem", 0);
    } catch (err) {
      tell(err.message);
    } finally {
      busy = false;
    }
  });
  function hideCamera() {
    stopCamera();
    el("#camera-box").hidden = true;
  }
  bind("#cancel-camera", "click", hideCamera);
  bind("#camera", "click", () => {
    el("#camera-box").hidden = false;
    scan(
      el("video"),
      (raw) => {
        hideCamera();
        const [format, merchant, code, ...extra] = raw.split(":");
        if (format !== "RRL1" || merchant !== shop.slug || extra.length)
          return tell("Scan a member card from this business.");
        selectCard(code).catch((err) => tell(err.message));
      },
      (error) => {
        hideCamera();
        tell(error);
      },
    );
  });
}
function refresh() {
  render().catch((err) => {
    root.innerHTML = customerShell(
      "<h1>Unable to open demo</h1><p>" +
        e(err.message) +
        "</p><p>Enable browser storage and reopen this page.</p>",
    );
  });
}
window.addEventListener("hashchange", refresh);
window.addEventListener("pagehide", stopCamera);
onChange(() => {
  if (currentRoute.startsWith("join/") || currentRoute.startsWith("overview/"))
    refresh();
});
refresh();
