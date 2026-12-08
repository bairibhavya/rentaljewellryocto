import {
  seedProducts,
  availability,
  transition,
  days,
  today,
} from "./domain.js";
const url = import.meta.env.VITE_SUPABASE_URL,
  key = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const cloud = Boolean(url && key);
const read = (k, f) => {
  try {
    return JSON.parse(localStorage.getItem("vaibhavi-" + k)) ?? f;
  } catch {
    return f;
  }
};
const save = (k, v) => localStorage.setItem("vaibhavi-" + k, JSON.stringify(v));
export const session = () => read("session", null);
function token() {
  return session()?.access_token || key;
}
async function request(path, opts = {}) {
  const r = await fetch(url + path, {
    ...opts,
    headers: {
      apikey: key,
      Authorization: "Bearer " + token(),
      "Content-Type": "application/json",
      ...opts.headers,
    },
  });
  const t = await r.text();
  let v;
  try {
    v = JSON.parse(t);
  } catch {
    v = t;
  }
  if (!r.ok)
    throw Error(v?.message || v?.error_description || "Request failed");
  return v;
}
const rpc = (fn, body) =>
  request("/rest/v1/rpc/" + fn, { method: "POST", body: JSON.stringify(body) });
export async function login(email, password) {
  if (!cloud) {
    save("session", { demo: true });
    return;
  }
  const s = await request("/auth/v1/token?grant_type=password", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  save("session", s);
  if (!(await rpc("is_owner", {}))) {
    logout();
    throw Error("Owner access required");
  }
}
export const logout = () => localStorage.removeItem("vaibhavi-session");
export async function catalogue(start, end) {
  if (cloud) return rpc("jewellery_catalogue", { p_start: start, p_end: end });
  const p = read("products", seedProducts),
    b = read("bookings", []);
  return p
    .filter((x) => x.active)
    .map((x) => ({ ...x, availability: availability(x, b, start, end) }));
}
export async function adminData() {
  if (cloud) {
    const [products, bookings] = await Promise.all([
      allRows("jewellery", "name,id"),
      allRows("rentals", "created_at.desc,id"),
    ]);
    return { products, bookings };
  }
  return { products: demoProducts(), bookings: read("bookings", []) };
}
export async function book(p, start, end, name, phone) {
  const normalized = phone.replace(/[^0-9]/g, "");
  if (
    name.trim().length < 2 ||
    name.length > 80 ||
    normalized.length < 10 ||
    normalized.length > 15
  )
    throw Error("Enter a valid name and mobile number");
  const duration = days(start, end);
  if (start < today() || duration < 1 || duration > 31)
    throw Error("Please select a rental period of 1–31 days");
  if (cloud)
    return rpc("request_rental", {
      p_id: p.id,
      p_start: start,
      p_end: end,
      p_name: name,
      p_phone: phone,
    });
  const { products, bookings } = await adminData(),
    item = products.find((x) => x.id === p.id);
  if (!item || availability(item, bookings, start, end) !== "Available")
    throw Error("Jewellery is no longer available");
  const b = {
    id: crypto.randomUUID(),
    product_id: p.id,
    start,
    end,
    name: name.trim(),
    phone: normalized,
    status: "pending",
    rent: duration * item.price,
    deposit: 0,
    created_at: new Date().toISOString(),
  };
  save("bookings", [b, ...bookings]);
  return b;
}
export async function updateBooking(id, status) {
  if (cloud) return rpc("change_rental", { p_id: id, p_status: status });
  const { products, bookings } = await adminData();
  const b = bookings.find((x) => x.id === id);
  if (!b) throw Error("Booking not found");
  save(
    "bookings",
    bookings.map((x) =>
      x.id === id ? transition(x, status, bookings, products) : x,
    ),
  );
}
export async function updateProduct(product) {
  const p = { ...product, deposit: 0 };
  if (cloud)
    return request("/rest/v1/jewellery?on_conflict=id", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates" },
      body: JSON.stringify(p),
    });
  const { products, bookings } = await adminData();
  const old = products.find((x) => x.id === p.id);
  const parts = p.parts || [];
  if (
    parts.some(
      (id) =>
        id === p.id || !products.some((x) => x.id === id && !x.parts?.length),
    ) ||
    (parts.length && products.some((x) => x.parts?.includes(p.id)))
  )
    throw Error("Choose existing individual physical item codes.");
  if (
    old &&
    JSON.stringify(parts) !== JSON.stringify(old.parts || []) &&
    bookings.some(
      (r) =>
        r.product_id === p.id &&
        ["pending", "confirmed", "picked_up"].includes(r.status),
    )
  )
    throw Error("Finish open bookings before changing set components.");
  save("products", [...products.filter((x) => x.id !== p.id), p]);
}

import { orders, groupId, conflicts, eligible } from "./orders.js";
const demoProducts = () => {
  const existing = read("products", seedProducts);
  return [
    ...existing,
    ...seedProducts.filter((p) => !existing.some((x) => x.id === p.id)),
  ];
};
export async function availabilityList(start, end) {
  if (cloud) return rpc("shop_catalogue", { s: start, e: end });
  const products = demoProducts(),
    rows = read("bookings", []);
  return products
    .filter((p) => p.active)
    .map((p) => {
      const matches = conflicts(p, rows, products, start, end);
      return {
        ...p,
        availability: matches.some((b) => b.status === "picked_up")
          ? "Rented out"
          : matches.length
            ? "Booked"
            : "Available",
        ranges: matches.map((b) => [b.start, b.end]),
      };
    });
}
export async function placeOrder(
  ids,
  start,
  end,
  name,
  phone,
  walk = false,
  ref = crypto.randomUUID(),
) {
  name = name.trim();
  phone = phone.replace(/[^0-9]/g, "");
  if (name.length < 2 || name.length > 80 || !/^\d{10,15}$/.test(phone))
    throw Error("Enter a name and a valid mobile number.");
  if (
    !ids.length ||
    !days(start, end) ||
    days(start, end) > 31 ||
    start < today()
  )
    throw Error("Choose items and rental dates (1–31 days).");
  if (cloud)
    return rpc("shop_order", {
      ids,
      s: start,
      e: end,
      customer: name,
      mobile: phone,
      walk,
      ref,
    });
  const products = demoProducts(),
    bookings = read("bookings", []),
    prior = bookings.filter((b) => groupId(b) === ref);
  if (prior.length) return prior;
  const reserved = new Set();
  const lines = ids.map((id) => {
    const p = products.find((p) => p.id === id);
    if (!p?.active || conflicts(p, bookings, products, start, end).length)
      throw Error("An item is unavailable for these dates.");
    for (const part of [id, ...(p.parts || [])]) {
      if (reserved.has(part))
        throw Error("Selected pieces share a physical item. Choose one.");
      reserved.add(part);
    }
    return {
      id: crypto.randomUUID(),
      group_id: ref,
      product_id: id,
      item_name: p.name,
      start,
      end,
      name,
      phone,
      rent: days(start, end) * p.price,
      deposit: 0,
      status: walk ? "confirmed" : "pending",
      paid: 0,
      held: 0,
      created_at: new Date().toISOString(),
    };
  });
  save("bookings", [...lines, ...bookings]);
  return lines;
}
export async function groupAction(id, status) {
  if (cloud) return rpc("shop_action", { ref: id, target: status });
  const products = demoProducts(),
    bookings = read("bookings", []);
  const next = bookings.map((r) => {
    if (groupId(r) !== id) return r;
    if (
      ["confirmed", "picked_up"].includes(status) &&
      conflicts(
        products.find((p) => p.id === r.product_id),
        bookings.filter((o) => groupId(o) !== id),
        products,
        r.start,
        r.end,
      ).length
    )
      throw Error("Dates overlap another booking.");
    return transition(r, status, bookings, products);
  });
  save("bookings", next);
}
export async function finances(r, paid, held) {
  if (
    !Number.isInteger(paid) ||
    paid < 0 ||
    paid > r.rent ||
    !Number.isInteger(held) ||
    held < 0 ||
    held > r.deposit
  )
    throw Error("Check the received rent and deposit held.");
  if (cloud)
    return rpc("shop_finances", {
      line: r.id,
      amount: paid,
      security_amount: held,
    });
  save(
    "bookings",
    read("bookings", []).map((b) => (b.id === r.id ? { ...b, paid, held } : b)),
  );
}
export async function cleanup(month, rows) {
  const ids = rows.map((r) => r.id);
  if (cloud) return rpc("shop_cleanup", { m: month, ids });
  const bookings = read("bookings", []),
    safe = orders(bookings)
      .filter((g) => eligible(g, month) && g.every((r) => ids.includes(r.id)))
      .flat();
  if (safe.length !== ids.length)
    throw Error("Bookings changed. Download the report again.");
  save(
    "bookings",
    bookings.filter((r) => !ids.includes(r.id)),
  );
}

async function allRows(table, order) {
  const rows = [];
  for (;;) {
    const page = await request(
      "/rest/v1/" +
        table +
        "?select=*&order=" +
        order +
        "&limit=500&offset=" +
        rows.length,
    );
    rows.push(...page);
    if (!page.length) return rows;
  }
}

export async function listTestimonials() {
  if (cloud) {
    return request("/rest/v1/testimonials?select=id,name,quote&order=created_at.desc,id", {
      headers: { Authorization: "Bearer " + key },
    });
  }
  return read("testimonials", []);
}

export async function saveTestimonial(draft) {
  if (!session()) throw Error("Owner access required");
  const name = draft.name.trim();
  const quote = draft.quote.trim();
  if (!name || name.length > 80 || !quote || quote.length > 600) {
    throw Error("Enter a customer name and testimonial within the field limits.");
  }
  if (cloud) {
    const filter = draft.id ? "?id=eq." + encodeURIComponent(draft.id) : "";
    const [saved] = await request("/rest/v1/testimonials" + filter, {
      method: draft.id ? "PATCH" : "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({ name, quote }),
    });
    if (!saved) throw Error("This testimonial is no longer available.");
    return saved;
  }
  const items = read("testimonials", []);
  if (draft.id && !items.some(item => item.id === draft.id)) {
    throw Error("This testimonial is no longer available.");
  }
  const saved = { id: draft.id || crypto.randomUUID(), name, quote };
  save("testimonials", draft.id
    ? items.map(item => item.id === draft.id ? saved : item)
    : [saved, ...items]);
  return saved;
}

export async function deleteTestimonial(id) {
  if (!session()) throw Error("Owner access required");
  if (cloud) {
    const [removed] = await request("/rest/v1/testimonials?id=eq." + encodeURIComponent(id), {
      method: "DELETE",
      headers: { Prefer: "return=representation" },
    });
    if (!removed) throw Error("This testimonial is no longer available.");
    return;
  }
  save("testimonials", read("testimonials", []).filter(item => item.id !== id));
}
