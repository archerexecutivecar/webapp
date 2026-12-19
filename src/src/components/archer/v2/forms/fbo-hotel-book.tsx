"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { clean, useSubmit } from "@/lib/booking-api";
import {
  Agree,
  btnGhost,
  btnPrimary,
  Chip,
  Crumbs,
  Done,
  doneP,
  Field,
  Fieldset,
  FormErrors,
  FormShell,
  Grid,
  inputCls,
  MobileTotal,
  Ref,
  StepLabels,
  Text,
  Title,
  TwoCol,
} from "@/components/archer/v2/forms/form-kit";
import { FEE, money, useRates, type Cls, type Size } from "@/components/archer/v2/forms/pricing";
import { HEAD } from "@/components/archer/v2/tokens";

type RideType = "fbo_in" | "fbo_out" | "airport_in" | "airport_out" | "p2p" | "hourly";
type Ride = { id: number; type: RideType; hours: number; date: string; time: string; from: string; to: string };

const SVC_CHARGE = 24.95;
const NAMES: Record<string, string> = {
  "exec|sedan": "Traverse",
  "exec|suv": "Suburban",
  "exec|van": "Sprinter",
  "first|sedan": "Aviator",
  "first|suv": "Escalade",
  "first|van": "Executive Sprinter",
};
const VEH_OPTS: [string, string][] = [
  ["exec|sedan", "Chevrolet Traverse · Executive Class"],
  ["exec|suv", "Chevrolet Suburban · Executive Class"],
  ["exec|van", "Mercedes-Benz Sprinter · Executive Class"],
  ["first|sedan", "Lincoln Aviator · 1st Class"],
  ["first|suv", "Cadillac Escalade · 1st Class"],
  ["first|van", "Executive Sprinter · 1st Class"],
];
const VEH_LABEL_TO_KEY: Record<string, string> = Object.fromEntries(VEH_OPTS.map(([k, v]) => [v, k]));

const TYPE_LABEL: Record<RideType, string> = {
  fbo_in: "Private aviation pickup",
  fbo_out: "Private aviation drop-off",
  airport_in: "Airport pickup",
  airport_out: "Airport drop-off",
  p2p: "Point to point",
  hourly: "Hourly",
};

const LAB: Record<RideType, [string, string, string, string, string]> = {
  fbo_in: ["Arrival time", "FBO & tail number", "e.g. Signature TEB · N123AB", "Drop-off address", "Hotel, home or venue"],
  fbo_out: ["Pickup time", "Pickup address", "Hotel, home or venue", "FBO & tail number", "e.g. Atlantic MMU · N456CD"],
  airport_in: ["Landing time", "Airline & flight number", "e.g. UA 1234 into EWR", "Drop-off address", "Office, hotel or home"],
  airport_out: ["Pickup time", "Pickup address", "Office, hotel or home", "Airport & flight number", "e.g. JFK · DL 402"],
  p2p: ["Pickup time", "Pickup address", "Street, city or venue", "Drop-off address", "Street, city or venue"],
  hourly: ["Start time", "Start address", "Where the day begins", "First destination", "First meeting or stop"],
};

const WHO_PRESETS: Record<string, { label: string; rides: RideType[] }> = {
  jet_in: { label: "Arriving by private jet", rides: ["fbo_in"] },
  stay: { label: "Hotel stay: arrival and departure", rides: ["airport_in", "airport_out"] },
  jet_out: { label: "Departing by private jet", rides: ["fbo_out"] },
  night: { label: "A night out", rides: ["hourly"] },
};

export function FboHotelBook() {
  const { HR, PP, driverTiers } = useRates();
  const [step, setStep] = useState(1);
  const [who, setWho] = useState("jet_in");
  const [partnerRef, setPartnerRef] = useState("");
  const [propertyName, setPropertyName] = useState("");
  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [passengers, setPassengers] = useState("2");
  const [bags, setBags] = useState("2");
  const [tier, setTier] = useState(2);
  const [veh, setVeh] = useState("first|suv");
  const [standards, setStandards] = useState(
    "Name sign in the lobby or at the aircraft. Bags handled by the driver. Bottled water, phone chargers and an umbrella in the trunk.",
  );
  const [roomOrRef, setRoomOrRef] = useState("");
  const [tailNumber, setTailNumber] = useState("");
  const [rides, setRides] = useState<Ride[]>([{ id: 1, type: "fbo_in", hours: 4, date: "", time: "", from: "", to: "" }]);
  const [nextId, setNextId] = useState(2);

  const [bookedByName, setBookedByName] = useState("");
  const [bookedByMobile, setBookedByMobile] = useState("");
  const [bookedByEmail, setBookedByEmail] = useState("");
  const [notify, setNotify] = useState("both");
  const [billing, setBilling] = useState("house");
  const [notes, setNotes] = useState("");
  const [agree, setAgree] = useState(false);

  const { submit, busy, errors, reference } = useSubmit("/booking-requests");
  const done = reference !== null;

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem("archer_fbo_partner");
      if (!raw) return;
      const saved = JSON.parse(raw) as Record<string, string>;
      if (saved.reference) setPartnerRef(saved.reference);
      if (saved.property_name) setPropertyName(saved.property_name);
      if (saved.contact_name) setBookedByName(saved.contact_name);
      if (saved.mobile) setBookedByMobile(saved.mobile);
      if (saved.email) setBookedByEmail(saved.email);
      if (saved.vehicle && VEH_LABEL_TO_KEY[saved.vehicle]) setVeh(VEH_LABEL_TO_KEY[saved.vehicle]);
      if (saved.tier) {
        const m = saved.tier.match(/\d+/);
        if (m) setTier(Number(m[0]));
      }
      const stdParts = [
        saved.sign ? `Name sign: ${saved.sign}.` : "",
        saved.bags ? `Bags: ${saved.bags}.` : "",
        saved.amenities ?? "",
        saved.vip ?? "",
      ].filter(Boolean);
      if (stdParts.length > 0) setStandards(stdParts.join(" "));
      if (saved.payer === "The guest's own card") setBilling("guest");
    } catch {
      // Ignore invalid local storage
    }
  }, []);

  useEffect(() => {
    if (driverTiers.length > 0 && !driverTiers.some((t) => t.id === tier)) {
      setTier(driverTiers[0].id);
    }
  }, [driverTiers, tier]);

  const [cls, size] = veh.split("|") as [Cls, Size];
  const t = Math.max(0, tier - 1);
  const priceOf = (r: Ride) => {
    if (r.type === "hourly" || size === "van") {
      const h = r.type === "hourly" ? Math.max(4, r.hours) : 4;
      return HR[cls][size][t] * h;
    }
    return PP[cls][size]![t];
  };

  const sum = rides.reduce((a, r) => a + priceOf(r), 0);
  const fees = rides.length * FEE;
  const total = Math.round((sum + fees + SVC_CHARGE) * 100) / 100;
  const patch = (id: number, p: Partial<Ride>) => setRides(rides.map((r) => (r.id === id ? { ...r, ...p } : r)));

  const send = async () => {
    const [first, ...rest] = bookedByName.trim().split(/\s+/);
    await submit(
      clean({
        request_type: "fbo_hotel",
        partner_reference: partnerRef || undefined,
        property_name: propertyName || undefined,
        guest_name: guestName,
        guest_phone: guestPhone || undefined,
        vehicle: veh,
        passengers: Number(passengers) || 1,
        bags: Number(bags) || 0,
        tier,
        standards_notes: standards,
        room_or_ref: roomOrRef || undefined,
        tail_number: tailNumber || undefined,
        rides: rides.map((r) =>
          clean({
            type: r.type,
            date: r.date,
            time: r.time,
            from: r.from,
            to: r.to,
            hours: r.type === "hourly" ? Math.max(4, r.hours) : undefined,
          }),
        ),
        notify,
        billing,
        special_requests: notes || undefined,
        first_name: first || "",
        last_name: rest.join(" "),
        phone: bookedByMobile,
        email: bookedByEmail,
        terms_accepted: agree,
      }),
    );
  };

  if (done) {
    return (
      <FormShell>
        <Done title="Your guest is in good hands." backHref="/services/fbo-hotel-concierge" backLabel="Back to Private FBO & Hotel Concierge">
          <p className={doneP}>
            Booking reference <Ref>{reference}</Ref>. Your dedicated dispatch team will confirm each ride, driver and vehicle with your desk, and your driver will greet your guest by name.
          </p>
          <p className={doneP}>Thank you for trusting Archer with your guests.</p>
        </Done>
      </FormShell>
    );
  }

  const aside = (
    <aside id="estimate" aria-label="The guest's rides at a glance" className="flex w-full flex-col gap-3.5 border border-white/10 bg-[#1E1E1E] p-5 md:flex-[1_1_340px] md:p-7">
      <MobileTotal total={money(total)} label="Estimated total" />
      <span className="text-[13px] font-medium tracking-[0.2em] text-[#E87722]">THE GUEST&apos;S RIDES AT A GLANCE</span>
      <div className="flex justify-between gap-4 text-[15px] text-[#C9C3BB]">
        <span>Guest vehicle</span>
        <span className="text-right text-white">{NAMES[veh]} · Tier {tier}</span>
      </div>
      {rides.map((r, i) => (
        <div key={r.id} className="flex justify-between gap-4 text-[15px] text-[#C9C3BB]">
          <span>Ride {i + 1} · {TYPE_LABEL[r.type]}{r.type === "hourly" ? ` (${Math.max(4, r.hours)} hrs)` : ""}</span>
          <span className="text-white">{money(priceOf(r))}</span>
        </div>
      ))}
      <div className="flex justify-between gap-4 text-[15px] text-[#C9C3BB]">
        <span>Booking fees ($10 per ride)</span>
        <span className="text-white">{money(fees)}</span>
      </div>
      <div className="flex justify-between gap-4 text-[15px] text-[#C9C3BB]">
        <span>Service charge (per booking)</span>
        <span className="text-white">{money(SVC_CHARGE)}</span>
      </div>
      {rides.some((r) => r.type === "fbo_in") && (
        <div className="flex justify-between gap-4 text-[15px] text-[#C9C3BB]">
          <span>Meet-and-greet at the FBO</span>
          <span className="text-right text-white">Complimentary</span>
        </div>
      )}
      <div className="flex justify-between gap-4 text-[15px] text-[#C9C3BB]">
        <span>Gratuity</span>
        <span className="text-right text-white">20% suggested, not included</span>
      </div>
      <div className="flex items-baseline justify-between gap-4 border-t border-white/[0.12] pt-3.5">
        <span className="text-[18px]" style={HEAD}>Estimated total</span>
        <span className="text-[30px] font-bold" style={HEAD}>{money(total)}</span>
      </div>
      <p className="m-0 text-[13px] text-[#8E8880]">
        Estimate only. NJ airports and NJ FBOs use the trip fare; JFK, LGA, PHL and Sprinters are billed hourly with a 4-hour minimum. Your dispatch team confirms every ride and final price.
      </p>
      <div className="border border-[#E87722] bg-[#121212] p-3 text-[14px] text-[#EDE8E1]">
        <strong className="text-white">A team of dedicated dispatchers for your desk.</strong> We keep you updated on every pickup and drop-off.
      </div>
    </aside>
  );

  return (
    <FormShell>
      <Crumbs items={[["Private FBO & Hotel Concierge", "/services/fbo-hotel-concierge"]]} current="Book a guest ride" />
      <div className="mb-7 flex flex-col gap-2">
        <span className="text-[12px] font-medium tracking-[0.26em] text-[#E87722]">PRIVATE FBO &amp; HOTEL CONCIERGE</span>
        <Title>Book a guest ride</Title>
        <p className="m-0 max-w-[720px] text-[17px] text-[#C9C3BB]">
          Add your guest and every ride they need during their stay. Our dispatch team confirms each one with your desk.
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-6 text-[14px] font-medium tracking-[0.12em]">
          <Link href="/book/fbo-hotel/profile" className="text-[#8E8880] hover:text-white">
            0 · PARTNER PROFILE {partnerRef ? "✓" : ""}
          </Link>
          <StepLabels step={step} labels={["1 · GUEST & RIDES", "2 · BOOKED BY & BILLING"]} />
        </div>
      </div>

      <TwoCol
        aside={aside}
        main={(
          <>
            <FormErrors errors={errors} />

            {step === 1 ? (
              <>
                <div className="flex flex-col gap-3 border border-white/[0.12] border-l-[3px] border-l-[#E87722] bg-[#1E1E1E] p-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-[15px] text-[#C9C3BB]">
                      {propertyName ? (
                        <>Booking for <strong className="text-white">{propertyName}</strong>{partnerRef ? ` (${partnerRef})` : ""}</>
                      ) : (
                        <>Booking a guest ride · <Link href="/book/fbo-hotel/profile" className="text-[#E87722]">Set up your partner profile to prefill</Link></>
                      )}
                    </span>
                    <Link href="/book/fbo-hotel/profile" className="text-[14px] text-[#E87722]">
                      {partnerRef ? "Edit partner profile" : "Become a partner"}
                    </Link>
                  </div>
                  <span className="text-[14px] text-[#C9C3BB]">Start with a common request. Your property&apos;s guest standards fill in below.</span>
                  <div className="flex flex-wrap gap-2.5">
                    {Object.entries(WHO_PRESETS).map(([id, preset]) => (
                      <Chip
                        key={id}
                        on={who === id}
                        onClick={() => {
                          setWho(id);
                          setRides(preset.rides.map((ty, j) => ({ id: nextId + j, type: ty, hours: 4, date: "", time: "", from: "", to: "" })));
                          setNextId(nextId + preset.rides.length);
                        }}
                      >
                        {preset.label}
                      </Chip>
                    ))}
                  </div>
                </div>

                <Fieldset legend="Your guest">
                  <Grid>
                    <Text label="Guest name (as it should appear on the name sign)" value={guestName} onChange={(e) => setGuestName(e.target.value)} placeholder="e.g. Mr. and Mrs. Alvarez" required />
                    <Text label="Guest mobile (optional, so the driver can text on arrival)" value={guestPhone} onChange={(e) => setGuestPhone(e.target.value)} type="tel" />
                    <Field label="Vehicle (your usual guest vehicle is preselected)">
                      <select value={veh} onChange={(e) => setVeh(e.target.value)} className={inputCls}>
                        {VEH_OPTS.map(([k, lbl]) => <option key={k} value={k}>{lbl}</option>)}
                      </select>
                    </Field>
                    <Text label="Passengers" value={passengers} onChange={(e) => setPassengers(e.target.value)} type="number" min={1} max={60} />
                    <Text label="Bags" value={bags} onChange={(e) => setBags(e.target.value)} type="number" min={0} max={60} />
                  </Grid>
                  <div className="flex flex-col gap-2">
                    <span className="text-[14px] text-[#C9C3BB]">
                      Tier of service · <Link href="/tiers" className="text-[#E87722]">compare tiers</Link>
                    </span>
                    <div className="grid gap-2.5 [grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr))]">
                      {driverTiers.map((tOpt) => (
                        <Chip key={tOpt.id} on={tier === tOpt.id} onClick={() => setTier(tOpt.id)}>
                          {tOpt.label}
                        </Chip>
                      ))}
                    </div>
                  </div>
                  <label className="flex flex-col gap-1.5 text-[14px] text-[#C9C3BB]">
                    Notes for the driver (your guest standards fill in automatically)
                    <textarea rows={3} value={standards} onChange={(e) => setStandards(e.target.value)} placeholder="Name sign, amenities, VIP details…" className={`${inputCls} resize-y`} />
                  </label>
                </Fieldset>

                <Fieldset legend="The guest's rides">
                  {rides.map((r, i) => {
                    const L = LAB[r.type];
                    const hourlyPriced = r.type === "hourly" || size === "van";
                    return (
                      <div key={r.id} className="flex flex-col gap-3 border border-white/10 border-l-[3px] border-l-[#E87722] bg-[#1A1A1A] p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[17px] font-semibold" style={HEAD}>Ride {i + 1}</span>
                          <div className="flex items-center gap-3.5">
                            <span className="text-[15px] font-semibold text-white">{(hourlyPriced ? "" : "From ") + money(priceOf(r))}</span>
                            {rides.length > 1 && (
                              <button type="button" onClick={() => setRides(rides.filter((x) => x.id !== r.id))} className="min-h-9 cursor-pointer rounded-sm border border-white/20 px-3 py-1.5 text-[13px] text-[#B3ADA5]">
                                Remove
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr))]">
                          <label className="flex flex-col gap-1.5 text-[13px] text-[#C9C3BB]">
                            Type of ride
                            <select value={r.type} onChange={(e) => patch(r.id, { type: e.target.value as RideType })} className={inputCls}>
                              <option value="fbo_in">Private aviation pickup (FBO)</option>
                              <option value="fbo_out">Private aviation drop-off (FBO)</option>
                              <option value="airport_in">Airport pickup</option>
                              <option value="airport_out">Airport drop-off</option>
                              <option value="p2p">Point to point</option>
                              <option value="hourly">Hourly (driver stays with them)</option>
                            </select>
                          </label>
                          <Text label="Date" type="date" value={r.date} onChange={(e) => patch(r.id, { date: e.target.value })} required />
                          <Text label={L[0]} type="time" value={r.time} onChange={(e) => patch(r.id, { time: e.target.value })} />
                          <Text label={L[1]} value={r.from} onChange={(e) => patch(r.id, { from: e.target.value })} placeholder={L[2]} />
                          <Text label={L[3]} value={r.to} onChange={(e) => patch(r.id, { to: e.target.value })} placeholder={L[4]} />
                          {r.type === "hourly" && (
                            <Field label="Hours (4 minimum)">
                              <select value={String(r.hours)} onChange={(e) => patch(r.id, { hours: Number(e.target.value) })} className={inputCls}>
                                {[4, 5, 6, 8, 10, 12].map((h) => <option key={h} value={String(h)}>{h} hours</option>)}
                              </select>
                            </Field>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  <div>
                    <button
                      type="button"
                      onClick={() => {
                        setRides([...rides, { id: nextId, type: "p2p" as RideType, hours: 4, date: "", time: "", from: "", to: "" }].slice(0, 12));
                        setNextId(nextId + 1);
                      }}
                      className="min-h-12 cursor-pointer rounded-sm border border-dashed border-white/30 px-5 py-3 text-[15px] text-[#E87722]"
                    >
                      + Add another ride
                    </button>
                  </div>
                  <Grid>
                    <Text label="Tail number (if private aviation)" value={tailNumber} onChange={(e) => setTailNumber(e.target.value)} placeholder="e.g. N123AB" />
                    <Text label="Room number or reservation reference (optional)" value={roomOrRef} onChange={(e) => setRoomOrRef(e.target.value)} placeholder="e.g. Suite 1204" />
                  </Grid>
                </Fieldset>

                <div>
                  <button type="button" onClick={() => setStep(2)} className={btnPrimary}>Continue</button>
                </div>
              </>
            ) : (
              <>
                <Fieldset legend="Booked by">
                  <span className="text-[14px] text-[#B3ADA5]">
                    Prefilled from your partner profile if saved. <Link href="/book/fbo-hotel/profile" className="text-[#E87722]">Edit partner profile</Link>
                  </span>
                  <Grid>
                    <Text label="Partner reference (optional)" value={partnerRef} onChange={(e) => setPartnerRef(e.target.value)} placeholder="e.g. PTR-XXXXXX" />
                    <Text label="Property name" value={propertyName} onChange={(e) => setPropertyName(e.target.value)} autoComplete="organization" />
                    <Text label="Your name" value={bookedByName} onChange={(e) => setBookedByName(e.target.value)} autoComplete="name" required />
                    <Text label="Your mobile" value={bookedByMobile} onChange={(e) => setBookedByMobile(e.target.value)} type="tel" autoComplete="tel" required />
                    <Text label="Your email" value={bookedByEmail} onChange={(e) => setBookedByEmail(e.target.value)} type="email" autoComplete="email" required />
                  </Grid>
                </Fieldset>

                <Fieldset legend="Send confirmations and updates to">
                  <div className="flex flex-wrap gap-2.5">
                    {[["me", "Our desk"], ["exec", "The guest"], ["both", "Both"]].map(([id, label]) => (
                      <Chip key={id} on={notify === id} onClick={() => setNotify(id)}>{label}</Chip>
                    ))}
                  </div>
                </Fieldset>

                <Fieldset legend="How should we bill?">
                  <div className="flex flex-wrap gap-2.5">
                    {[["house", "Our house account"], ["guest", "The guest's own card"]].map(([id, label]) => (
                      <Chip key={id} on={billing === id} onClick={() => setBilling(id)}>{label}</Chip>
                    ))}
                  </div>
                  <p className="m-0 text-[13px] text-[#8E8880]">
                    Card payments are handled securely through Archer&apos;s Stripe integration. House-account billing is available for approved partner accounts.
                  </p>
                </Fieldset>

                <Text label="Anything else for your dispatch team? (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="VIP arrival, extra luggage, a guest who prefers a quiet ride…" />

                <Agree checked={agree} onChange={setAgree}>
                  I&apos;m booking on behalf of our guest and agree to Archer&apos;s booking terms and cancellation policy.
                </Agree>

                <div className="flex flex-wrap gap-3">
                  <button type="button" onClick={() => setStep(1)} className={btnGhost}>Back</button>
                  <button type="button" disabled={busy || !agree} onClick={() => void send()} className={btnPrimary}>
                    {busy ? "Booking…" : "Book the guest ride"}
                  </button>
                </div>
              </>
            )}
          </>
        )}
      />
    </FormShell>
  );
}
