import React, { useEffect, useState } from "react";
import { deleteTestimonial, listTestimonials, saveTestimonial } from "./store.js";

const empty = { name: "", quote: "" };

export function TestimonialAdmin() {
  const [items, setItems] = useState([]);
  const [draft, setDraft] = useState(empty);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [confirmId, setConfirmId] = useState(null);

  useEffect(() => {
    let active = true;
    listTestimonials()
      .then(result => { if (active) setItems(result); })
      .catch(e => { if (active) setError(e.message); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, []);

  async function change(action) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  function submit(event) {
    event.preventDefault();
    change(async () => {
      const saved = await saveTestimonial(draft);
      setItems(items => draft.id
        ? items.map(item => item.id === saved.id ? saved : item)
        : [saved, ...items]);
      setDraft(empty);
    });
  }

  function remove(id) {
    change(async () => {
      await deleteTestimonial(id);
      setItems(items => items.filter(item => item.id !== id));
      if (draft.id === id) setDraft(empty);
      setConfirmId(null);
    });
  }

  return (
    <div className="testimonial-admin">
      {error && <p className="error" role="alert">{error}</p>}
      <form onSubmit={submit}>
        <h2>{draft.id ? "Edit testimonial" : "Add testimonial"}</h2>
        <label>Customer name
          <input required maxLength={80} value={draft.name}
            onChange={event => setDraft({ ...draft, name: event.target.value })} />
        </label>
        <label htmlFor="testimonial-quote">Testimonial</label>
        <textarea id="testimonial-quote" required maxLength={600} rows={4} value={draft.quote}
          onChange={event => setDraft({ ...draft, quote: event.target.value })} />
        <div className="row-actions">
          <button className="primary" disabled={busy}>Save testimonial</button>
          {draft.id && <button type="button" disabled={busy} onClick={() => setDraft(empty)}>Cancel edit</button>}
        </div>
      </form>
      <section aria-label="Published testimonials">
        <h2>Published testimonials</h2>
        {!items.length && !busy && !error && <p>No testimonials yet.</p>}
        {items.map(item => (
          <article key={item.id}>
            <h3>{item.name}</h3>
            <p>{item.quote}</p>
            <div className="row-actions">
              <button disabled={busy} onClick={() => setDraft(item)}>Edit</button>
              {confirmId === item.id ? (
                <>
                  <button disabled={busy} onClick={() => remove(item.id)}>Confirm delete</button>
                  <button disabled={busy} onClick={() => setConfirmId(null)}>Keep testimonial</button>
                </>
              ) : (
                <button disabled={busy} onClick={() => setConfirmId(item.id)}>Delete</button>
              )}
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
