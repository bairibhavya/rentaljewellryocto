import React, { useState } from "react";
import { days, money, today, addDays } from "./domain.js";
import * as db from "./store.js";
import { orders, groupId, totals, eligible } from "./orders.js";
import { excel, pdf } from "./reports.js";
const bookingDate = (date) =>
  new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
    .format(new Date(date + "T00:00:00Z"));

export function BookingList({ rows, act, config, busy }) {
  return (
    <div>
      {orders(rows).map((group) => (
        <Order
          key={groupId(group[0])}
          rows={group}
          act={act}
          config={config}
          busy={busy}
        />
      ))}
      {!rows.length && <p>No bookings found.</p>}
    </div>
  );
}
function Order({ rows, act, config, busy }) {
  const b = rows[0],
    t = totals(rows),
    actions = {
      pending: [
        ["confirmed", "Mark as booked"],
        ["cancelled", "Cancel enquiry"],
      ],
      confirmed: [
        ["picked_up", "Mark picked up"],
        ["cancelled", "Cancel booking"],
      ],
      picked_up: [["returned", "Mark returned"]],
    };
  return (
    <details className="order">
      <summary>
        <strong>{b.name}</strong> · {rows.length} piece(s) · {money(t.rent)} ·{" "}
        {b.status.replace("_", " ")}
        <small>
          Pickup {bookingDate(b.start)} · Return {bookingDate(b.end)}
        </small>
      </summary>
      <p>
        Mobile {b.phone}{t.deposit > 0 && <> · Deposit on original booking {money(t.deposit)}</>}
      </p>
      {rows.map((r) => (
        <div key={r.id}>
          <b>
            {r.item_name} · {r.product_id}
          </b>{" "}
          · {money(r.rent)} <Finance row={r} act={act} busy={busy} />
        </div>
      ))}
      <div className="row-actions">
        {(actions[b.status] || []).map(([status, label]) => (
          <button
            disabled={busy}
            key={status}
            onClick={() => act(() => db.groupAction(groupId(b), status))}
          >
            {label}
          </button>
        ))}
        <button disabled={busy} onClick={() => act(() => pdf(rows, config))}>
          Download PDF
        </button>
        <button
          disabled={busy}
          onClick={() => act(() => excel([rows], "Vaibhavi-" + groupId(b)))}
        >
          Download Excel
        </button>
      </div>
    </details>
  );
}
function Finance({ row, act, busy }) {
  const [edit, setEdit] = useState(false),
    [paid, P] = useState(""),
    [held, H] = useState("");
  return (
    <div>
      <small>
        Rent received {row.paid == null ? "unrecorded" : money(row.paid)}
        {row.deposit > 0 && <> · Deposit held {row.held == null ? "unrecorded" : money(row.held)}</>}
      </small>
      <button
        onClick={() => {
          P(row.paid ?? "");
          H(row.held ?? "");
          setEdit(!edit);
        }}
      >
        {edit ? "Close" : "Record payments"}
      </button>
      {edit && (
        <form
          className="inline payment-form"
          onSubmit={(e) => {
            e.preventDefault();
            act(async () => {
              await db.finances(row, Number(paid), Number(held));
              setEdit(false);
            });
          }}
        >
          <label>
            Rent received
            <input
              type="number"
              min="0"
              max={row.rent}
              required
              value={paid}
              onChange={(e) => P(e.target.value)}
            />
          </label>
          {row.deposit > 0 && <label>
            Deposit still held
            <input
              type="number"
              min="0"
              max={row.deposit}
              required
              value={held}
              onChange={(e) => H(e.target.value)}
            />
          </label>}
          <button className="payment-save" disabled={busy}>Save</button>
        </form>
      )}
    </div>
  );
}
export function WalkIn({ products, act, busy }) {
  const [s, S] = useState(today()),
    [e, E] = useState(today()),
    [name, N] = useState(""),
    [phone, P] = useState(""),
    [ids, I] = useState([]);
  return (
    <details className="order">
      <summary>Add walk-in booking</summary>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          act(async () => {
            await db.placeOrder(ids, s, e, name, phone, true);
            I([]);
            N("");
            P("");
          });
        }}
      >
        <label>
          Customer name
          <input required value={name} onChange={(v) => N(v.target.value)} />
        </label>
        <label>
          Mobile number
          <input required value={phone} onChange={(v) => P(v.target.value)} />
        </label>
        <div className="inline">
          <label>
            Pickup
            <input
              type="date"
              required
              min={today()}
              value={s}
              onChange={(v) => {
                S(v.target.value);
                if (e < v.target.value) E(v.target.value);
              }}
            />
          </label>
          <label>
            Return
            <input
              type="date"
              required
              min={s}
              value={e}
              onChange={(v) => E(v.target.value)}
            />
          </label>
        </div>
        <div className="picklist">
          {products
            .filter((p) => p.active)
            .map((p) => (
              <label key={p.id}>
                <input
                  type="checkbox"
                  checked={ids.includes(p.id)}
                  onChange={(v) =>
                    I(
                      v.target.checked
                        ? [...ids, p.id]
                        : ids.filter((x) => x !== p.id),
                    )
                  }
                />
                {p.name}
              </label>
            ))}
        </div>
        <button className="primary" disabled={busy || !ids.length}>
          Confirm walk-in booking
        </button>
      </form>
    </details>
  );
}
const fingerprint = (rows) =>
  JSON.stringify([...rows].sort((a, b) => a.id.localeCompare(b.id)));
export function Reports({ bookings, act, busy, initial, config }) {
  const [month, M] = useState(initial || today().slice(0, 7)),
    [saved, S] = useState(null),
    [confirm, C] = useState(false);
  const rows = bookings.filter((r) => r.start.startsWith(month)),
    groups = orders(rows),
    safe = groups.filter((g) => eligible(g, month)),
    stamp = fingerprint(rows);
  const byPickup = new Map();
  for (const group of groups) {
    const date = group[0].start;
    const day = byPickup.get(date) || [];
    day.push(group);
    byPickup.set(date, day);
  }
  return (
    <section>
      <label>
        Pickup month
        <input
          type="month"
          value={month}
          onChange={(e) => {
            M(e.target.value);
            S(null);
            C(false);
          }}
        />
      </label>
      <p>
        {groups.length} bookings · {rows.length} item lines
      </p>
      <button
        className="primary"
        disabled={busy || !rows.length}
        onClick={() =>
          act(async () => {
            await excel(groups, "Vaibhavi-Rentals-" + month);
            S(stamp);
            C(false);
          })
        }
      >
        Download monthly Excel
      </button>
      <div className="report-bookings">
        <h2>Bookings by pickup date</h2>
        {!groups.length && <p>No bookings for this month.</p>}
        {[...byPickup.keys()].sort().map((date) => (
          <section className="report-day" key={date}>
            <h3>{bookingDate(date)}</h3>
            {byPickup.get(date).map((group) => (
              <Order key={groupId(group[0])} rows={group} act={act} config={config} busy={busy} />
            ))}
          </section>
        ))}
      </div>
      {month < today().slice(0, 7) && safe.length > 0 && (
        <div className="order">
          <p>{safe.length} closed, settled booking(s) eligible for deletion.</p>
          <button disabled={busy || saved !== stamp} onClick={() => C(true)}>
            Delete completed booking records
          </button>
          {confirm && saved === stamp && (
            <div>
              <p>
                Check your downloaded Excel first. Delete {safe.length} bookings
                permanently? Their PDFs will no longer be available.
              </p>
              <button onClick={() => C(false)}>Keep records</button>{" "}
              <button
                disabled={busy}
                onClick={() =>
                  act(async () => {
                    await db.cleanup(month, safe.flat());
                    C(false);
                    S(null);
                  })
                }
              >
                Confirm permanent deletion
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
export function MonthReminder({ bookings, open }) {
  const [dismiss, D] = useState(
    sessionStorage.getItem("vaibhavi-remind-later"),
  );
  const now = today(),
    month = now.slice(0, 7),
    lastDay = addDays(now, 1).slice(0, 7) !== month;
  const months = [...new Set(bookings.map((b) => b.start.slice(0, 7)))]
    .filter((m) => m < month || (lastDay && m === month))
    .sort()
    .reverse();
  if (!months.length || dismiss === now) return null;
  return (
    <div className="order">
      <strong>Monthly booking report · {months[0]}</strong>
      <p>Download a copy of this month’s bookings and item details.</p>
      <button onClick={() => open(months[0])}>Open monthly report</button>{" "}
      <button
        onClick={() => {
          sessionStorage.setItem("vaibhavi-remind-later", now);
          D(now);
        }}
      >
        Remind me later
      </button>
    </div>
  );
}
