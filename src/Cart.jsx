import React, { useState } from "react";
import { days, money } from "./domain.js";
import { placeOrder } from "./store.js";
import { enquiryText } from "./orders.js";
export function Cart({
  ids,
  products,
  remove,
  clear,
  dates,
  dateControls,
  availabilityReady,
  close,
  config,
}) {
  const [name, setName] = useState(""),
    [phone, setPhone] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [receipt, setReceipt] = useState(null),
    [key, setKey] = useState(null);
  const items = ids.map(
    (id) =>
      products.find((p) => p.id === id) || {
        id,
        name: id,
        availability: "Unavailable",
        price: 0,
      },
  );
  const duration = days(dates.start, dates.end),
    rent = items.reduce((n, p) => n + p.price * duration, 0);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const values = JSON.stringify([ids, dates.start, dates.end, name, phone]),
      ref = key?.values === values ? key.ref : crypto.randomUUID();
    setKey({ values, ref });
    try {
      const rows = await placeOrder(
        ids,
        dates.start,
        dates.end,
        name,
        phone,
        false,
        ref,
      );
      const message = enquiryText(rows),
        url = config.whatsapp
          ? "https://wa.me/" +
            config.whatsapp +
            "?text=" +
            encodeURIComponent(message)
          : "";
      setReceipt({ message, url });
      clear();
      if (url) window.location.assign(url);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="overlay">
      <section
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label="Rental cart"
      >
        <button
          className="close icon"
          onClick={close}
          disabled={busy}
          aria-label="Close cart"
        >
          ×
        </button>
        <h2>Your rental cart</h2>
        {receipt ? (
          <>
            <h3>Enquiry saved · awaiting owner confirmation</h3>
            {receipt.url ? (
              <a className="primary" href={receipt.url}>
                Open WhatsApp again
              </a>
            ) : (
              <p>
                Demo message preview. A shop WhatsApp number has not been
                configured.
              </p>
            )}
            <pre>{receipt.message}</pre>
          </>
        ) : !ids.length ? (
          <p>Your cart is empty. Choose a piece from the collection.</p>
        ) : (
          <form onSubmit={submit}>
            {dateControls}
            {items.map((p) => (
              <div className="cart-line" key={p.id}>
                {p.image && <img src={p.image} alt={p.name} />}
                <div>
                  <strong>{p.name}</strong>
                  {availabilityReady && (
                    <small>
                      {money(p.price)} × {duration} day(s) = {money(p.price * duration)}
                    </small>
                  )}
                  {availabilityReady && p.availability !== "Available" && (
                    <small>{p.availability} for selected dates</small>
                  )}
                </div>
                <button type="button" onClick={() => remove(p.id)}>
                  Remove
                </button>
              </div>
            ))}
            {availabilityReady ? (
              <dl className="billing-summary">
                <div><dt>Rental duration</dt><dd>{duration} day(s)</dd></div>
                <div><dt>Total rent</dt><dd>{money(rent)}</dd></div>
                <div><dt>Estimated total</dt><dd>{money(rent)}</dd></div>
              </dl>
            ) : (
              <p role="status">Choose dates with verified availability to see your estimate.</p>
            )}
            <label>
              Customer name
              <input
                required
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label>
              Mobile number
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </label>
            <button
              className="primary full"
              disabled={
                busy ||
                !availabilityReady ||
                !duration ||
                items.some((p) => p.availability !== "Available")
              }
            >
              {busy
                ? "Saving…"
                : config.whatsapp
                  ? "Enquire on WhatsApp"
                  : "Preview WhatsApp enquiry"}
            </button>
            {error && <p role="alert">{error}</p>}
          </form>
        )}
      </section>
    </div>
  );
}
