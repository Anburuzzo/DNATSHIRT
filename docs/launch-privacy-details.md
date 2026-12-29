# Launch pack — privacy / terms details needed from Anbu

The in-app Privacy Policy (`app/privacy.tsx`) and Terms (`app/terms.tsx`)
currently only say "contact us through Store support". Before Play Store
launch they need real business details. **Do not publish placeholder text
in the app** — fill these in first, then update both screens and the
"updated" date.

## Details Anbu must give (one reply is enough)

1. Business / legal name: `[e.g. DNA TSHIRT, proprietor name if any]`
2. Business address (full, with PIN code): `[address]`
3. Support email (public, checked daily): `[email]`
4. Support phone / WhatsApp (optional but recommended): `[phone]`
5. Grievance officer name + email (required for Indian e-commerce rules;
   can be Anbu himself): `[name] / [email]`
6. GSTIN (only if registered; otherwise write "not registered"): `[GSTIN]`
7. Return window in days (e.g. 7 days from delivery): `[days]`
8. Refund time after approval (e.g. 5–7 working days): `[days]`
9. Delivery time estimate (e.g. 3–7 working days, India): `[days]`
10. Delivery charge + free-shipping threshold to confirm in admin
    settings (currently ₹50 shown at checkout): `[confirm]`

## Where each detail goes

- Privacy Policy → new "Contact & grievance" section: business name,
  address, support email, grievance officer.
- Terms → "Contact" section: same details; "Delivery" and
  "Returns & refunds" sections: the confirmed days from items 7–9.
- Play Console → Store listing: support email + privacy policy URL
  (a public web URL is also required; the in-app screen alone is not
  enough — host the same text on a simple web page before submitting).
- Play Console → Data safety form: account info, address, phone,
  orders, payment status via Razorpay, notifications — match the
  Privacy Policy wording exactly.

## Also in the launch pack (not code)

- Razorpay: live Key ID in GitHub Actions secret (Anbu adds it himself),
  live keys + webhook secret in Vercel, `payment.captured` webhook in
  the Razorpay dashboard, then one real small payment test.
- Version bump for the store build (versionCode / version) at release time.
