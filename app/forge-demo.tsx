"use client";

import { useEffect, useRef, useState } from "react";
import { Box, Check, ClipboardCheck, FileText, Timer, Truck, TriangleAlert } from "lucide-react";
import { ForgeInspection } from "./forge-inspection";
import PartView from "./part-view";
import { apply, dateAfter, demoDraft, intents, sampleOffers, sampleQuoteHref, suppliers, type Workspace } from "../lib/forge";

type Step = "part" | "brief" | "quotes" | "seller" | "order";
const steps = [
  { id: "part", label: "Configure the part", shortLabel: "Part" },
  { id: "brief", label: "Review the brief", shortLabel: "Brief" },
  { id: "quotes", label: "Compare quotes", shortLabel: "Quotes" },
  { id: "seller", label: "Review the seller", shortLabel: "Seller" },
  { id: "order", label: "Track the order", shortLabel: "Order" },
] as const;
const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const dollars = (cents: number) => currency.format(cents / 100);
const count = new Intl.NumberFormat("en-US");
const day = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });

function sampleBids(quantity: number, mode: typeof demoDraft.mode) {
  const next: Workspace = { jobs: [] };
  const id = apply(next, "customer", { type: "submit", draft: { ...demoDraft, mode, qty: quantity } });
  apply(next, "rep", { type: "route", id, suppliers: ["atlas", "meridian"] });
  apply(next, "atlas", { type: "bid", id, bid: { unit: 22000, days: 10, tooling: 0, notes: sampleOffers.atlas.notes } });
  apply(next, "meridian", { type: "bid", id, bid: { unit: 25500, days: 7, tooling: 0, notes: sampleOffers.meridian.notes } });
  apply(next, "rep", { type: "publish", id, bidIds: next.jobs[0].bids.map(bid => bid.id), markup: 5 });
  return next;
}

export default function ForgeDemo({ embedded = false, initialStep = "part" }: { embedded?: boolean; initialStep?: "part" | "brief" }) {
  const [step, setStep] = useState<Step>(initialStep);
  const [ready, setReady] = useState(false);
  const [quantity, setQuantity] = useState(String(demoDraft.qty));
  const [mode, setMode] = useState(demoDraft.mode);
  const [run, setRun] = useState<Workspace | null>(null);
  const [selection, setSelection] = useState(0);
  const [previousEta, setPreviousEta] = useState<string>();
  const focusHeading = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const job = run?.jobs[0];
  const order = job?.order;
  const offer = job?.options[selection];
  const inspectionPending = offer?.supplier === "meridian";
  const qty = Number(quantity);
  const validQuantity = Number.isInteger(qty) && qty >= 1 && qty <= 100000;
  const headline = "From drawing to delivery.";
  const IntroHeading = embedded ? "h2" : "h1";
  const StageHeading = embedded ? "h3" : "h2";
  const configuredQuote = sampleQuoteHref(qty, mode, offer?.supplier);
  const quoteTotals = job?.options.map(option => option.unit * job.qty + option.tooling);
  const tradeOff = quoteTotals && job?.options.length === 2 ? {
    cost: quoteTotals[1] - quoteTotals[0],
    days: job.options[0].days - job.options[1].days,
  } : null;

  useEffect(() => { setReady(true); }, []);

  useEffect(() => {
    if (focusHeading.current) {
      heading.current?.focus();
      focusHeading.current = false;
    }
  }, [step, order?.step]);

  function selectStep(next: Step, moveFocus = false) {
    if (next === step || (next !== "part" && !validQuantity)) return;
    if ((next === "quotes" || next === "seller") && !run) setRun(sampleBids(qty, mode));
    focusHeading.current = moveFocus;
    setStep(next);
  }

  function acceptQuote() {
    if (!run || !offer || !job || inspectionPending) return;
    const next = structuredClone(run);
    apply(next, "customer", { type: "accept", id: job.id, optionId: offer.id, confirmed: true });
    focusHeading.current = true;
    setRun(next);
    setStep("order");
  }

  function showDelay() {
    if (!run || !offer || !job || !order || order.delay) return;
    setPreviousEta(order.eta);
    const next = structuredClone(run);
    apply(next, offer.supplier, {
      type: "milestone", id: job.id, step: 2, eta: dateAfter(2, order.eta), delayed: true,
      tracking: "", note: "The supplier reported a tooling delay. Delivery moved by two days.",
    });
    focusHeading.current = true;
    setRun(next);
  }

  function clearOrder() {
    setRun(null);
    setSelection(0);
    setPreviousEta(undefined);
  }

  function restart() {
    clearOrder();
    setQuantity(String(demoDraft.qty));
    setMode(demoDraft.mode);
    focusHeading.current = true;
    setStep("part");
  }

  return <section className="forge-walkthrough" id="walkthrough" aria-labelledby="walkthrough-title" data-step={step}>
    <div className="shell walkthrough-layout">
      <div className="walkthrough-intro">
        <p className="walkthrough-kicker">Sample CNC project</p>
        <IntroHeading id="walkthrough-title">{headline}</IntroHeading>
        <p>Configure a manifold housing and compare what each supplier includes.</p>
        <nav className="walkthrough-steps" aria-label="Demo steps">
          {steps.map(({ id, label, shortLabel }) => <button key={id} type="button" aria-label={label} aria-current={step === id ? "step" : undefined}
            onClick={() => selectStep(id, true)} disabled={!ready || (id !== "part" && !validQuantity) || (id === "order" && !order)}>

            <span className="walkthrough-step-label">{label}</span><span className="walkthrough-step-short">{shortLabel}</span>
          </button>)}
        </nav>
      </div>

      <div className="walkthrough-stage" aria-label="Sample project">
        <header className="walkthrough-stage-head">
          {step === "part" ? <StageHeading ref={heading} tabIndex={-1}><Box size={17} /> Manifold housing</StageHeading> : <span><Box size={17} /> Manifold housing</span>}
          <span className="walkthrough-identifier">MNF-240 · REV B</span>
        </header>
        {step === "part" &&
          <div className="walkthrough-content walkthrough-part">
            <PartView />
            <div className="walkthrough-part-fields">
              <div className="walkthrough-file"><FileText size={17} /> STEP + PDF<span>6061 aluminum</span></div>
              <label>Manufacturing intent<select disabled={!ready} value={mode} onChange={event => { setMode(event.target.value as typeof mode); clearOrder(); }}>{intents.map(intent => <option key={intent}>{intent}</option>)}</select></label>
              <label>Quantity<input type="number" aria-label="Sample quantity" aria-invalid={!validQuantity} disabled={!ready} min={1} max={100000} value={quantity} onChange={event => { setQuantity(event.target.value); clearOrder(); }} /></label>
            </div>
            <footer className="walkthrough-actions"><span>{validQuantity ? "Sample project" : "Enter a quantity from 1 to 100,000."}</span><button className="button demo-primary" onClick={() => selectStep("brief", true)} disabled={!ready || !validQuantity}>{ready ? "Review the brief" : "Loading demo…"}</button></footer>
          </div>}
        {step === "brief" &&
          <div className="walkthrough-content walkthrough-brief">
            <div className="walkthrough-subhead"><StageHeading ref={heading} tabIndex={-1}>What the shop must verify</StageHeading><p>{count.format(qty)} parts · {mode}</p></div>
            <div className="walkthrough-inspection">
              <div className="forge-print-sheet">
                <img src="/forge-mnf-240-drawing.webp" width={1200} height={800} alt="Top view of the manifold housing and the bore inspection callout" />
                <span className="forge-brief-target" aria-hidden="true"/>
              </div>
              <div className="walkthrough-inspection-copy">
                <ClipboardCheck size={22} aria-hidden="true"/>
                <p className="walkthrough-measurement">Ø24.50 mm</p>
                <h3>First article inspection</h3>
                <p>Verify the bore and mounting faces before running the batch.</p>
              </div>
            </div>
            <p className="walkthrough-rep-note"><strong>Jamie Morgan · Sample Forge rep</strong> Requests the same inspection scope from both shops so you can compare their replies.</p>
            <footer className="walkthrough-actions"><a className="walkthrough-link" href="/forge-mnf-240-rev-b.pdf" download>Drawing PDF</a><button className="button demo-primary" onClick={() => selectStep("quotes", true)}>Get sample quotes</button></footer>
          </div>}
        {step === "quotes" && job &&
          <div className="walkthrough-content walkthrough-quotes">
            <div className="walkthrough-subhead"><StageHeading ref={heading} tabIndex={-1}>Compare sample quotes</StageHeading><p>{count.format(job.qty)} parts · {job.mode} · USD</p></div>
            <ForgeInspection description="First article inspection requested" />
            <fieldset className="walkthrough-offers">
              <legend className="visually-hidden">Sample supplier offers</legend>
              {job.options.map((option, index) => <label className="walkthrough-offer" key={option.id} data-selected={index === selection}>
                <span className="walkthrough-offer-name">
                  <input type="radio" name={embedded ? "home-offer" : "demo-offer"} checked={index === selection} disabled={!!order} onChange={() => setSelection(index)} />
                  <strong>{suppliers[option.supplier].name}</strong>
                </span>
                <span className="walkthrough-offer-fact walkthrough-offer-price">
                  <span>{option.supplier === "meridian" ? "Machining subtotal" : "Total quoted price"}</span>
                  <strong>{dollars(option.unit * job.qty + option.tooling)}</strong>
                  <small data-pending={option.supplier === "meridian"}>{option.supplier === "meridian" ? sampleOffers.meridian.notes : "Inspection included"}</small>
                </span>
                <span className="walkthrough-offer-fact">Lead time<strong>{option.days} business days</strong></span>
              </label>)}
            </fieldset>
            {tradeOff && <p className="walkthrough-tradeoff">Meridian quotes <strong>{tradeOff.days} business days faster</strong> and <strong>at least {dollars(tradeOff.cost)} more</strong>. Its inspection price is pending.</p>}
            <footer className="walkthrough-actions walkthrough-quote-actions">
              {inspectionPending ? <>
                <button className="walkthrough-link" onClick={() => selectStep("seller", true)}>View quote details</button>
                <a className="button demo-primary" href={configuredQuote}>Request inspection price</a>
              </> : <>
                <span>First article inspection included</span>
                <button className="button demo-primary" onClick={() => selectStep("seller", true)}>Review selected quote</button>
              </>}
            </footer>
          </div>}
        {step === "seller" && job && offer &&
          <div className="walkthrough-content walkthrough-review">
            <div className="walkthrough-subhead"><StageHeading ref={heading} tabIndex={-1}>Review the seller</StageHeading><p>{count.format(job.qty)} parts · {job.mode} · USD</p></div>
            <ForgeInspection description={inspectionPending ? "Inspection price pending" : "First article inspection included"} />
            <dl className="walkthrough-facts">
              <div><dt>Manufacturing seller</dt><dd>{suppliers[offer.supplier].name}</dd></div>
              <div><dt>{inspectionPending ? "Machining subtotal" : "Total quoted price"}</dt><dd>{dollars(offer.unit * job.qty + offer.tooling)}</dd></div>
              <div><dt>Lead time</dt><dd>{offer.days} business days</dd></div>
            </dl>
            {inspectionPending && <p className="walkthrough-pending">Request the missing inspection price before comparing totals.</p>}
            <footer className="walkthrough-actions walkthrough-order-actions">
              {inspectionPending ? <>
                <a className="button demo-primary" href={configuredQuote}>Request inspection price</a>
                <button className="button demo-secondary" onClick={() => selectStep("quotes", true)}>Compare both offers</button>
              </> : <>
                <button className="button demo-primary" onClick={() => order ? selectStep("order", true) : acceptQuote()}>
                  {order ? "View sample order" : "Simulate an order"}
                </button>
                <a className="button demo-secondary" href={configuredQuote}>Start a sample RFQ</a>
              </>}
            </footer>
          </div>}
        {step === "order" && job && offer && order &&
          <div className="walkthrough-content walkthrough-order">
            <div className="walkthrough-subhead"><StageHeading ref={heading} tabIndex={-1}>{order.delay ? "Delivery estimate updated" : "Track your order"}</StageHeading><p>{suppliers[offer.supplier].name} · {count.format(job.qty)} parts</p></div>
            <ol className="walkthrough-timeline" aria-label="Sample order progress">
              {["Confirmed", "In production", "Inspection", "Shipped"].map((status, index) => {
                const current = order.delay ? 1 : 0;
                return <li key={status} aria-current={current === index ? "step" : undefined} className={index <= current ? "reached" : ""}>
                  <span>{index < current ? <Check size={14} /> : index === current ? <i /> : null}</span>{status}
                </li>;
              })}
            </ol>
            <div className={"walkthrough-delivery" + (order.delay ? " delayed" : "")} aria-live="polite">
              {order.delay ? <TriangleAlert size={23} /> : <Truck size={24} />}
              <div>
                <span>{order.delay ? "Revised delivery estimate" : "Estimated delivery"}</span>
                <strong>{day.format(new Date(order.eta + "T12:00:00Z"))}</strong>
                {order.delay && previousEta && <p>Previously {day.format(new Date(previousEta + "T12:00:00Z"))}</p>}
              </div>
            </div>
            <ForgeInspection description={offer.notes} />
            {order.delay && <p className="walkthrough-rep-note"><strong>Jamie Morgan · Sample Forge rep</strong> Receives the shop’s tooling-delay alert and follows up on the revised schedule.</p>}
            <footer className="walkthrough-actions walkthrough-order-actions">
              <a className="button demo-primary" href={configuredQuote}>Start a sample RFQ</a>
              {order.delay ? <button className="walkthrough-link" onClick={restart}>Restart demo</button> :
                <button className="walkthrough-link" onClick={showDelay}><Timer size={17} aria-hidden="true"/> Simulate a delay</button>}
            </footer>
          </div>}
      </div>
    </div>
  </section>;
}
