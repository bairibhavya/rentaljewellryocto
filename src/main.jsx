import { PublicPage, SiteFooter, Testimonials } from "./PublicPages.jsx";
import { TestimonialAdmin } from "./TestimonialAdmin.jsx";
import { Cart } from "./Cart.jsx";
import { BookingList, WalkIn, Reports, MonthReminder } from "./OwnerTools.jsx";
import { groupId, conflicts } from "./orders.js";
import React, { useEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Gem,
  Search,
  CalendarDays,
  Heart,
  Menu,
  X,
  ShoppingBag,
  ShieldCheck,
  ScanLine,
  LogOut,
  LayoutDashboard,
  Package,
  ClipboardList,
  Plus,
  Check,
  Phone,
  MessageSquareQuote,
  ChevronRight,
} from "lucide-react";
import {
  categories,
  money,
  today,
  addDays,
  days,
  validDates,
  availability,
} from "./domain.js";
import * as db from "./store.js";
import "./style.css";
const CONFIG = {
  brand: "VAIBHAVI",
  whatsapp: (import.meta.env.VITE_SHOP_WHATSAPP || "").replace(/[^0-9]/g, ""),
  phone: "",
};
const formatDate = (d) =>
  new Date(d + "T00:00:00").toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
function Badge({ status }) {
  return (
    <span className={"badge " + status.toLowerCase().replaceAll(" ", "-")}>
      {status}
    </span>
  );
}
const useDates = () => {
  const [start, setStart] = useState(() =>
      [sessionStorage.getItem("vaibhavi-start") || "", today()].sort().at(-1),
    ),
    [end, setEnd] = useState(() =>
      [sessionStorage.getItem("vaibhavi-end") || "", today()].sort().at(-1),
    );
  useEffect(() => {
    sessionStorage.setItem("vaibhavi-start", start);
    sessionStorage.setItem("vaibhavi-end", end);
  }, [start, end]);
  useEffect(() => {
    const id = setInterval(() => {
      const now = today();
      setStart((s) => (s < now ? now : s));
      setEnd((e) => (e < now ? now : e));
    }, 15000);
    return () => clearInterval(id);
  }, []);
  return {
    start,
    end,
    setStart: (v) => {
      setStart(v);
      setEnd((e) => (v > e ? v : e));
    },
    setEnd,
  };
};
function Dates({ dates }) {
  return (
    <div className="dates">
      <label>
        Pickup date
        <input
          type="date"
          min={today()}
          value={dates.start}
          onInput={(e) => dates.setStart(e.currentTarget.value)}
          onChange={(e) => dates.setStart(e.target.value)}
        />
      </label>
      <label>
        Return date
        <input
          type="date"
          min={dates.start}
          value={dates.end}
          onInput={(e) => dates.setEnd(e.currentTarget.value)}
          onChange={(e) => dates.setEnd(e.target.value)}
        />
      </label>
    </div>
  );
}
const featuredCollections = [
  { name: "Temple", image: "/images/temple.webp" },
  { name: "Kundan & Polki", image: "/images/kundan.webp" },
  { name: "Vaddanam", image: "/images/vaddanam.webp" },
];

function FeaturedCollections() {
  return (
    <section className="featured-collections" aria-labelledby="featured-collections-title">
      <div className="featured-heading">
        <h2 id="featured-collections-title">Explore collections</h2>
        <a className="secondary" href="/?page=collections">View All Collections</a>
      </div>
      <div className="featured-grid">
        {featuredCollections.map(({ name, image }) => (
          <a className="featured-card" key={name} href={`/?page=collections&category=${encodeURIComponent(name)}`}>
            <img src={image} alt="" loading="lazy" />
            <h3>{name} <ChevronRight size={20} aria-hidden="true" /></h3>
          </a>
        ))}
      </div>
    </section>
  );
}

function Storefront({ collectionPage, initialWishlist, initialCategory }) {
  const dates = useDates();
  const { start, end } = dates;
  const [availabilityResult, setAvailabilityResult] = useState(null),
    [category, setCategory] = useState(initialCategory),
    [search, setSearch] = useState(""),
    [selected, setSelected] = useState(null),
    [menu, setMenu] = useState(false),
    [favourites, setFavourites] = useState(() =>
      JSON.parse(localStorage.getItem("vaibhavi-favourites") || "[]"),
    ),
    [onlyFav, setOnlyFav] = useState(initialWishlist);
  const datesValid = validDates(start, end);
  const currentResult =
    availabilityResult?.start === start && availabilityResult?.end === end
      ? availabilityResult
      : null;
  const products = currentResult?.products ?? [];
  const error = currentResult?.error;
  const checkingAvailability = datesValid && !currentResult;

  useEffect(() => {
    if (!datesValid) return;
    let alive = true;
    let request = 0;

    async function load() {
      const currentRequest = ++request;
      try {
        const products = await db.availabilityList(start, end);
        if (alive && currentRequest === request) {
          setAvailabilityResult({ start, end, products });
        }
      } catch (e) {
        if (alive && currentRequest === request) {
          setAvailabilityResult({ start, end, error: e.message });
        }
      }
    }
    load();
    const id = setInterval(load, 15000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [start, end, datesValid]);
  const [cart, setCart] = useState(() => {
      try {
        return JSON.parse(sessionStorage.getItem("vaibhavi-cart") || "[]");
      } catch {
        return [];
      }
    }),
    [cartOpen, showCart] = useState(false),
    [availableOnly, setAvailableOnly] = useState(false);
  useEffect(() => {
    sessionStorage.setItem("vaibhavi-cart", JSON.stringify(cart));
  }, [cart]);
  function add(p) {
    if (cart.includes(p.id)) {
      setSelected(null);
      showCart(true);
    } else setCart((old) => (old.includes(p.id) ? old : [...old, p.id]));
  }
  const product = products.find((p) => p.id === selected);
  const filtered = products.filter(
    (p) =>
      (!availableOnly || p.availability === "Available") &&
      (category === categories[0] || p.category === category) &&
      p.name.toLowerCase().includes(search.toLowerCase()) &&
      (!onlyFav || favourites.includes(p.id)),
  );
  function toggle(id) {
    setFavourites((old) => {
      const n = old.includes(id) ? old.filter((x) => x !== id) : [...old, id];
      localStorage.setItem("vaibhavi-favourites", JSON.stringify(n));
      return n;
    });
  }
  function open(p) {
    setSelected(p.id);
  }
  return (
    <>
      <div className="announcement">
        THE WEDDING EDIT <span>✦</span> Rent exquisite jewellery for your
        special day
      </div>
      <header className="header">
        <a className="brand" href="/" aria-label="Vaibhavi home">
          <Gem size={26} />
          <span>
            {CONFIG.brand}
            <small>BRIDAL JEWELS • ON RENT</small>
          </span>
        </a>
        <nav className={menu ? "open" : ""}>
          <a href="/?page=collections" onClick={() => setMenu(false)}>
            Collections
          </a>
          <a href="/?page=terms">Terms & Conditions</a>
          <a href="/?page=location">Location</a>
        </nav>
        <div className="header-tools">
          <button
            className="cart-trigger"
            aria-label={"Open cart, " + cart.length + " items"}
            onClick={() => showCart(true)}
          >
            <ShoppingBag size={20} /> <b>{cart.length}</b>
          </button>
          <button
            className="icon"
            aria-label="Wishlist"
            onClick={() => {
              if (collectionPage) {
                setOnlyFav(!onlyFav);
                document.getElementById("collections")?.scrollIntoView();
              } else {
                location.assign("/?page=collections&wishlist=1");
              }
            }}
          >
            <Heart fill={onlyFav ? "currentColor" : "none"} size={22} />
          </button>
          <a className="owner-link" href="/?owner=1">
            Owner portal
          </a>
          <button
            className="icon mobile-menu"
            onClick={() => setMenu(!menu)}
            aria-label="Menu"
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      <main>
        {collectionPage ? (
            <section className="collection" id="collections">
              {onlyFav && (
                <button
                  type="button"
                  className="secondary back-to-jewellery"
                  onClick={() => {
                    setOnlyFav(false);
                    setAvailableOnly(false);
                    setSearch("");
                    setCategory(categories[0]);
                  }}
                >
                  ← Back to all jewellery
                </button>
              )}
              <div className="section-head">
                <div>
                  <div className="eyebrow">THE JEWELLERY EDIT</div>
                  <h2>
                    Find your <em>perfect piece.</em>
                  </h2>
                </div>
                <p>
                  From heirloom-inspired temple jewellery to royal Kundan, discover
                  pieces for every wedding ceremony.
                </p>
              </div>
              <div className="filterbar">
                <Dates dates={dates} />
                <label className="search">
                  <Search size={19} />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search jewellery"
                  />
                </label>
              </div>
              <div className="chips">
                <button
                  aria-pressed={availableOnly}
                  className={availableOnly ? "active" : ""}
                  onClick={() => setAvailableOnly(!availableOnly)}
                >
                  Available for my dates
                </button>
                {categories.map((c) => (
                  <button
                    key={c}
                    className={c === category ? "active" : ""}
                    onClick={() => setCategory(c)}
                  >
                    {c}
                  </button>
                ))}
              </div>
              <div role="status" className="availability-feedback">
                {!datesValid && <p>Choose a valid rental date range.</p>}
                {checkingAvailability && <p>Checking availability for your dates…</p>}
                {error && <p className="error">Could not verify availability. {error}</p>}
              </div>
              <div className="cards">
                {filtered.map((p) => (
                  <article className="product" key={p.id}>
                    <button className="product-image" onClick={() => open(p)}>
                      {p.image ? (
                        <img src={p.image} alt={p.name} />
                      ) : (
                        <Gem size={72} />
                      )}
                      <Badge status={p.availability} />
                    </button>
                    <button
                      className="wish icon"
                      aria-label={"Save " + p.name}
                      onClick={() => toggle(p.id)}
                    >
                      <Heart
                        size={20}
                        fill={favourites.includes(p.id) ? "currentColor" : "none"}
                      />
                    </button>
                    <div className="product-info">
                      <small>{p.category}</small>
                      <h3>{p.name}</h3>
                      <div className="product-bottom">
                        <span>
                          <b>{money(p.price)}</b> / day
                        </span>
                        <button onClick={() => open(p)}>
                          View details <ChevronRight size={16} />
                        </button>
                      </div>
                      <Ranges item={p} />
                      <button
                        className="secondary full"
                        disabled={
                          p.availability !== "Available" && !cart.includes(p.id)
                        }
                        onClick={() => add(p)}
                      >
                        {cart.includes(p.id) ? "Added · View cart" : p.availability === "Available" ? "Add to cart" : "Unavailable for these dates"}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
              {currentResult && !filtered.length && !error && (
                <p className="empty">
                  No matching pieces. Try another search or category.
                </p>
              )}
              <p className="fineprint">
                Sample collection and pricing are for demonstration. Availability
                reflects selected rental dates.
              </p>
            </section>
        ) : (
          <>
            <section className="hero">
              <div className="hero-text">
                <div className="eyebrow">THE BRIDAL RENTAL ATELIER</div>
                <h1>
                  Jewels for
                  <br />
                  your <em>forever</em>
                  <br />
                  moments.
                </h1>
                <p>
                  Timeless Indian craftsmanship. Extraordinary bridal jewellery.
                  Yours for the celebration, not the commitment.
                </p>
                <a className="primary" href="/?page=collections">
                  Explore the collection
                </a>
                <div className="hero-foot">✦ Curated for Indian weddings</div>
              </div>
              <div className="hero-photo">
                <img
                  src="/images/bride.webp"
                  alt="Bride wearing traditional South Indian temple jewellery"
                />
                <div className="photo-caption">THE TEMPLE COLLECTION <span>01 / BRIDAL</span></div>
              </div>
            </section>
            <section className="trust">
              <div>
                <ShieldCheck /> <span>Curated & quality checked</span>
              </div>
              <div>
                <CalendarDays /> <span>Book your wedding dates</span>
              </div>
              <div>
                <Gem /> <span>Traditional statement pieces</span>
              </div>
            </section>
            <FeaturedCollections />
            <div className="home-testimonials"><Testimonials /></div>
            <section className="how" id="how">
              <div className="eyebrow">SIMPLE, BEAUTIFUL, STRESS-FREE</div>
              <h2>
                Something borrowed, <em>something beautiful.</em>
              </h2>
              <div className="steps">
                {[
                  [
                    Gem,
                    "Choose your jewels",
                    "Discover the perfect pieces for your outfit.",
                  ],
                  [
                    CalendarDays,
                    "Reserve your dates",
                    "Check availability and request your rental.",
                  ],
                  [
                    ShoppingBag,
                    "Wear & return",
                    "Collect your jewellery and return after your celebrations.",
                  ],
                ].map(([Icon, title, body]) => (
                  <div key={title}>
                    <Icon size={28} />
                    <h3>{title}</h3>
                    <p>{body}</p>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
      </main>
      <SiteFooter />
      {product && (
        <div
          className="overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelected(null);
          }}
        >
          <div
            className="dialog"
            role="dialog"
            aria-modal="true"
            aria-label={product.name}
          >
            <button
              className="close icon"
              aria-label="Close"
              onClick={() => setSelected(null)}
            >
              <X />
            </button>
            <div className="detail-image">
              <img src={product.image} alt={product.name} />
            </div>
            <div className="detail">
              <div className="eyebrow">{product.category}</div>
              <h2>{product.name}</h2>
              <Badge status={product.availability} />
              <p>{product.description}</p>
              <Dates dates={dates} />
              <div className="quote">
                <div>
                  <span>Rental · {days(start, end)} day(s)</span>
                  <b>{money(product.price * days(start, end))}</b>
                </div>
                <div>
                  <span>Estimated total</span>
                  <b>{money(product.price * days(start, end))}</b>
                </div>
              </div>
              <Ranges item={product} />
              <button
                className="primary full"
                disabled={
                  product.availability !== "Available" &&
                  !cart.includes(product.id)
                }
                onClick={() => add(product)}
              >
                {cart.includes(product.id)
                  ? "Added · View cart"
                  : "Add to cart"}
              </button>
            </div>
          </div>
        </div>
      )}
      {cartOpen && (
        <Cart
          ids={cart}
          products={products}
          remove={(id) => setCart(cart.filter((x) => x !== id))}
          clear={() => setCart([])}
          dates={dates}
          availabilityReady={Boolean(currentResult && !error)}
          dateControls={<Dates dates={dates} />}
          close={() => showCart(false)}
          config={CONFIG}
        />
      )}
    </>
  );
}
function Ranges({ item }) {
  return item.ranges?.length ? (
    <p className="range">
      {item.ranges.map(([s, e], i) => (
        <small key={i}>
          Booked {formatDate(s)} – {formatDate(e)}
        </small>
      ))}
    </p>
  ) : null;
}
function Scanner({ onCode }) {
  const video = useRef(null);
  const [error, setError] = useState(""),
    [running, setRunning] = useState(false),
    [code, setCode] = useState("");
  const stream = useRef(null),
    tick = useRef(null);
  function stop() {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    clearInterval(tick.current);
    setRunning(false);
  }
  useEffect(
    () => () => {
      stream.current?.getTracks().forEach((t) => t.stop());
      clearInterval(tick.current);
    },
    [],
  );
  async function start() {
    setError("");
    if (!("BarcodeDetector" in window)) {
      setError(
        "Camera QR detection is not supported by this browser. Enter the item code below.",
      );
      return;
    }
    try {
      const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
      stream.current = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
      });
      video.current.srcObject = stream.current;
      await video.current.play();
      setRunning(true);
      tick.current = setInterval(async () => {
        try {
          const hits = await detector.detect(video.current);
          if (hits.length) {
            setCode(hits[0].rawValue);
            onCode(hits[0].rawValue);
            stop();
          }
        } catch {}
      }, 400);
    } catch (e) {
      stop();
      setError(e.message);
    }
  }
  return (
    <div className="scanner">
      <video
        ref={video}
        muted
        playsInline
        style={{ display: running ? "block" : "none" }}
      />
      <button className="secondary" onClick={running ? stop : start}>
        <ScanLine size={18} />
        {running ? "Stop camera" : "Start QR scanner"}
      </button>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onCode(code);
        }}
      >
        <label>
          Jewellery item code
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="VAI-001"
            required
          />
        </label>
        <button className="primary">Find item</button>
      </form>
      {error && <p className="error">{error}</p>}
    </div>
  );
}
function Owner() {
  const [reportMonth, setReportMonth] = useState("");
  const [signed, setSigned] = useState(!!db.session()),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [tab, setTab] = useState("Overview"),
    [data, setData] = useState({ products: [], bookings: [] }),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [code, setCode] = useState(""),
    [search, setSearch] = useState(""),
    [filter, setFilter] = useState("all"),
    [editing, setEditing] = useState(null),
    [busy, setBusy] = useState(false);
  async function refresh() {
    try {
      setData(await db.adminData());
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    if (signed) {
      refresh();
      const i = setInterval(refresh, 15000);
      return () => clearInterval(i);
    }
  }, [signed]);
  async function act(fn) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await fn();
      await refresh();
      setNotice("Saved successfully.");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function login(e) {
    e.preventDefault();
    try {
      await db.login(email, password);
      setSigned(true);
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }
  if (!signed)
    return (
      <div className="login">
        <a className="brand" href="/">
          <Gem /> {CONFIG.brand}
        </a>
        <h2>Owner portal</h2>
        <p>Manage your jewellery rental business.</p>
        <form onSubmit={login}>
          {db.cloud ? (
            <>
              <label>
                Email
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
              <label>
                Password
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>
            </>
          ) : (
            <p className="demo">
              Demo mode — no cloud account required. Do not enter real customer
              data.
            </p>
          )}
          <button className="primary full">
            {db.cloud ? "Sign in" : "Open demo dashboard"}
          </button>
        </form>
        {error && <p className="error">{error}</p>}
        <a href="/">Return to website</a>
      </div>
    );
  const { products, bookings } = data;
  const stockStatus = (p) =>
    !p.active
      ? "Maintenance"
      : conflicts(p, bookings, products, today(), today()).length
        ? "Unavailable"
        : "Available";
  const relevant = bookings.filter(
    (b) =>
      (filter === "all" || b.status === filter) &&
      [b.name, b.phone, b.product_id, b.id, groupId(b), b.item_name]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const item = products.find(
    (p) => p.id.toLowerCase() === code.trim().toLowerCase(),
  );
  function bookingTable(rows) {
    const ids = new Set(rows.map(groupId));
    return (
      <BookingList
        rows={bookings
          .filter((r) => ids.has(groupId(r)))
          .map((r) => ({
            ...r,
            item_name:
              r.item_name ||
              products.find((p) => p.id === r.product_id)?.name ||
              r.product_id,
          }))}
        busy={busy}
        act={act}
        config={CONFIG}
      />
    );
  }
  return (
    <div className="admin">
      <aside>
        <a className="brand" href="/">
          <Gem />{" "}
          <span>
            {CONFIG.brand}
            <small>OWNER STUDIO</small>
          </span>
        </a>
        {[
          [LayoutDashboard, "Overview"],
          [ClipboardList, "Bookings"],
          [Package, "Jewellery"],
          [ScanLine, "Scanner"],
          [CalendarDays, "Reports"],
          [MessageSquareQuote, "Testimonials"],
        ].map(([Icon, t]) => (
          <button
            key={t}
            className={t === tab ? "active" : ""}
            aria-pressed={t === tab}
            onClick={() => {
              setTab(t);
              setSearch("");
              setFilter("all");
            }}
          >
            <Icon size={20} />
            {t}
          </button>
        ))}
        <a href="/">View storefront</a>
        <button
          onClick={() => {
            db.logout();
            setSigned(false);
          }}
        >
          <LogOut size={20} />
          Sign out
        </button>
      </aside>
      <main className="admin-main">
        <div className="admin-title">
          <div>
            <small>JEWELLERY RENTAL MANAGEMENT</small>
            <h1>{tab}</h1>
          </div>
          <Badge status={db.cloud ? "Connected" : "Demo mode"} />
        </div>
        {!db.cloud && (
          <p className="demo">
            Demo mode: data is stored on this browser only. Connect Supabase for
            shared, live inventory.
          </p>
        )}
        {error && <p className="error">{error}</p>}
        {notice && <p className="success">{notice}</p>}
        {tab === "Testimonials" && <TestimonialAdmin />}
        {tab === "Reports" && (
          <Reports
            bookings={bookings.map((r) => ({
              ...r,
              item_name:
                r.item_name ||
                products.find((p) => p.id === r.product_id)?.name ||
                r.product_id,
            }))}
            act={act}
            busy={busy}
            initial={reportMonth}
            config={CONFIG}
          />
        )}
        {tab === "Overview" && (
          <>
            <MonthReminder
              bookings={bookings}
              open={(m) => {
                setReportMonth(m);
                setTab("Reports");
              }}
            />
            <h2>Today's pickups</h2>
            {bookingTable(
              bookings.filter(
                (b) => b.status === "confirmed" && b.start === today(),
              ),
            )}
            <h2>Returns due or overdue</h2>
            {bookingTable(
              bookings.filter(
                (b) => b.status === "picked_up" && b.end <= today(),
              ),
            )}
            <div className="metrics">
              {[
                ["Inventory", products.length],
                [
                  "Pending",
                  bookings.filter((b) => b.status === "pending").length,
                ],
                [
                  "Confirmed",
                  bookings.filter((b) => b.status === "confirmed").length,
                ],
                [
                  "Rented out",
                  bookings.filter((b) => b.status === "picked_up").length,
                ],
                [
                  "Overdue",
                  bookings.filter(
                    (b) => b.status === "picked_up" && b.end < today(),
                  ).length,
                ],
                [
                  "Completed rental value",
                  money(
                    bookings
                      .filter((b) => b.status === "returned")
                      .reduce((sum, b) => sum + b.rent, 0),
                  ),
                ],
              ].map(([l, n]) => (
                <div key={l}>
                  <span>{l}</span>
                  <strong>{n}</strong>
                </div>
              ))}
            </div>
            <h2>Recent bookings</h2>
            {bookingTable(bookings.slice(0, 8))}
          </>
        )}
        {tab === "Bookings" && (
          <>
            <WalkIn products={products} busy={busy} act={act} />
            <div className="toolbar">
              <input
                placeholder="Search customer or item code"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <select
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              >
                {[
                  "all",
                  "pending",
                  "confirmed",
                  "picked_up",
                  "returned",
                  "cancelled",
                ].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
            {bookingTable(relevant)}
          </>
        )}
        {tab === "Jewellery" && (
          <>
            <button
              className="primary"
              onClick={() =>
                setEditing({
                  id: "",
                  name: "",
                  category: "Temple",
                  price: 0,
                  deposit: 0,
                  image: "",
                  description: "",
                  active: true,
                })
              }
            >
              <Plus size={18} /> Add jewellery item
            </button>
            <div className="inventory">
              {products.map((p) => (
                <div key={p.id}>
                  <img src={p.image || "/images/temple.webp"} alt={p.name} />
                  <div>
                    <small>{p.id}</small>
                    <h3>{p.name}</h3>
                    <Badge status={stockStatus(p)} />
                    <p>{money(p.price)} / day</p>
                    <button
                      className="secondary"
                      onClick={() => setEditing({ ...p })}
                    >
                      Edit item
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
        {tab === "Scanner" && (
          <>
            <h2>Scan jewellery QR label</h2>
            <p>
              Find a physical item and verify its booking before handing it over
              or accepting the return.
            </p>
            <Scanner onCode={setCode} />
            {code &&
              (item ? (
                <>
                  <h2>
                    {item.name} · {item.id}
                  </h2>
                  <Badge status={stockStatus(item)} />
                  {bookingTable(
                    bookings.filter(
                      (b) =>
                        b.product_id === item.id &&
                        ["confirmed", "picked_up"].includes(b.status),
                    ),
                  )}
                </>
              ) : (
                <p className="error">Unknown item code: {code}</p>
              ))}
          </>
        )}
        {editing && (
          <div className="overlay">
            <form
              className="edit-form"
              onSubmit={(e) => {
                e.preventDefault();
                act(async () => {
                  await db.updateProduct({
                    ...editing,
                    parts: [
                      ...new Set(
                        (editing.parts || [])
                          .map((x) => x.trim())
                          .filter(Boolean),
                      ),
                    ],
                    id: editing.id.trim().toUpperCase(),
                  });
                  setEditing(null);
                });
              }}
            >
              <button
                type="button"
                className="close icon"
                onClick={() => setEditing(null)}
              >
                <X />
              </button>
              <h2>Edit jewellery</h2>
              <label>
                Included physical item codes (comma separated)
                <input
                  value={(editing.parts || []).join(",")}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      parts: e.target.value.toUpperCase().split(","),
                    })
                  }
                />
              </label>
              {["id", "name", "price", "image", "description"].map(
                (k) => (
                  <label key={k}>
                    {k === "image" ? "Photo URL" : k}
                    <input
                      type={
                        k === "price" ? "number" : "text"
                      }
                      min={0}
                      required={["id", "name", "price"].includes(k)}
                      value={editing[k] || ""}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          [k]: k === "price"
                            ? Number(e.target.value)
                            : e.target.value,
                        })
                      }
                    />
                  </label>
                ),
              )}
              <label>
                Category
                <select
                  value={editing.category}
                  onChange={(e) =>
                    setEditing({ ...editing, category: e.target.value })
                  }
                >
                  {categories.slice(1).map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label className="checkbox">
                <input
                  type="checkbox"
                  checked={editing.active}
                  onChange={(e) =>
                    setEditing({ ...editing, active: e.target.checked })
                  }
                />{" "}
                Active / rentable
              </label>
              <button disabled={busy} className="primary full">
                Save item
              </button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
const params = new URLSearchParams(location.search);
const page = params.get("page");
const requestedCategory = params.get("category");
createRoot(document.getElementById("root")).render(
  params.has("owner") ? <Owner /> :
  ["terms", "location"].includes(page) ? <PublicPage page={page} /> :
  <Storefront
    collectionPage={page === "collections" || (!page && location.hash === "#collections")}
    initialWishlist={params.get("wishlist") === "1"}
    initialCategory={categories.includes(requestedCategory) ? requestedCategory : categories[0]}
  />,
);
