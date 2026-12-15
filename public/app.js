// Antarmuka Rutekita. Tanpa framework: setiap elemen dibuat lewat h(), dan teks dari
// pengguna selalu masuk sebagai teks, tidak pernah sebagai HTML.
const $ = (id) => document.getElementById(id);
const store = {
  get: (key, fallback = null) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } },
  set: (key, value) => { try { value === null ? localStorage.removeItem(key) : localStorage.setItem(key, JSON.stringify(value)); } catch {} },
};

function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key.startsWith("on")) el.addEventListener(key.slice(2), value);
    else if (value === true) el.setAttribute(key, "");
    else if (value !== false && value != null) el.setAttribute(key, value);
  }
  el.append(...children.flat().filter((c) => c != null && c !== false));
  return el;
}

const state = { session: store.get("session"), trips: [], cursor: null, current: null };

// --- API ------------------------------------------------------------------

class ApiError extends Error {
  constructor(error, status) { super(error.message); Object.assign(this, error, { status }); }
}

async function api(method, path, body) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: {
        ...(body && { "Content-Type": "application/json" }),
        ...(state.session && { Authorization: `Bearer ${state.session.token}` }),
      },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new ApiError({ code: "OFFLINE", message: "Tidak ada sambungan internet." }, 0);
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({ error: { message: "Server tidak menjawab dengan benar. Coba lagi." } }));
  if (res.ok) return data;
  if (res.status === 401 && state.session) setSession(null);
  throw new ApiError(data.error, res.status);
}

// --- Jarak ----------------------------------------------------------------

const rad = (deg) => (deg * Math.PI) / 180;
function distance(a, b) {
  const x = Math.sin(rad(b.lat - a.lat) / 2) ** 2
    + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(x));
}
const legs = (stops) => stops.slice(1).map((s, i) => distance(stops[i], s));
const total = (stops) => legs(stops).reduce((sum, km) => sum + km, 0);
const km = (value) => value.toLocaleString("id-ID", { maximumFractionDigits: 1, minimumFractionDigits: value < 10 ? 1 : 0 });

// --- Check-in offline -------------------------------------------------------

const queueKey = () => `queue:${state.session?.user.id}`;
const queue = () => (state.session ? store.get(queueKey(), []) : []);

function renderQueue() {
  const count = queue().length;
  $("queue").hidden = count === 0;
  $("queue").textContent = `${count} check-in tersimpan di perangkat dan akan dikirim saat ada sinyal.`;
}

async function flushQueue() {
  const sending = queue().slice(0, 100);
  if (!sending.length) return renderQueue();
  try {
    const { synced, rejected } = await api("POST", "/check-ins/sync", { checkIns: sending });
    const handled = new Set([...synced, ...rejected]);
    store.set(queueKey(), queue().filter((c) => !handled.has(c.id)));
    if (queue().length) return flushQueue();
  } catch { /* tetap di antrean dan dicoba lagi saat kembali online */ }
  renderQueue();
}

function checkIn(stop) {
  store.set(queueKey(), [...queue(), { id: crypto.randomUUID(), stopId: stop.id, checkedInAt: new Date().toISOString() }]);
  state.current.checkedStopIds.push(stop.id);
  renderDetail();
  flushQueue();
}

// --- Tampilan ---------------------------------------------------------------

let toastTimer;
function toast(message) {
  $("toast").textContent = message;
  $("toast").classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("toast").classList.remove("show"), 3500);
}

function renderNav() {
  const own = location.hash === "#/rute-saya";
  $("nav").replaceChildren(
    h("a", { href: "#/", "aria-current": !own && "page" }, "Jelajah"),
    ...(state.session
      ? [h("a", { href: "#/rute-saya", "aria-current": own && "page" }, "Rute saya"),
         h("button", { class: "link", type: "button", onclick: () => { setSession(null); toast("Kamu sudah keluar."); location.hash = "#/"; } }, "Keluar")]
      : [h("button", { class: "link", type: "button", onclick: () => openAccount("login") }, "Masuk")]),
  );
}

function renderList() {
  const own = state.view === "own";
  $("browse-title").textContent = own ? "Rute saya" : "Salin rute, lalu jalan";
  $("filters").hidden = own;
  $("more").hidden = !state.cursor;
  $("list").replaceChildren(...(state.trips.length ? state.trips.map((t) =>
    h("li", {}, h("a", { href: `#/rute/${t.id}`, "aria-current": t.id === state.current?.id && "true" },
      h("strong", {}, t.title),
      h("span", { class: "km" }, `${km(total(t.stops))} km`),
      h("span", { class: "meta" }, `${t.region}, ${t.days} hari, ${t.stops.length} tempat`)))) :
    [h("li", { class: "empty" }, own ? "Belum ada rute. Buka Jelajah, lalu salin rute yang kamu suka." : "Tidak ada rute yang cocok. Coba kata lain atau lama yang lebih panjang.")]));
}

function renderDetail() {
  const t = state.current;
  if (!t) return $("detail").replaceChildren();
  const mine = state.session?.user.id === t.author.id;
  const between = legs(t.stops);
  const longest = Math.max(...between, 1);
  const done = t.checkedStopIds.length;
  let travelled = 0;

  const facts = [`${km(total(t.stops))} km`, `${t.days} hari`, `${t.stops.length} tempat`, t.region];
  if (mine) facts.push(`${done} dari ${t.stops.length} sudah check-in`);
  else if (t.copiesCount) facts.push(`Disalin ${t.copiesCount} kali`);

  const board = h("header", { class: "board" }, h("div", { class: "board-in" },
    h("h2", {}, t.title),
    t.summary && h("p", {}, t.summary),
    h("ul", { class: "facts" }, facts.map((f) => h("li", {}, f))),
    h("div", { class: "row" }, mine
      ? h("button", { class: "btn quiet", type: "button", onclick: removeTrip }, "Hapus rute")
      : [h("button", { class: "btn", type: "button", onclick: copyTrip }, "Salin rute ini"),
         h("button", { class: "btn quiet", type: "button", onclick: toggleLike },
           `${t.liked ? "Batal suka" : "Suka"}${t.likesCount ? ` (${t.likesCount})` : ""}`)])));

  const road = h("ol", { class: "road" });
  t.stops.forEach((s, i) => {
    if (s.day !== t.stops[i - 1]?.day) road.append(h("li", { class: "day" }, `Hari ${s.day}`));
    if (i) travelled += between[i - 1];
    const checked = t.checkedStopIds.includes(s.id);
    const item = h("li", { class: `stop${checked ? " checked" : ""}` },
      h("div", { class: "post", "aria-label": `Kilometer ${km(travelled)}` }, h("b", {}, km(travelled)), h("i", {}, "km")),
      h("div", {}, h("h3", {}, s.name), s.note && h("p", {}, s.note),
        mine && (checked ? h("p", { class: "done" }, "Sudah check-in")
          : h("button", { class: "btn", type: "button", onclick: () => checkIn(s) }, "Check-in di sini"))),
      between[i] != null && h("span", { class: "leg" }, `${km(between[i])} km ke ${t.stops[i + 1].name}`));
    if (between[i] != null) item.style.setProperty("--gap", `${3 + (between[i] / longest) * 7}rem`);
    road.append(item);
  });

  $("detail").replaceChildren(h("a", { class: "back", href: mine ? "#/rute-saya" : "#/" }, "Kembali ke daftar"), board, h("div", { class: "legs", "aria-hidden": "true" }), road);
}

function renderProblem(err, retry) {
  $("detail").replaceChildren(h("div", { class: "notice" }, h("h2", {}, err.message),
    h("button", { class: "btn", type: "button", onclick: retry }, "Coba lagi")));
}

// --- Tindakan ----------------------------------------------------------------

/** Jalankan tindakan setelah masuk. Jika belum masuk, tindakan dilanjutkan otomatis sesudahnya. */
function withAccount(action) {
  if (state.session) return action();
  openAccount("register", action);
}

const copyTrip = () => withAccount(async () => {
  try {
    const copy = await api("POST", `/trips/${state.current.id}/copy`);
    toast("Rute disalin ke Rute saya.");
    location.hash = `#/rute/${copy.id}`;
  } catch (err) { toast(err.message); }
});

const toggleLike = () => withAccount(async () => {
  const trip = state.current;
  try {
    Object.assign(trip, await api(trip.liked ? "DELETE" : "PUT", `/trips/${trip.id}/like`));
    renderDetail();
  } catch (err) { toast(err.message); }
});

async function removeTrip() {
  const dialog = $("confirm");
  dialog.returnValue = "";
  dialog.showModal();
  await new Promise((resolve) => dialog.addEventListener("close", resolve, { once: true }));
  if (dialog.returnValue !== "yes") return;
  try {
    await api("DELETE", `/trips/${state.current.id}`);
    toast("Rute dihapus.");
    location.hash = "#/rute-saya";
  } catch (err) { toast(err.message); }
}

// --- Akun --------------------------------------------------------------------

let accountMode, afterAccount;

function setSession(session) {
  state.session = session;
  store.set("session", session);
  renderNav();
  renderQueue();
}

function openAccount(mode, after = null) {
  accountMode = mode;
  afterAccount = after;
  const login = mode === "login";
  const form = $("account-form");
  $("account-title").textContent = login ? "Masuk" : "Buat akun";
  form.querySelector("[type=submit]").textContent = login ? "Masuk" : "Buat akun";
  $("switch-mode").textContent = login ? "Belum punya akun? Buat akun" : "Sudah punya akun? Masuk";
  $("name-field").hidden = login;
  form.password.autocomplete = login ? "current-password" : "new-password";
  showErrors({});
  if (!$("account").open) $("account").showModal();
  form[login ? "email" : "name"].focus();
}

function showErrors(fields, message = "") {
  for (const input of $("account-form").querySelectorAll("input")) {
    input.nextElementSibling.textContent = fields[input.name] ?? "";
    input.toggleAttribute("aria-invalid", Boolean(fields[input.name]));
  }
  $("account-form").querySelector(".form-error").textContent = message;
}

$("switch-mode").addEventListener("click", () => openAccount(accountMode === "login" ? "register" : "login", afterAccount));
$("account").querySelector("[data-close]").addEventListener("click", () => $("account").close());
$("account-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = event.submitter ?? event.target.querySelector("[type=submit]");
  button.disabled = true;
  try {
    const session = await api("POST", `/auth/${accountMode}`, Object.fromEntries(new FormData(event.target)));
    setSession(session);
    event.target.reset();
    $("account").close();
    toast(`Halo, ${session.user.name}.`);
    if (afterAccount) await afterAccount();
    else route();
    flushQueue();
  } catch (err) {
    showErrors(err.fields ?? {}, err.fields ? "" : err.message);
  } finally { button.disabled = false; }
});

// --- Memuat data dan navigasi --------------------------------------------------

let request = 0;

async function loadList({ append = false } = {}) {
  const mine = ++request;
  const own = state.view === "own";
  const params = new URLSearchParams([...new FormData($("filters"))].filter(([, value]) => value));
  if (append) params.set("cursor", state.cursor);
  try {
    const data = await api("GET", own ? "/me/trips" : `/trips?${params}`);
    if (mine !== request) return; // sudah ada permintaan yang lebih baru
    state.trips = append ? [...state.trips, ...data.trips] : data.trips;
    state.cursor = data.nextCursor ?? null;
    renderList();
  } catch (err) {
    if (mine === request) $("list").replaceChildren(h("li", { class: "empty" }, err.message, " ", h("button", { class: "link", type: "button", onclick: () => loadList() }, "Coba lagi")));
  }
}

async function showTrip(id) {
  try {
    state.current = await api("GET", `/trips/${id}`);
    // Check-in yang masih di antrean tetap ditampilkan sebagai selesai.
    const ids = new Set(state.current.checkedStopIds);
    for (const c of queue()) if (state.current.stops.some((s) => s.id === c.stopId)) ids.add(c.stopId);
    state.current.checkedStopIds = [...ids];
    document.title = `${state.current.title} | Rutekita`;
    renderDetail();
    renderList();
  } catch (err) {
    state.current = null;
    renderProblem(err, () => showTrip(id));
  }
}

async function route() {
  const id = location.hash.match(/^#\/rute\/(\d+)$/)?.[1];
  const own = location.hash === "#/rute-saya";
  document.body.classList.toggle("viewing", Boolean(id));
  renderNav();
  if (own && !state.session) { location.hash = "#/"; return openAccount("login", async () => { location.hash = "#/rute-saya"; }); }

  if (id) {
    if (!state.trips.length) { state.view = "public"; loadList(); }
    await showTrip(id);
    scrollTo(0, 0);
    return;
  }
  state.view = own ? "own" : "public";
  state.current = null;
  document.title = "Rutekita: salin rute, lalu jalan";
  await loadList();
  // Di layar lebar, rute pertama langsung dibuka agar halaman tidak kosong.
  if (matchMedia("(min-width: 56rem)").matches && state.trips[0]) showTrip(state.trips[0].id);
  else renderDetail();
}

let typing;
$("filters").addEventListener("input", (event) => {
  clearTimeout(typing);
  typing = setTimeout(() => loadList(), event.target.type === "search" ? 250 : 0);
});
$("filters").addEventListener("submit", (event) => event.preventDefault());
$("more").addEventListener("click", () => loadList({ append: true }));
addEventListener("hashchange", route);
addEventListener("online", flushQueue);

renderQueue();
route();
flushQueue();
