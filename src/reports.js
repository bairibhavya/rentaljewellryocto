import { days } from "./domain.js";
import { groupId, totals } from "./orders.js";
export async function excel(groups, filename) {
  const { default: ExcelJS } = await import("exceljs");
  const book = new ExcelJS.Workbook(),
    summary = book.addWorksheet("Bookings"),
    items = book.addWorksheet("Item details");
  const hasDeposits = groups.some(rows => rows.some(row => row.deposit > 0));
  summary.addRow([
    "Booking ID",
    "Customer",
    "Mobile",
    "Pickup",
    "Return",
    "Status",
    "Total rent INR",
    ...(hasDeposits ? ["Deposit quoted INR"] : []),
    "Rent received INR",
    "Rent outstanding INR",
    ...(hasDeposits ? ["Deposit held INR"] : []),
  ]);
  items.addRow([
    "Booking ID",
    "Code",
    "Item",
    "Pickup",
    "Return",
    "Daily rate INR",
    "Days",
    "Item rent INR",
    ...(hasDeposits ? ["Deposit quoted INR"] : []),
    "Rent received INR",
    ...(hasDeposits ? ["Deposit held INR"] : []),
    "Status",
  ]);
  for (const rows of groups) {
    const b = rows[0],
      t = totals(rows),
      known = rows.every((r) => r.paid != null && r.held != null);
    summary.addRow([
      groupId(b),
      b.name,
      b.phone,
      b.start,
      b.end,
      b.status,
      t.rent,
      ...(hasDeposits ? [t.deposit] : []),
      known ? t.paid : null,
      known && b.status !== "cancelled" ? t.rent - t.paid : null,
      ...(hasDeposits ? [known ? t.held : null] : []),
    ]);
    for (const r of rows)
      items.addRow([
        groupId(b),
        r.product_id,
        r.item_name,
        r.start,
        r.end,
        r.rent / days(r.start, r.end),
        days(r.start, r.end),
        r.rent,
        ...(hasDeposits ? [r.deposit] : []),
        r.paid,
        ...(hasDeposits ? [r.held] : []),
        r.status,
      ]);
  }
  for (const sheet of book.worksheets) {
    sheet.views = [{ state: "frozen", ySplit: 1 }];
    sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
    sheet.getRow(1).fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF633C45" },
    };
    sheet.columns.forEach((c, i) => (c.width = i === 0 ? 40 : 24));
  }
  const url = URL.createObjectURL(
    new Blob([await book.xlsx.writeBuffer()], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = filename + ".xlsx";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export async function pdf(rows, config) {
  // Render via the browser's font engine so Indian names and currency retain their glyphs.
  await document.fonts.ready;
  const { jsPDF } = await import("jspdf"),
    doc = new jsPDF(),
    b = rows[0],
    t = totals(rows);
  const canvas = document.createElement("canvas");
  canvas.width = 1240;
  canvas.height = 1754;
  const ctx = canvas.getContext("2d");
  let y = 0,
    page = 0;
  function clear() {
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 1240, 1754);
    y = 84;
  }
  function flush() {
    if (page++) doc.addPage();
    doc.addImage(canvas.toDataURL("image/png"), "PNG", 0, 0, 210, 297);
    clear();
  }
  function line(text, bold = false) {
    ctx.font = (bold ? "bold " : "") + "30px sans-serif";
    for (let i = 0; i < String(text).length;) {
      let j = i + 1;
      while (
        j < text.length &&
        ctx.measureText(text.slice(i, j + 1)).width < 1070
      )
        j++;
      if (y > 1640) flush();
      ctx.fillStyle = bold ? "#613943" : "#242020";
      ctx.fillText(text.slice(i, j), 76, y);
      y += 48;
      i = j;
    }
  }
  clear();
  line(config.brand + " | Rental slip", true);
  if (config.whatsapp) line("Shop contact: +" + config.whatsapp);
  line("Booking " + groupId(b));
  line("Status: " + b.status.replaceAll("_", " "));
  line(b.name + " | " + b.phone);
  line("Pickup " + b.start + "     Return " + b.end);
  y += 20;
  for (const r of rows) {
    line(r.item_name + " (" + r.product_id + ")", true);
    line(
      "₹" +
        r.rent / days(r.start, r.end) +
        " × " +
        days(r.start, r.end) +
        " days = ₹" +
        r.rent,
    );
  }
  y += 24;
  line("Total rent: ₹" + t.rent, true);
  if (t.deposit > 0) line("Deposit on original booking: ₹" + t.deposit);
  if (rows.every((r) => r.paid != null && r.held != null)) {
    line("Rent received: ₹" + t.paid);
    if (b.status !== "cancelled") line("Rent balance: ₹" + (t.rent - t.paid));
    if (t.deposit > 0) line("Deposit currently held: ₹" + t.held);
  }
  flush();
  doc.save("Vaibhavi-" + groupId(b) + ".pdf");
}
