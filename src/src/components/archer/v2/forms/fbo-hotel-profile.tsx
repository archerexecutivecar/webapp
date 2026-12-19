"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { clean, useSubmit } from "@/lib/booking-api";
import { Agree, btnPrimary, Chip, Crumbs, Done, doneP, FormErrors, FormShell, Ref } from "@/components/archer/v2/forms/form-kit";
import { HEAD } from "@/components/archer/v2/tokens";

type Obj = Record<string, string>;
type FieldDef = { key: string; label: string; type?: string; ph?: string; ac?: string; options?: string[]; area?: boolean; wide?: boolean };
type Person = { id: number; f: Obj; notify: string; shift: string };

const PROPERTY_TYPES = ["Private FBO", "Hotel or resort", "Private club or residence", "Other"];
const ROLES = ["Chief Concierge", "Concierge", "Front Desk Agent", "Front Office Manager", "General Manager", "FBO Customer Service Rep", "FBO Manager", "Other"];
const VEH = [
  "Chevrolet Traverse · Executive Class",
  "Chevrolet Suburban · Executive Class",
  "Mercedes-Benz Sprinter · Executive Class",
  "Lincoln Aviator · 1st Class",
  "Cadillac Escalade · 1st Class",
  "Executive Sprinter · 1st Class",
];
const TIER = ["Tier 1", "Tier 2", "Tier 3", "Tier 4"];
const APP = "Get the app";

const PROPERTY_FIELDS: FieldDef[] = [
  { key: "type", label: "Type of property", options: PROPERTY_TYPES },
  { key: "name", label: "Property name", ac: "organization" },
  { key: "brand", label: "Brand or management company (optional)" },
  { key: "address", label: "Address", ac: "street-address" },
  { key: "city", label: "City, state, ZIP" },
  { key: "phone", label: "Main desk phone", type: "tel" },
  { key: "deskEmail", label: "Desk email for confirmations", type: "email" },
  { key: "hours", label: "Desk hours", ph: "e.g. Open 24/7, or 6am to midnight" },
  { key: "airports", label: "Airports and FBOs your guests use", ph: "e.g. TEB, MMU, EWR" },
  { key: "staging", label: "Where should drivers wait?", area: true, ph: "Porte-cochere, valet lane, FBO lobby, ramp gate, guest parking…" },
];

const CONTACT_FIELDS: FieldDef[] = [
  { key: "first", label: "First name", ac: "given-name" },
  { key: "last", label: "Last name", ac: "family-name" },
  { key: "role", label: "Role", options: ROLES },
  { key: "mobile", label: "Mobile", type: "tel", ac: "tel" },
  { key: "email", label: "Email", type: "email", ac: "email" },
];

const STANDARDS_FIELDS: FieldDef[] = [
  { key: "vehicle", label: "Usual vehicle for guests", options: VEH },
  { key: "tier", label: "Usual tier", options: TIER },
  { key: "amenities", label: "In the car for every guest", area: true, ph: "Water, chargers, umbrella, a welcome card, newspapers…" },
  { key: "ramp", label: "Ramp or planeside access notes (FBOs)", wide: true, ph: "Escort rules, ramp badge, where the car may park on the ramp" },
  { key: "vip", label: "VIP or repeat guest notes (optional)", area: true, ph: "Guests who always get a higher tier, a certain vehicle or a favorite driver" },
];

const BILLING_FIELDS: FieldDef[] = [
  { key: "contact", label: "Billing contact name" },
  { key: "email", label: "Invoice email", type: "email" },
  { key: "phone", label: "Billing phone", type: "tel" },
  { key: "address", label: "Billing address", wide: true },
  { key: "po", label: "House account, PO or reference (optional)" },
  { key: "receipts", label: "Send receipts to", ph: "One or more emails" },
];

const small = "rounded-sm border border-white/[0.18] bg-[#121212] px-[13px] py-3 text-[15px] text-white [color-scheme:dark]";

function FieldGrid({ defs, values, onChange }: { defs: FieldDef[]; values: Obj; onChange: (k: string, v: string) => void }) {
  return (
    <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr))]">
      {defs.map((f) => (
        <label key={f.key} className={`flex flex-col gap-1.5 text-[13px] text-[#C9C3BB] ${f.wide || f.area ? "[grid-column:1/-1]" : ""}`}>
          {f.label}
          {f.options ? (
            <select value={values[f.key] ?? ""} onChange={(e) => onChange(f.key, e.target.value)} className={small}>
              {f.options.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          ) : f.area ? (
            <textarea rows={3} value={values[f.key] ?? ""} placeholder={f.ph} onChange={(e) => onChange(f.key, e.target.value)} className={`${small} resize-y`} />
          ) : (
            <input type={f.type ?? "text"} value={values[f.key] ?? ""} placeholder={f.ph} autoComplete={f.ac ?? "off"} onChange={(e) => onChange(f.key, e.target.value)} className={small} />
          )}
        </label>
      ))}
    </div>
  );
}

function ChipRow({ label, list, value, onPick, app }: { label: string; list: string[]; value: string; onPick: (v: string) => void; app?: boolean }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-[13px] text-[#C9C3BB]">{label}</span>
      <div className="flex flex-wrap gap-2.5">
        {list.map((x) => (app && x === APP ? (
          <button key={x} type="button" aria-pressed={value === x} onClick={() => onPick(x)} className={`min-h-11 cursor-pointer rounded-sm border border-[#E87722] bg-[#E87722] px-4 py-2.5 text-[14px] font-semibold tracking-[0.04em] text-[#121212] ${value === x ? "shadow-[0_0_0_2px_#121212,0_0_0_4px_#E87722]" : ""}`}>
            {value === x ? "✓ GET THE APP" : "GET THE APP"}
          </button>
        ) : (
          <Chip key={x} on={value === x} onClick={() => onPick(x)}>{x}</Chip>
        )))}
      </div>
    </div>
  );
}

function Card({ n, title, help, children, label }: { n: string; title: string; help: string; children: ReactNode; label?: string }) {
  return (
    <section aria-label={label ?? title} className="flex flex-col gap-4 border border-white/10 bg-[#1E1E1E] p-5 md:p-7">
      <div className="flex flex-col gap-1">
        <span className="text-[13px] font-semibold text-[#E87722]">{n}</span>
        <h2 className="m-0 text-[24px]" style={HEAD}>{title}</h2>
        <p className="m-0 text-[15px] text-[#C9C3BB]">{help}</p>
      </div>
      {children}
    </section>
  );
}

const newPerson = (id: number): Person => ({ id, f: { role: "Concierge" }, notify: "Rides they book", shift: "Day" });
const filled = (o: Obj, keys: string[]) => keys.filter((k) => (o[k] || "").trim()).length;

export function FboHotelProfile() {
  const [prop, setProp] = useState<Obj>({ type: PROPERTY_TYPES[1] });
  const [contact, setContact] = useState<Obj>({ role: ROLES[0] });
  const [standards, setStandards] = useState<Obj>({ vehicle: VEH[1], tier: "Tier 2" });
  const [billing, setBilling] = useState<Obj>({});
  const [preferredContact, setPreferredContact] = useState("Text");
  const [sign, setSign] = useState("Always");
  const [bags, setBags] = useState("Always");
  const [payer, setPayer] = useState("Our house account");
  const [method, setMethod] = useState("Monthly invoice");
  const [people, setPeople] = useState<Person[]>([newPerson(1)]);
  const [nextId, setNextId] = useState(2);
  const [agree, setAgree] = useState(false);

  const { submit, busy, errors, reference } = useSubmit("/partner-profiles");
  const done = reference !== null;

  const setP = (k: string, v: string) => setProp((x) => ({ ...x, [k]: v }));
  const setC = (k: string, v: string) => setContact((x) => ({ ...x, [k]: v }));
  const setS = (k: string, v: string) => setStandards((x) => ({ ...x, [k]: v }));
  const setB = (k: string, v: string) => setBilling((x) => ({ ...x, [k]: v }));
  const patchPerson = (id: number, fn: (p: Person) => Person) => setPeople((ps) => ps.map((p) => (p.id === id ? fn(p) : p)));

  const named = people.filter((p) => (p.f.name || "").trim()).length;
  const st = (n: number, of: number) => ({ v: n >= of ? "Complete" : `${n} of ${of}`, on: n >= of });
  const checklist = [
    { k: "1 · Property", ...st(filled(prop, ["name", "address", "city", "phone"]), 4) },
    { k: "2 · Main contact", ...st(filled(contact, ["first", "last", "mobile", "email"]), 4) },
    { k: "3 · Booking team", v: named ? `${named} saved` : "None yet", on: named > 0 },
    { k: "4 · Guest standards", ...st(filled(standards, ["vehicle", "tier", "amenities"]), 3) },
    { k: "5 · Billing", ...st(filled(billing, ["contact", "email", "address"]) + (method === "Monthly invoice" ? 1 : 0), 4) },
  ];

  const send = async () => {
    const payload = clean({
      property_type: prop.type,
      property_name: prop.name,
      brand: prop.brand,
      address: prop.address,
      city: prop.city,
      phone: prop.phone,
      desk_email: prop.deskEmail,
      desk_hours: prop.hours,
      airports: prop.airports,
      staging_notes: prop.staging,
      first_name: contact.first,
      last_name: contact.last,
      role: contact.role,
      mobile: contact.mobile,
      email: contact.email,
      preferred_contact: preferredContact,
      people: people
        .filter((p) => (p.f.name || "").trim())
        .map((p) => clean({ name: p.f.name, role: p.f.role, mobile: p.f.mobile, email: p.f.email, notify: p.notify, shift: p.shift })),
      standards: clean({
        sign,
        bags,
        vehicle: standards.vehicle,
        tier: standards.tier,
        amenities: standards.amenities,
        ramp: standards.ramp,
        vip: standards.vip,
      }),
      billing: clean({
        payer,
        method,
        contact: billing.contact,
        email: billing.email,
        phone: billing.phone,
        address: billing.address,
        po: billing.po,
        receipts: billing.receipts,
      }),
      terms_accepted: agree,
    });

    const ref = await submit(payload);
    if (ref && typeof window !== "undefined") {
      try {
        window.localStorage.setItem(
          "archer_fbo_partner",
          JSON.stringify({
            reference: ref,
            property_name: prop.name,
            property_type: prop.type,
            contact_name: `${contact.first ?? ""} ${contact.last ?? ""}`.trim(),
            contact_role: contact.role,
            mobile: contact.mobile,
            email: contact.email,
            vehicle: standards.vehicle,
            tier: standards.tier,
            sign,
            bags,
            amenities: standards.amenities,
            vip: standards.vip,
            payer,
          }),
        );
      } catch {
        // Ignore storage quota errors
      }
    }
  };

  if (done) {
    return (
      <FormShell>
        <Done title="Your partner account is saved." backHref="/book/fbo-hotel" backLabel="Book a guest ride now">
          <p className={doneP}>
            Partner account <Ref>{reference}</Ref> is now in Archer&apos;s client list, with {people.length} {people.length === 1 ? "person" : "people"} on your booking team. Every guest ride from here on is prefilled, and you can edit the account any time.
          </p>
        </Done>
      </FormShell>
    );
  }

  return (
    <FormShell>
      <Crumbs items={[["Private FBO & Hotel Concierge", "/services/fbo-hotel-concierge"]]} current="Partner profile" />
      <div className="mb-7 flex flex-col gap-2">
        <span className="text-[12px] font-medium tracking-[0.26em] text-[#E87722]">STEP 1 OF 2 · YOUR ARCHER PARTNER PROFILE</span>
        <h1 className="m-0 text-[34px] leading-[1.1] md:text-[42px]" style={HEAD}>Become an Archer partner</h1>
        <p className="m-0 max-w-[760px] text-[17px] text-[#C9C3BB]">
          Tell us once about your property, your desk team and how your guests should be looked after. Archer saves it to your partner account, so every guest ride is prefilled. Next step: book a guest ride.
        </p>
      </div>

      <div className="flex flex-wrap items-start gap-8">
        <form onSubmit={(e) => { e.preventDefault(); void send(); }} noValidate className="flex min-w-0 flex-[999_1_560px] flex-col gap-7">
          <FormErrors errors={errors} />

          <Card n="1 · PROPERTY" title="Your property" help="Where your guests are coming from or going to, and where our drivers should wait.">
            <FieldGrid defs={PROPERTY_FIELDS} values={prop} onChange={setP} />
          </Card>

          <Card n="2 · MAIN CONTACT" title="Main contact" help="The person Archer calls about the account. Everyone who books goes in your booking team below.">
            <FieldGrid defs={CONTACT_FIELDS} values={contact} onChange={setC} />
            <ChipRow label="Best way to reach you" list={["Text", "Call", "Email"]} value={preferredContact} onPick={setPreferredContact} />
          </Card>

          <Card n="3 · BOOKING TEAM" title="Your booking team" help="Add everyone at your desk who books cars for guests: concierges, front desk agents, FBO customer service reps and managers.">
            {people.map((p, i) => (
              <div key={p.id} className="flex flex-col gap-3.5 border border-white/10 border-l-[3px] border-l-[#E87722] bg-[#1A1A1A] p-4 md:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[18px] font-semibold" style={HEAD}>
                    {(p.f.name || `Team member ${i + 1}`) + (p.f.role ? ` · ${p.f.role}` : "")}
                  </span>
                  {people.length > 1 && (
                    <button type="button" onClick={() => setPeople((ps) => ps.filter((x) => x.id !== p.id))} className="min-h-9 cursor-pointer rounded-sm border border-white/20 px-3 py-1.5 text-[13px] text-[#B3ADA5]">
                      Remove
                    </button>
                  )}
                </div>
                <FieldGrid
                  defs={[
                    { key: "name", label: "Full name" },
                    { key: "role", label: "Role", options: ROLES },
                    { key: "mobile", label: "Mobile", type: "tel" },
                    { key: "email", label: "Email", type: "email" },
                  ]}
                  values={p.f}
                  onChange={(k, v) => patchPerson(p.id, (x) => ({ ...x, f: { ...x.f, [k]: v } }))}
                />
                <ChipRow label="Send ride updates to them for" list={[APP, "All rides", "Rides they book", "No updates"]} value={p.notify} onPick={(v) => patchPerson(p.id, (x) => ({ ...x, notify: v }))} app />
                <ChipRow label="Usual shift" list={["Day", "Evening", "Overnight"]} value={p.shift} onPick={(v) => patchPerson(p.id, (x) => ({ ...x, shift: v }))} />
              </div>
            ))}
            <div>
              <button type="button" onClick={() => { setPeople((ps) => [...ps, newPerson(nextId)].slice(0, 20)); setNextId((n) => n + 1); }} className="min-h-12 cursor-pointer rounded-sm border border-dashed border-white/30 px-5 py-3 text-[15px] text-[#E87722]">
                + Add a team member
              </button>
            </div>
          </Card>

          <Card n="4 · GUEST STANDARDS" title="Your guest standards" help="How your guests should be looked after. Every driver sees this before pickup.">
            <ChipRow label="Greet guests with a name sign" list={["Always", "Only at airports and FBOs", "Never"]} value={sign} onPick={setSign} />
            <ChipRow label="Driver handles the bags" list={["Always", "On request"]} value={bags} onPick={setBags} />
            <FieldGrid defs={STANDARDS_FIELDS} values={standards} onChange={setS} />
          </Card>

          <Card n="5 · BILLING" title="Billing" help="Set this once. Each guest ride is billed this way unless you choose otherwise when you book.">
            <ChipRow label="Who pays?" list={["Our house account", "The guest's own card", "Depends on the guest"]} value={payer} onPick={setPayer} />
            <ChipRow label="How?" list={["Monthly invoice", "Card on file"]} value={method} onPick={setMethod} />
            <FieldGrid defs={BILLING_FIELDS} values={billing} onChange={setB} />
            <p className="m-0 text-[13px] text-[#8E8880]">
              Card payments are processed securely through Archer&apos;s Stripe integration and never stored on this website. House-account invoicing is activated upon Archer admin approval.
            </p>
          </Card>

          <Agree checked={agree} onChange={setAgree}>
            I&apos;m authorized to book rides and arrange billing for guests of this property, and I agree to Archer&apos;s booking terms, cancellation and privacy policy.
          </Agree>

          <div className="flex flex-wrap items-center gap-4">
            <button type="submit" disabled={busy || !agree} className={btnPrimary}>
              {busy ? "Saving…" : "Save partner profile"}
            </button>
            <Link href="/book/fbo-hotel" className="text-[15px] text-[#C9C3BB] hover:text-white">
              Skip for now and book a guest ride
            </Link>
          </div>
        </form>

        <aside aria-label="Your partner profile" className="flex w-full flex-col gap-3.5 border border-white/10 bg-[#1E1E1E] p-6 md:sticky md:top-6 md:flex-[1_1_320px]">
          <span className="text-[13px] font-medium tracking-[0.2em] text-[#E87722]">YOUR ARCHER PARTNER PROFILE</span>
          <div>
            <div className="text-[22px] font-bold" style={HEAD}>{prop.name || "Your property"}</div>
            <div className="text-[14px] text-[#B3ADA5]">{[prop.type, prop.city].filter(Boolean).join(" · ") || "FBO or hotel"}</div>
          </div>
          {checklist.map((c) => (
            <div key={c.k} className="flex justify-between gap-3 border-t border-white/[0.08] pt-2.5 text-[15px] text-[#C9C3BB]">
              <span>{c.k}</span>
              <span className={c.on ? "text-[#E87722]" : "text-[#8E8880]"}>{c.v}</span>
            </div>
          ))}
          <div className="border border-[#E87722] bg-[#121212] p-3 text-[14px] text-[#EDE8E1]">
            <strong className="text-white">Saved to Archer&apos;s client list.</strong> Your dedicated dispatch team sees your property&apos;s standards on every guest ride, and every booking is prefilled.
          </div>
        </aside>
      </div>
    </FormShell>
  );
}
