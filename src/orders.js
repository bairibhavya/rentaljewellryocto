import { days, today, overlaps } from "./domain.js";
export const groupId = (row) => row.group_id || row.id;
export const totals = (rows) =>
  rows.reduce(
    (t, r) => ({
      rent: t.rent + r.rent,
      deposit: t.deposit + r.deposit,
      paid: t.paid + (r.paid || 0),
      held: t.held + (r.held || 0),
    }),
    { rent: 0, deposit: 0, paid: 0, held: 0 },
  );
export function orders(rows) {
  const groups = new Map();
  for (const row of rows) {
    const id = groupId(row);
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(row);
  }
  return [...groups.values()];
}
export function conflicts(product, bookings, products, start, end) {
  const parts = (p) => [p.id, ...(p.parts || [])];
  const ids = new Set(parts(product));
  const related = new Set(
    products.filter((p) => parts(p).some((id) => ids.has(id))).map((p) => p.id),
  );
  return bookings.filter(
    (b) =>
      related.has(b.product_id) &&
      (b.status === "picked_up" ||
        (b.status === "confirmed" && overlaps(start, end, b.start, b.end))),
  );
}
export function eligible(rows, month) {
  return (
    month < today().slice(0, 7) &&
    rows.every(
      (r) =>
        r.start.startsWith(month) &&
        ["returned", "cancelled"].includes(r.status) &&
        r.paid != null &&
        r.held === 0 &&
        (r.status === "cancelled" ? r.paid === 0 : r.paid === r.rent),
    )
  );
}
export function enquiryText(rows) {
  const b = rows[0],
    t = totals(rows);
  return [
    "Hello! I would like to enquire about these jewellery rentals.",
    b.name + " · " + b.phone,
    "Pickup: " + b.start + " | Return: " + b.end,
    "",
    ...rows.map(
      (r) =>
        r.item_name +
        " (" +
        r.product_id +
        ") — ₹" +
        r.rent / days(r.start, r.end) +
        "/day × " +
        days(r.start, r.end) +
        " = ₹" +
        r.rent,
    ),
    "",
    "Total rent: ₹" + t.rent,
    "Enquiry: " + groupId(b),
    "Please confirm availability and pickup details.",
  ].join("\n");
}
