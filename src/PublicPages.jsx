import React, { useEffect, useState } from "react";
import { Gem } from "lucide-react";
import { cloud, listTestimonials } from "./store.js";

const locationName = "Sri Durga Malleswara Swamy Varla Devasthanam";
const locationAddress = "Arjuna Street, Indrakeeladri, Mallikarjunapeta, Vijayawada, Andhra Pradesh 520001";
const destination = "16.5154055,80.605864";
const configuredAddress = import.meta.env.VITE_SHOP_ADDRESS?.trim();
const mapQuery = encodeURIComponent(configuredAddress || destination);
const defaultDirections = "https://www.google.com/maps/dir/?api=1&destination=" + mapQuery;

export const business = {
  address: configuredAddress || locationAddress,
  instagram: import.meta.env.VITE_SHOP_INSTAGRAM?.trim().replace(/^@/, ""),
  facebook: import.meta.env.VITE_SHOP_FACEBOOK_URL?.trim(),
  maps: import.meta.env.VITE_SHOP_MAPS_URL?.trim() || defaultDirections,
};

export function PublicLinks() {
  return (
    <>
      <a href="/?page=collections">Collections</a>
      <a href="/?page=terms">Terms & Conditions</a>
      <a href="/?page=location">Location</a>
    </>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div>
        <a className="brand" href="/"><Gem /> Vaibhavi</a>
        <p>{business.address || <a href="/?page=location">Pickup location</a>}</p>
      </div>
      <nav aria-label="Footer links">
        <PublicLinks />
        {business.instagram && (
          <a href={`https://www.instagram.com/${encodeURIComponent(business.instagram)}/`}>
            Instagram @{business.instagram}
          </a>
        )}
        {business.facebook && <a href={business.facebook}>Facebook</a>}
      </nav>
      <p className="copyright">© {new Date().getFullYear()} Vaibhavi. All rights reserved.</p>
    </footer>
  );
}

const terms = [
  ["Availability and confirmation", "Choose your dates and send an enquiry. A rental is confirmed when Vaibhavi accepts the request."],
  ["Rental estimate", "The estimate uses the daily rental rate and the number of rental days, including pickup and return dates."],
  ["Pickup and return", "Confirm the pickup location, collection time and return arrangements with Vaibhavi before booking."],
  ["Changes, cancellations and item care", "Confirm the applicable cancellation, damage and loss terms with Vaibhavi before accepting your booking."],
];

const titles = { terms: "Terms & Conditions", location: "Location" };

export function PublicPage({ page }) {
  return (
    <>
      <header className="header public-header">
        <a className="brand" href="/" aria-label="Vaibhavi home"><Gem /> Vaibhavi</a>
        <nav aria-label="Main navigation"><PublicLinks /></nav>
      </header>
      <main>
        <div className={page === "terms" ? "public-banner terms-banner" : "public-banner"}>
          <div>
            <h1>{titles[page]}</h1>
            {page === "terms" && <p>Booking, rental estimates and collection details.</p>}
          </div>
        </div>
        {page === "terms" && (
          <div className="terms-layout">
            <section className="terms-clauses" aria-label="Rental policies">
              {terms.map(([title, copy]) => (
                <article key={title}><h2>{title}</h2><p>{copy}</p></article>
              ))}
            </section>
            <aside className="terms-help">
              <h2>Planning your pickup?</h2>
              <p>Check the location and confirm your arrangements with Vaibhavi.</p>
              <a className="primary" href="/?page=location">View Location</a>
            </aside>
          </div>
        )}
        {page === "location" && (
          <section className="public-content location-content">
            <article className="location-card">
              <h2>Vijayawada</h2>
              {!configuredAddress && <p>{locationName}</p>}
              <p>{business.address}</p>
              <iframe
                title="Map of the Vijayawada location"
                src={`https://maps.google.com/maps?q=${mapQuery}&z=16&output=embed`}
                loading="lazy"
                allowFullScreen
              />
              <a className="primary" href={business.maps} target="_blank" rel="noopener noreferrer">
                Open in Google Maps
              </a>
            </article>
          </section>
        )}
      </main>
      <SiteFooter />
    </>
  );
}

const demoReviews = [
  { id: "demo-bridal", name: "Sample bridal booking", quote: "I loved how the temple necklace looked with my wedding saree. The photos made it easier to pick matching earrings." },
  { id: "demo-engagement", name: "Sample engagement booking", quote: "I chose the Kundan set for my engagement and liked that I could check the dates before making an enquiry." },
  { id: "demo-festive", name: "Sample festive booking", quote: "The jhumkas worked with both outfits I packed. Picking a piece for each day was easy." },
];

export function Testimonials() {
  const [reviews, setReviews] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    listTestimonials().then(
      items => { if (active) setReviews(items); },
      () => { if (active) setError(true); },
    );
    return () => { active = false; };
  }, []);

  const showDemo = !cloud && reviews?.length === 0;
  const visibleReviews = showDemo ? demoReviews : reviews;

  return (
    <section className="testimonials">
      <h2>Testimonials</h2>
      {error && <p role="status">Testimonials are temporarily unavailable.</p>}
      {!error && !reviews && <p role="status">Loading testimonials…</p>}
      {showDemo && <p className="review-demo-note">Demo reviews for preview</p>}
      {cloud && reviews?.length === 0 && <p>No testimonials yet.</p>}
      {visibleReviews?.length > 0 && (
        <div className="testimonial-row" role="region" aria-label="Customer reviews" tabIndex={0}>
          {visibleReviews.map(({ id, name, quote }) => (
            <figure key={id}>
              <blockquote>{quote}</blockquote>
              <figcaption>{name}</figcaption>
            </figure>
          ))}
        </div>
      )}
    </section>
  );
}
