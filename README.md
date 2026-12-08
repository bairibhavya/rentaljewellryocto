# Vaibhavi Jewellery Rental

## Open the demo

Extract the ZIP. With Node.js 20.19+ installed, run **Open-Demo.cmd** on Windows, or run `node preview.mjs` in the project folder. Open the localhost address shown. The included production build works without installing packages. The Owner portal link opens the demo dashboard. Demo bookings stay in that browser. Sample photos and prices represent 24 illustrative pieces across eight categories.

## Customer and owner workflow

Choose pickup and return dates, add pieces, and open the bag icon. Rent includes both dates. Submit a single enquiry for the cart. With a shop number configured, WhatsApp opens a prefilled message and the customer taps Send. Without a number, the demo displays the message. Saving a pending enquiry never reserves stock.

Owners confirm the entire enquiry or enter a confirmed walk-in from Bookings. Confirmed dates block overlapping enquiries from becoming bookings. Picked-up pieces remain unavailable until returned. Dashboard lists today's pickups and outstanding returns. Inventory supports individual piece codes and direct component codes for sets. Enter separately rentable physical components by their exact item codes. Inventory descriptions list what each rental includes. Scanner accepts physical QR codes or a typed item code.

Open a booking to download its PDF or Excel, or record the cumulative rent received and deposit still held per item. For a refund reduce the held amount to the balance you still hold. Cancelled bookings require all amounts to be refunded before cleanup.

Reports use pickup month, counting each booking once. The workbook has Bookings and Item details sheets. Report files are generated on the owner's device. A dashboard reminder appears on the last day or on a later visit. Check the final workbook after the month closes. After downloading, the owner can explicitly delete eligible completed bookings for that month. Active bookings, unknown payment balances and unsettled bookings stay in the database. Deletion permanently removes their slips. Older bookings with unrecorded payment history require owner reconciliation.

## Configure a client installation

1. For a new Supabase project, run **supabase.sql** once. For an existing database created from the original Vaibhavi ZIP, back it up and run **upgrade.sql** once instead. Then run **upgrade-v4.sql** for testimonials and deposit-free new bookings. If your existing database already supports grouped enquiries, run only **upgrade-v4.sql**. The full setup script includes both upgrades.
2. Create the owner's Supabase Auth account and insert that user's UUID into public.rental_owners(user_id).
3. Copy .env.example to .env.local. Set VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY (public key only), and VITE_SHOP_WHATSAPP (country code plus shop number, digits only). Never put a service-role key in the frontend.
4. Replace demo stock, descriptions, photos and rates with the shop's own. Edit branding and location in src/main.jsx.
5. Run npm ci, npm test and npm run build. Deploy dist over HTTPS. Environment settings are read at build time. For development run npm run dev.
6. On two devices verify one real enquiry, WhatsApp delivery, owner login, a date conflict, PDF and monthly Excel. Confirm the physical scanner with the client's camera if used.

For a local demo without a hosted service, leave both Supabase variables empty. Confirmed stock, customer data and payments require the shared database for a live installation. The app records payment amounts manually. No payment gateway is configured.


## Address and social links

Copy the settings from .env.example into your environment. Set VITE_SHOP_ADDRESS, VITE_SHOP_INSTAGRAM (handle), VITE_SHOP_FACEBOOK_URL and VITE_SHOP_MAPS_URL to your business details before building or deploying. The included demo omits unconfigured social links. The Terms & Conditions page describes the current enquiry flow and asks customers to confirm policies whose details have not been supplied.

In Owner Portal, open Testimonials to add, edit or delete quotes that the customer has agreed to publish. Demo testimonials stay in the current browser. The Supabase version publishes them to the homepage testimonials section.
