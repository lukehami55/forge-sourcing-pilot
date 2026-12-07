"use client";

import { useEffect, useId, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { Activity, Check, ChevronDown, ClipboardList, FileText, Layers3, Package, Plus, ShieldCheck, X } from "lucide-react";
import { dateAfter, demoDraft, draftSchema, isSampleHousing, sampleDraftFromQuery, sampleOffers, sampleShopFromQuery, sellPrice, intents, milestones, supplierIds, suppliers, type Action, type Role, type SampleShop, type View, type VisibleJob } from "../lib/forge";

import { ForgeBrand } from "./site-brand";
import { ForgeContact } from "./forge-contact";
import { ForgeInspection } from "./forge-inspection";
import { PartnerScores } from "./performance";
import { samplePerformance } from "../lib/partner-performance";
import { FileDrop, readHandoff } from "./part-files";
import PartView from "./part-view";

type Page = "workspace" | "new";
type SampleIntake = { draft: typeof demoDraft; shop?: SampleShop };
const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const money = (cents: number) => currency.format(cents / 100);
const businessDays = (days: number) => days + (days === 1 ? " business day" : " business days");
const readableDate = (value: string) => value ? new Date(value.length === 10 ? value + "T12:00:00Z" : value).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }) : "Not set";
const roleName = (role: Role) => role === "customer" ? "Customer" : role === "rep" ? "Forge rep" : suppliers[role].name;
const stateTone = (stage: string) => stage === "Quote ready" ? "green" : stage === "Ordered" ? "blue" : stage === "Supplier quoting" ? "blue" : "amber";

async function json<T>(response: Response): Promise<T> {
  const payload = await response.json().catch(() => ({})) as { error?: string };
  if (!response.ok) throw new Error(payload.error || "Forge could not reach the workspace. Try again.");
  return payload as T;
}

function Badge({ children, tone = "gray" }: { children: ReactNode; tone?: string }) {
  return <span className={"badge " + tone}>{children}</span>;
}

export default function Forge({ page, request, initialSample }: { page: Page; request?: string; initialSample?: SampleIntake }) {
  const [role, setRole] = useState<Role>("customer");
  const [view, setView] = useState<View | null>(null);
  const [tab, setTab] = useState("quotes");
  const [activeId, setActiveId] = useState(request ?? "");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState<{ message: string; inOrder: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const [ready, setReady] = useState(false);
  const pending = useRef(false);
  const navigation = useRef(0);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function changeRole(nextRole: Role) {
    if (nextRole === role) return;
    navigation.current++;
    setRole(nextRole);
    setActiveId("");
    setTab("quotes");
    setError("");
  }

  function selectProject(id: string) {
    setActiveId(id);
    setError("");
  }

  useEffect(() => { setReady(true); }, []);

  useEffect(() => {
    if (page !== "workspace") return;
    const controller = new AbortController();
    setView(previous => previous?.role === role ? previous : null);
    fetch("/api/workspace?role=" + role, { cache: "no-store", signal: controller.signal })
      .then(json<View>)
      .then(result => { if (!controller.signal.aborted) setView(result); })
      .catch(err => { if (!controller.signal.aborted) setError(err.message); });
    return () => controller.abort();
  }, [page, role, reload]);

  useEffect(() => () => { if (noticeTimer.current) clearTimeout(noticeTimer.current); }, []);

  async function send(action: Action, message: string, comparedShop?: SampleShop) {
    if (pending.current) return false;
    pending.current = true;
    setBusy(true);
    setError("");
    const location = navigation.current;
    let leaving = false;
    try {
      const response = await fetch("/api/workspace", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role, action }),
      });
      if (response.status === 401 && action.type === "submit") {
        try { sessionStorage.setItem("forge.resume-rfq", JSON.stringify(action.draft)); }
        catch { throw new Error("Allow browser storage to keep this draft during sign-in."); }
        const resume = new URLSearchParams({ view: "new", resume: "1" });
        if (comparedShop) resume.set("compared", comparedShop);
        window.location.assign("/signin-with-chatgpt?return_to=" + encodeURIComponent("/workspace?" + resume));
        leaving = true;
        return false;
      }
      const result = await json<View & { id: string }>(response);
      if (location !== navigation.current) return true;
      if (action.type === "submit") {
        try { sessionStorage.removeItem("forge.resume-rfq"); sessionStorage.removeItem("forge.intake.files"); } catch {}
        window.location.replace("/workspace?submitted=" + encodeURIComponent(result.id));
        leaving = true;
        return true;
      }
      setView(result);
      setActiveId(result.id);
      if (action.type === "accept") setTab("orders");
      setNotice({ message, inOrder: action.type === "accept" });
      if (noticeTimer.current) clearTimeout(noticeTimer.current);
      noticeTimer.current = setTimeout(() => setNotice(null), 4200);
      return true;
    } catch (err) {
      if (location === navigation.current) setError(err instanceof Error ? err.message : "The update could not be saved.");
      return false;
    } finally {
      if (!leaving) {
        pending.current = false;
        setBusy(false);
      }
    }
  }

  const jobs = view?.role === role ? view.jobs : null;
  const visible = (jobs ?? []).filter(job => tab === "orders" ? job.order : tab === "alerts" ? job.order?.delay && !job.order.delay.acknowledged : !job.order || role === "rep");
  const selected = visible.find(job => job.id === activeId) ?? (tab === "quotes" && role === "customer" ? visible.find(job => job.stage === "Quote ready") : undefined) ?? visible[0];
  const alertCount = (jobs ?? []).filter(job => job.order?.delay && !job.order.delay.acknowledged).length;

  return <>
    <a className="skip" href="#main">Skip to content</a>
    <header className="site-header light workspace-header">
      <div className="shell nav">
        <ForgeBrand />
        <span className="nav-pilot">Private pilot</span>
        {page === "new" ? <a className="workspace-back-link" href="/workspace">Workspace</a> : <label className="role-control"><span>View as</span>
          <select aria-label="Workspace role" disabled={!ready} value={role} onChange={event => event.target.value === "administrator" ? location.assign("/reports") : changeRole(event.target.value as Role)}>
            <option value="customer">Customer</option><option value="rep">Forge rep</option><option value="administrator">Administrator demo</option>
            <optgroup label="Sample suppliers">{supplierIds.map(id => <option key={id} value={id}>{suppliers[id].name}</option>)}</optgroup>
          </select><ChevronDown size={16} aria-hidden="true" />
        </label>}
      </div>
    </header>
    <main className={"shell workspace " + (page === "new" ? "workspace-intake" : "workspace-browse")} id="main">
        <div className="workspace-top">
          <div><p className="eyebrow earth">{page === "new" ? "Customer workspace" : roleName(role) + " workspace"}</p>
            <h1>{page === "new" ? initialSample?.shop === "meridian" ? "Inspection price request" : initialSample ? "Sample RFQ" : "Start an RFQ" : role === "rep" ? "Operations" : role === "customer" ? "Your projects" : "Supplier workbench"}</h1>
            <p>{page === "new"
              ? initialSample?.shop === "meridian" ? "Ask Forge to get Meridian’s price for the inspection scope on Rev B."
                : initialSample ? "Review the sample drawing and quantity before submitting."
                  : "Add a sample STEP model and tell us what the part needs to do."
              : role === "rep" ? "Requests, quotes, and order alerts" : role === "customer" ? "Quotes and orders" : "Invitations and awarded orders"}</p>
          </div>
          {page === "workspace" && role === "customer" && <a className="button ink" href="/workspace?view=new"><Plus size={19} /> New RFQ</a>}
        </div>
        <div className="pilot-strip"><ShieldCheck size={17} /><span>Sample workspace · Use fictional details and files</span></div>
        {request && role === "customer" && tab === "quotes" && selected?.id === request && selected.stage === "Reviewing" && <p className="submitted-banner" role="status"><Check size={17} /> Request submitted · {request}</p>}
        {error && <div role="alert" className="error-banner">{error} {error.startsWith("Sign in") && <a href={"/signin-with-chatgpt?return_to=" + encodeURIComponent(page === "new" ? "/workspace?view=new" : "/workspace")} target="_top">Sign in with ChatGPT</a>}</div>}
        {page === "new" ? <Intake busy={busy} ready={ready} initialSample={initialSample} onSubmit={(draft, shop) => send({ type: "submit", draft }, "Request submitted to Forge.", shop)} /> :
          <div className="workspace-frame">
            <aside className="sidebar" aria-label="Workspace navigation">
              <div className="workspace-nav">
                <button aria-pressed={tab === "quotes"} onClick={() => { setTab("quotes"); setActiveId(""); }}><ClipboardList size={18} /> {role === "rep" ? "RFQ queue" : role === "customer" ? "My quotes" : "Invitations"}</button>
                <button aria-pressed={tab === "orders"} onClick={() => { setTab("orders"); setActiveId(""); }}><Package size={18} /> {role === "customer" ? "My orders" : "Orders"}</button>
                {role === "rep" && <button aria-pressed={tab === "alerts"} onClick={() => { setTab("alerts"); setActiveId(""); }}><Activity size={18} /> Alerts {alertCount > 0 && <span className="alert-count">{alertCount}</span>}</button>}
              </div>
              {selected && <label className="project-picker">
                <span>{tab === "orders" ? "Order" : tab === "alerts" ? "Alert" : "Project"}</span>
                <select aria-label="Select project" value={selected.id} onChange={event => selectProject(event.target.value)}>
                  {visible.map(job => <option key={job.id} value={job.id}>{job.order?.id || job.id} · {job.part}</option>)}
                </select>
              </label>}
              <div className="record-list">
                <div className="list-label">{tab === "orders" ? "Orders" : tab === "alerts" ? "Open alerts" : "Requests"} {jobs && <span>{visible.length}</span>}</div>
                {visible.map(job => <button type="button" className={"record " + (job.id === selected?.id ? "active" : "")} key={job.id} onClick={() => selectProject(job.id)} aria-pressed={job.id === selected?.id}>
                  <span className="record-id">{tab === "orders" ? job.order?.id : job.id}</span>
                  <strong>{job.part}</strong><span className="record-sub">{job.qty} pcs · Rev {job.rev}</span>
                  <Badge tone={tab === "alerts" ? "red" : stateTone(job.stage)}>{tab === "alerts" ? "Delay" : job.order ? milestones[job.order.step] : job.stage}</Badge>
                </button>)}
                {jobs && !visible.length && <p className="sidebar-empty">No {tab === "alerts" ? "open alerts" : tab === "orders" ? "orders" : "requests"} yet.</p>}
              </div>
            </aside>
            <div className="workspace-detail">
              {notice?.inOrder && selected?.order && <p className="submitted-banner" role="status"><Check size={19} /> {notice.message}</p>}
              {!jobs ? <div className="empty">{error ? <><h2>Workspace unavailable</h2><button className="button outline" onClick={() => { setError(""); setReload(value => value + 1); }}>Retry loading</button></> : "Loading workspace…"}</div> : selected ?
                <JobDetail key={role + "/" + selected.id + "/" + selected.stage} job={selected} role={role} busy={busy} send={send} /> :
                <div className="empty"><Layers3 size={33} /><h2>{tab === "alerts" ? "You’re caught up" : "Nothing here yet"}</h2><p>{tab === "orders" ? "Accepted quotes will appear here." : tab === "alerts" ? "Unacknowledged supplier delays will appear here." : "Requests appear here when they’re available to this role."}</p></div>}
            </div>
          </div>}
    </main>
    {notice && !notice.inOrder && <div className="toast" role="status"><Check size={19} /> {notice.message}</div>}
  </>;
}

function Intake({ busy, ready, initialSample, onSubmit }: { busy: boolean; ready: boolean; initialSample?: SampleIntake; onSubmit: (draft: typeof demoDraft, shop?: SampleShop) => Promise<boolean> }) {
  const empty = { ...demoDraft, part: "", partNumber: "", rev: "A", qty: 1, material: "", company: "", contact: "", email: "", inspection: "", notes: "", files: [] };
  const [draft, set] = useState<typeof demoDraft>(initialSample?.draft ?? empty);
  const [issue, setIssue] = useState("");
  const [comparedShop, setComparedShop] = useState<SampleShop | undefined>(initialSample?.shop);
  const [editSample, setEditSample] = useState(false);
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const detailsHeading = useRef<HTMLHeadingElement>(null);
  const pendingFocus = useRef<"review" | "details" | null>(null);
  useEffect(() => {
    if (initialSample) return;
    const query = new URLSearchParams(location.search);
    if (query.get("resume") === "1") {
      try {
        const saved = draftSchema.safeParse(JSON.parse(sessionStorage.getItem("forge.resume-rfq") || "null"));
        if (saved.success) {
          set(saved.data);
          setComparedShop(sampleShopFromQuery(query));
          return;
        }
      } catch { /* Continue with a new draft when storage is unavailable. */ }
    }
    const files = readHandoff();
    if (files.length) set(previous => ({ ...previous, files }));
    else if (query.get("sample") === "1") {
      set(sampleDraftFromQuery(query));
      setComparedShop(sampleShopFromQuery(query));
    }
  }, [initialSample]);
  useEffect(() => {
    if (pendingFocus.current === "review") reviewHeading.current?.focus();
    else if (pendingFocus.current === "details") detailsHeading.current?.focus();
    pendingFocus.current = null;
  }, [draft, editSample]);
  const field = <K extends keyof typeof demoDraft>(key: K, value: typeof demoDraft[K]) => set(previous => ({ ...previous, [key]: value }));

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.files.some(file => /\.(step|stp)$/i.test(file.name))) { setIssue("Add a STEP model to submit your request."); return; }
    setIssue("");
    void onSubmit(draft, hasSample ? comparedShop : undefined);
  }
  const hasSample = isSampleHousing(draft);
  const editing = !hasSample || editSample;
  const inspectionRequest = hasSample && comparedShop === "meridian";
  const submitLabel = busy ? "Submitting…" : inspectionRequest ? "Submit inspection request" : hasSample ? "Submit sample RFQ" : "Submit RFQ";
  return <div className="intake-layout">
    <form className="intake" onSubmit={submit}>
    {hasSample && <section className="panel intake-review" aria-labelledby="intake-review-title">
      <h2 id="intake-review-title" tabIndex={-1} ref={reviewHeading}>{inspectionRequest ? "Review the inspection request" : "Review the sample request"}</h2>
      <p className="intake-review-reference">MNF-240 / Rev B</p>
      <dl>
        <div><dt>Quantity</dt><dd>{draft.qty}</dd></div>
        <div><dt>Intent</dt><dd>{draft.mode}</dd></div>
      </dl>
      <ForgeInspection description={draft.inspection || "Inspection scope to be confirmed"} />
      {comparedShop && <p className="intake-compared-shop"><strong>Shop reviewed in the demo</strong> {suppliers[comparedShop].name} · {sampleOffers[comparedShop].notes}</p>}
      {inspectionRequest && !initialSample && <p className="intake-inspection-purpose">This sample request asks Forge to get Meridian’s first article inspection price for Rev B.</p>}
      {!editing && <div className="intake-review-actions">
        <button className="button ink" type="submit" disabled={!ready || busy}>{submitLabel}</button>
        <button type="button" className="intake-edit" aria-controls="rfq-details" onClick={() => { pendingFocus.current = "details"; setEditSample(true); }}>Edit request details</button>
      </div>}
    </section>}
    <div className="intake-fields" id="rfq-details" hidden={!editing}>
    <section className="panel">
      <div className="panel-title"><div><h2 ref={detailsHeading} tabIndex={-1}><FileText size={19} /> Part files</h2><p>STEP model required. PDF drawing optional.</p></div>
        {!hasSample && <button type="button" className="button outline compact" disabled={!ready} onClick={() => {
          pendingFocus.current = "review";
          set({ ...demoDraft });
          setComparedShop(undefined);
          setEditSample(false);
          setIssue("");
        }}>Load sample RFQ</button>}</div>
      <div className="file-pair">
        <FileDrop title="3D CAD model" accept="cad" files={draft.files} onFiles={files => { field("files", files); setIssue(""); }} />
        <FileDrop title="2D drawing (optional)" accept="drawing" files={draft.files} onFiles={files => { field("files", files); setIssue(""); }} />
      </div>
      <p className="hint">The pilot records file names and sizes only. File contents stay on your device.</p>
      {draft.files.map(file => <div className="file-row" key={file.name}><FileText size={17} /><span>{file.name}</span><small>{Math.ceil(file.size / 1000)} KB</small><button className="icon-button" type="button" aria-label={"Remove " + file.name} onClick={() => field("files", draft.files.filter(item => item.name !== file.name))}><X size={17} /></button></div>)}
      {issue && <p className="inline-error" role="alert">{issue}</p>}
    </section>
    <section className="panel">
      <div className="panel-title"><div><h2><Layers3 size={19} /> Part specifications</h2><p>CNC machining is available in this pilot.</p></div></div>
      <div className="intent-grid">{intents.map(mode => <label key={mode} className={draft.mode === mode ? "intent selected" : "intent"}><input type="radio" name="mode" checked={draft.mode === mode} onChange={() => field("mode", mode)} />{mode}</label>)}</div>
      <div className="form-grid">
        <label>Part name<input required maxLength={90} value={draft.part} onChange={event => field("part", event.target.value)} /></label>
        <label>Part number<input required maxLength={40} value={draft.partNumber} onChange={event => field("partNumber", event.target.value)} /></label>
        <label>Revision<input required maxLength={20} value={draft.rev} onChange={event => field("rev", event.target.value)} /></label>
        <label>Quantity<input required type="number" min="1" max="100000" value={draft.qty || ""} onChange={event => field("qty", Number(event.target.value))} /></label>
        <label>Material<input required maxLength={80} value={draft.material} onChange={event => field("material", event.target.value)} placeholder="e.g. Aluminum 6061-T6" /></label>
        <label>Target delivery <span className="muted">(optional)</span><input type="date" value={draft.target} onChange={event => field("target", event.target.value)} /></label>
      </div>
      {(draft.mode !== "Prototype" || draft.inspection) && <label className="full-field">Inspection requirements <span className="muted">(optional)</span><input maxLength={140} value={draft.inspection} onChange={event => field("inspection", event.target.value)} placeholder="e.g. First article inspection" /></label>}
      <label className="full-field">Notes <span className="muted">(optional)</span><textarea maxLength={600} value={draft.notes} onChange={event => field("notes", event.target.value)} /></label>
    </section>
    <section className="panel"><div className="panel-title"><div><h2><ClipboardList size={19} /> Project contact</h2><p>Use a fictional contact for this pilot.</p></div></div>
      <div className="form-grid three">
        <label>Full name<input required maxLength={100} value={draft.contact} onChange={event => field("contact", event.target.value)} /></label>
        <label>Company<input required maxLength={100} value={draft.company} onChange={event => field("company", event.target.value)} /></label>
        <label>Email<input required type="email" maxLength={150} value={draft.email} onChange={event => field("email", event.target.value)} /></label>
      </div>
    </section>
    <section className="panel"><h3>What happens next?</h3><p className="muted">Your Forge representative checks the drawing and inspection requirements, invites suitable manufacturing partners, and posts the reviewed quote in My quotes.</p></section>
    {editing && <div className="intake-submit"><button className="button ink" disabled={!ready || busy} type="submit"><ClipboardList size={19} /> {submitLabel}</button></div>}
    </div>
    </form>
    <aside className="intake-context" aria-label="Part drawing and Forge contact">
      {hasSample && <figure className="intake-sample">
        <img src="/forge-mnf-240-drawing.webp" width={1200} height={800} alt="Drawing of the sample manifold housing with its bore marked for inspection" />
      </figure>}
      <ForgeContact />
    </aside>
  </div>;
}

type Send = (action: Action, message: string) => Promise<boolean>;

function JobDetail({ job, role, busy, send }: { job: VisibleJob; role: Role; busy: boolean; send: Send }) {
  const quoteSteps = ["Reviewing", "Supplier quoting", "Quote ready"];
  const canCompare = role === "customer" && job.stage === "Quote ready";
  return <>
    <div className="job-header">
      <div><p className="record-id">{job.order?.id || job.id} · {job.partNumber}</p><h2>{job.part}</h2><p>{job.mode} · CNC machining · {job.qty} pcs · Rev {job.rev}</p></div>
      <Badge tone={stateTone(job.stage)}>{job.order ? milestones[job.order.step] : job.stage}</Badge>
    </div>
    {job.order ? <OrderDetail job={job} role={role} busy={busy} send={send} /> :
      <div className="detail-stack">
        {canCompare && <Options job={job} busy={busy} send={send} />}
        <Tracker labels={quoteSteps} active={quoteSteps.indexOf(job.stage)} />
        {role === "rep" && job.partNumber === "MNF-240" && <section className="panel workspace-part-preview"><h3>Sample CAD preview</h3><PartView /></section>}
        {role === "rep" && ["Reviewing", "Supplier quoting"].includes(job.stage) && <RepControls job={job} busy={busy} send={send} />}
        {role === "rep" && job.stage === "Quote ready" && <section className="panel"><h3>Published options</h3>{job.options.map(option => <div className="list-line" key={option.id}><strong>{option.supplier && suppliers[option.supplier].name}</strong><span>{money(option.unit)} per part · {option.days} business days</span></div>)}</section>}
        {role !== "rep" && role !== "customer" && job.stage === "Supplier quoting" && <SupplierControls job={job} role={role} busy={busy} send={send} />}
        <details className="panel detail-disclosure" open={job.stage !== "Quote ready"}>
          <summary><FileText size={17} /> Part details <ChevronDown size={17} /></summary>
          <dl className="specs"><div><dt>Material</dt><dd>{job.material}</dd></div><div><dt>Inspection</dt><dd>{job.inspection || "To be confirmed"}</dd></div><div><dt>Target delivery</dt><dd>{readableDate(job.target)}</dd></div>{role === "rep" && <div><dt>Customer</dt><dd>{job.company}</dd></div>}</dl>
          {job.notes && <p className="part-notes">{job.notes}</p>}
          {job.files.map(file => <div className="file-row" key={file.name}><FileText size={17} /><span>{file.name}</span><small>{Math.ceil(file.size / 1000)} KB</small></div>)}
        </details>
        {role === "customer" && <ForgeContact />}
        <Timeline job={job} />
      </div>}
  </>;
}

function Tracker({ labels, active }: { labels: readonly string[]; active: number }) {
  return <ol className={labels.length > 4 ? "tracker tracker-fulfillment" : "tracker"}
    style={{ "--step-count": labels.length } as CSSProperties} aria-label="Progress">
    {labels.map((label, index) => <li key={label} className={index <= active ? "reached" : ""} aria-current={index === active ? "step" : undefined}>
      <span className="tick">{index < active ? <Check size={13} /> : <span />}</span><span>{label}</span>
    </li>)}
  </ol>;
}

function Timeline({ job }: { job: VisibleJob }) {
  return <details className="panel timeline detail-disclosure"><summary><Activity size={17} /> Activity <ChevronDown size={17} /></summary>
    {[...job.activity].reverse().map(entry => <div className="event" key={entry.id}><span className="event-dot" /><span>{entry.text}</span><time dateTime={entry.at}>{readableDate(entry.at)}</time></div>)}
  </details>;
}

function Options({ job, busy, send }: { job: VisibleJob; busy: boolean; send: Send }) {
  const [review, setReview] = useState<{ id: string; seller: string } | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [loading, setLoading] = useState("");
  const [error, setError] = useState("");
  const reviewId = useId();
  const reviewDialog = useRef<HTMLDialogElement>(null);
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const reviewButton = useRef<HTMLButtonElement>(null);
  const quotes = job.options.map(option => ({ ...option, total: option.unit * job.qty + option.tooling }));
  const selectedQuote = quotes.find(option => option.id === review?.id);
  const hasDrawing = isSampleHousing(job) && Boolean(job.inspection);
  const [first, second] = quotes;
  const comparison = quotes.length === 2 ? {
    priceDifference: second.total - first.total,
    leadDifference: second.days - first.days,
  } : null;
  useEffect(() => {
    if (!review || !reviewDialog.current) return;
    if (!reviewDialog.current.open) reviewDialog.current.showModal();
    reviewHeading.current?.focus();
  }, [review]);

  function closeReview() {
    reviewDialog.current?.close();
  }

  function resetReview() {
    setReview(null);
    setConfirmed(false);
    reviewButton.current?.focus();
  }

  async function disclose(id: string, button: HTMLButtonElement) {
    if (review?.id === id) { closeReview(); return; }
    setLoading(id);
    setError("");
    setConfirmed(false);
    setReview(null);
    try {
      const data = await json<{ seller: string }>(await fetch("/api/workspace?" + new URLSearchParams({ role: "customer", job: job.id, seller: id }), { cache: "no-store" }));
      reviewButton.current = button;
      setReview({ id, seller: data.seller });
    } catch (err) { setError(err instanceof Error ? err.message : "Seller details are unavailable."); }
    finally { setLoading(""); }
  }
  return <section className="panel">
    <div className="panel-title">
      <div><h3>{job.options.length > 1 ? "Compare quote options" : "Recommended quote"}</h3><p>USD · Estimated lead times</p></div>
      {hasDrawing && <a className="quote-drawing-link" href="/forge-mnf-240-rev-b.pdf" download>Drawing PDF</a>}
    </div>
    {hasDrawing && <p className="quote-scope-line"><strong>Ø24.50 mm bore and mounting faces</strong>
      <span>{job.id === "RFQ-1047" ? "Workspace example · Both include inspection" : "First article inspection"}</span>
    </p>}
    {comparison && <dl className="quote-comparison-summary">
      <div><dt>Quoted price</dt><dd>{comparison.priceDifference
        ? (comparison.priceDifference > 0 ? first.label : second.label) + " · " + money(Math.abs(comparison.priceDifference)) + " less"
        : "Same on both offers"}</dd></div>
      <div><dt>Lead time</dt><dd>{comparison.leadDifference
        ? (comparison.leadDifference > 0 ? first.label : second.label) + " · " + businessDays(Math.abs(comparison.leadDifference)) + " faster"
        : "Same on both offers"}</dd></div>
    </dl>}
    <div className="quote-offers" data-pair={quotes.length === 2}>{quotes.map(option => <article className="quote-offer-row" key={option.id} data-active={review?.id === option.id}>
      <h4 className="quote-offer-name">{quotes.length === 1 ? "Curated offer" : option.label}</h4>
      <div className="quote-offer-cost"><p className="price">{money(option.total)}</p><p className="price-detail">{money(option.unit)} / part{option.tooling ? " · " + money(option.tooling) + " tooling" : ""}</p></div>
      <dl className="quote-offer-specs">
        <div><dt>Lead time</dt><dd>{businessDays(option.days)}</dd></div>
        {option.notes && <div><dt>Quoted scope</dt><dd>{option.notes}</dd></div>}
      </dl>
      <button className="button outline compact" type="button" disabled={!!loading || busy} aria-expanded={review?.id === option.id}
        aria-haspopup="dialog" aria-controls={reviewId} onClick={event => void disclose(option.id, event.currentTarget)}>
        {loading === option.id ? "Loading seller…" : review?.id === option.id ? "Hide seller" : "Review seller"}
      </button>
      <PartnerScores scores={option.scores} />
    </article>)}</div>
    <dialog className="quote-confirm" id={reviewId} ref={reviewDialog} aria-labelledby={reviewId + "-title"} onClose={resetReview}>
      {review && selectedQuote && <>
        <div className="quote-confirm-heading">
          <div><p>{selectedQuote.label}</p><h4 ref={reviewHeading} id={reviewId + "-title"} tabIndex={-1}>Review pilot order</h4><strong>{review.seller}</strong></div>
          <button type="button" className="icon-button" aria-label="Close seller review" onClick={closeReview}><X size={22} /></button>
        </div>
        <dl className="quote-review-facts">
          <div><dt>Quoted price</dt><dd>{money(selectedQuote.total)}</dd></div>
          <div><dt>Lead time</dt><dd>{businessDays(selectedQuote.days)}</dd></div>
          <div><dt>Drawing revision</dt><dd>{job.partNumber} · Rev {job.rev}</dd></div>
          {selectedQuote.notes && <div><dt>Quoted scope</dt><dd>{selectedQuote.notes}</dd></div>}
        </dl>
        {hasDrawing && <ForgeInspection description={job.inspection} />}
        <p className="quote-confirm-notice">Simulation only. Confirm the quote to see its delivery workflow.</p>
        <label className="check"><input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} /> I confirm the seller and quoted scope for this pilot order.</label>
        <div className="quote-confirm-actions">
          <button type="button" className="button outline compact" onClick={closeReview}>Back to comparison</button>
          <button type="button" className="button ink compact" disabled={!confirmed || busy} onClick={() => void send({ type: "accept", id: job.id, optionId: review.id, confirmed: true }, "Pilot order confirmed.")}>Accept pilot quote</button>
        </div>
      </>}
    </dialog>
    {error && <p role="alert" className="inline-error">{error}</p>}
  </section>;
}

function RepControls({ job, busy, send }: { job: VisibleJob; busy: boolean; send: Send }) {
  const available = supplierIds.filter(id => !job.invites?.includes(id));
  const [checked, setChecked] = useState<Role[]>([]);
  const [picks, setPicks] = useState<string[]>([]);
  const [markup, setMarkup] = useState("5");
  const [strategy, setStrategy] = useState("single");
  const bids = job.bids ?? [];
  return <>
    <section className="panel">
      <h3>Route this RFQ</h3><p className="muted">Select qualified suppliers for this machining request.</p>
      <div className="supplier-grid">{supplierIds.map(id => {
        const invited = !available.includes(id);
        return <div key={id} className="routing-candidate"><label className="supplier-choice">
          <input type="checkbox" checked={invited || checked.includes(id)} disabled={invited} onChange={event => setChecked(current => event.target.checked ? [...current, id] : current.filter(item => item !== id))} />
          <span><strong>{suppliers[id].name}</strong><small>{suppliers[id].label}</small></span>
          {invited && <Badge tone={job.passes?.includes(id) ? "amber" : "green"}>{job.passes?.includes(id) ? "No quote" : "Invited"}</Badge>}
        </label><PartnerScores scores={samplePerformance[id]} /></div>;
      })}</div>
      <button className="button ink compact" type="button" disabled={busy || !available.some(id => checked.includes(id))} onClick={async () => {
        if (await send({ type: "route", id: job.id, suppliers: available.filter(id => checked.includes(id)) }, "Supplier invitations created. Switch to a supplier to respond.")) setChecked([]);
      }}>Route to selected suppliers</button>
    </section>
    {job.stage === "Supplier quoting" && <section className="panel">
      <h3>Quote review</h3>
      {!bids.length ? <p className="muted">Waiting for bids. Switch to an invited supplier to submit a response.</p> :
        <form onSubmit={event => { event.preventDefault(); void send({ type: "publish", id: job.id, bidIds: picks, markup: Number(markup) }, "Customer quote published."); }}>
          <div className="form-grid"><label>Quote display<select value={strategy} onChange={event => { setStrategy(event.target.value); setPicks([]); }}><option value="single">Single recommended offer</option><option value="compare">Compare approved offers</option></select></label>
            <label>Markup (%)<input required type="number" min="0" max="100" step="0.1" value={markup} onChange={event => setMarkup(event.target.value)} /></label></div>
          {bids.map(bid => {
            const price = sellPrice(bid, Number(markup));
            const total = price.unit * job.qty + price.tooling;
            const profit = total - bid.unit * job.qty - bid.tooling;
            return <div className="commercial-bid" key={bid.id}><label className="bid-row" key={bid.id}><input type={strategy === "single" ? "radio" : "checkbox"} name={strategy === "single" ? "approved-option" : undefined} checked={picks.includes(bid.id)} onChange={event => setPicks(current => strategy === "single" ? [bid.id] : event.target.checked ? [...current, bid.id] : current.filter(id => id !== bid.id))} />
            <span><strong>{suppliers[bid.supplier].name}</strong><small>{bid.days} business days</small></span>
            <span className="sell-total"><strong>{money(total)}</strong><small>Customer price</small></span></label>
            <dl className="commercial-facts"><div><dt>Gross profit</dt><dd>{money(profit)}</dd></div><div><dt>Gross margin</dt><dd>{total ? (100 * profit / total).toFixed(1) : "0.0"}%</dd></div><div><dt>Supplier unit cost</dt><dd>{money(bid.unit)}</dd></div><div><dt>Supplier tooling</dt><dd>{money(bid.tooling)}</dd></div></dl>
            {bid.notes && <p className="muted">{bid.notes}</p>}
            <PartnerScores scores={samplePerformance[bid.supplier]} /></div>;
          })}
          {picks.length > 5 && <p className="inline-error">Choose up to five options.</p>}
          <button className="button ink compact" disabled={busy || picks.length < (strategy === "single" ? 1 : 2) || picks.length > 5} type="submit">Approve and publish quote</button>
        </form>}
    </section>}
  </>;
}

function SupplierControls({ job, role, busy, send }: { job: VisibleJob; role: typeof supplierIds[number]; busy: boolean; send: Send }) {
  const [unit, setUnit] = useState(role === "atlas" ? "220" : role === "meridian" ? "255" : "205");
  const [days, setDays] = useState(String(suppliers[role].lead));
  const [tooling, setTooling] = useState("0");
  const [notes, setNotes] = useState("");
  const declined = job.passes?.includes(role);
  return <section className="panel"><h3>Your supplier response</h3>
    {job.bids?.map(bid => <div className="list-line" key={bid.id}><strong>Bid submitted</strong><span>{money(bid.unit)} / part · {bid.days} business days</span></div>)}
    {declined ? <p className="muted">You declined this invitation.</p> : <form onSubmit={async event => {
      event.preventDefault();
      if (await send({ type: "bid", id: job.id, bid: { unit: Math.round(Number(unit) * 100), tooling: Math.round(Number(tooling) * 100), days: Number(days), notes } }, "Bid submitted to Forge.")) setNotes("");
    }}>
      <div className="form-grid three">
        <label>Unit price (USD)<input required type="number" min="0.01" max="1000000" step=".01" value={unit} onChange={event => setUnit(event.target.value)} /></label>
        <label>Lead time (days)<input required type="number" min="1" max="365" value={days} onChange={event => setDays(event.target.value)} /></label>
        <label>Tooling (USD)<input type="number" min="0" max="1000000" step=".01" value={tooling} onChange={event => setTooling(event.target.value)} /></label>
      </div>
      <label className="full-field">Scope or exceptions<textarea maxLength={240} value={notes} onChange={event => setNotes(event.target.value)} /></label>
      <div className="row-actions"><button className="button ink compact" type="submit" disabled={busy}>{job.bids?.length ? "Add a pricing tier" : "Submit bid"}</button>
      {!job.bids?.length && <button className="button outline compact" type="button" disabled={busy} onClick={() => void send({ type: "pass", id: job.id }, "Forge was notified of your no-quote response.")}>Decline to quote</button>}</div>
    </form>}
  </section>;
}


function OrderDetail({ job, role, busy, send }: { job: VisibleJob; role: Role; busy: boolean; send: Send }) {
  const order = job.order!;
  const winning = job.options.find(option => option.id === order.optionId);
  const partner = role === "rep" || role === "customer" ? winning?.supplier : role;
  const [note, setNote] = useState("");
  const [step, setStep] = useState(order.step);
  const [eta, setEta] = useState(order.eta);
  const [tracking, setTracking] = useState(order.tracking);
  const [delayed, setDelayed] = useState(false);
  const [message, setMessage] = useState("");
  return <div className="detail-stack">
    <section className="panel order-summary">
      <div><p className="eyebrow earth">Supplier-estimated delivery</p><strong>{readableDate(order.eta)}</strong><p>Last activity {readableDate(job.activity.at(-1)?.at ?? "")}</p></div>
      <div><p className="eyebrow earth">Manufacturing partner</p><strong>{partner ? suppliers[partner].name : "View accepted quote"}</strong><p>{partner && suppliers[partner].contact} · Sample contact</p></div>
      {order.tracking && <div><p className="eyebrow earth">Tracking reference</p><strong>{order.tracking}</strong><p>Supplier-reported</p></div>}
    </section>
    {order.delay && <section className="delay-box"><Activity size={21} /><div><h3>Supplier reported a delay</h3><p>{order.delay.note}</p>
      {role === "rep" && order.delay.id && (order.delay.acknowledged ? <Badge tone="green">Acknowledged</Badge> : <button className="button outline compact" disabled={busy} onClick={() => void send({ type: "ack", id: job.id, updateId: order.delay!.id! }, "Delay acknowledged.")}>Acknowledge delay</button>)}</div></section>}
    <section className="panel accepted-revision">
      <div className="accepted-revision-head"><div><h3>Accepted revision</h3><p>{job.partNumber} · Rev {job.rev} · {job.qty} pcs</p></div>
        {winning && <div><span>Accepted total</span><strong>{money(winning.unit * job.qty + winning.tooling)}</strong></div>}
      </div>
      {winning?.notes && <p className="accepted-scope">{winning.notes}</p>}
      {isSampleHousing(job) && job.inspection && <ForgeInspection description={job.inspection} />}
      {job.files.map(file => <div className="file-row" key={file.name}><FileText size={17} /><span>{file.name}</span><small>{Math.ceil(file.size / 1000)} KB</small></div>)}
    </section>
    <details className="panel detail-disclosure order-milestones">
      <summary><Package size={17} aria-hidden="true" /><span className="visually-hidden">Order progress · </span>{milestones[order.step]}
        {order.step < milestones.length - 1 && <span className="order-next">Next · {milestones[order.step + 1]}</span>}<ChevronDown size={17} aria-hidden="true" />
      </summary>
      <Tracker labels={milestones} active={order.step} />
    </details>
    {role !== "rep" && role !== "customer" && <section className="panel">
      <h3>Report a milestone</h3><p className="muted">The customer tracker reflects your update immediately.</p>
      <form onSubmit={async event => {
        event.preventDefault();
        if (await send({ type: "milestone", id: job.id, step, eta, note, delayed, tracking }, "Order update posted to the customer tracker.")) {
          setNote("");
          setDelayed(false);
        }
      }}>
        <div className="form-grid"><label>Milestone<select value={step} onChange={event => setStep(Number(event.target.value))}>
          {milestones.map((label, index) => <option key={label} value={index} disabled={index < order.step}>{label}</option>)}
        </select></label><label>Estimated delivery<input required type="date" value={eta} onChange={event => setEta(event.target.value)} /></label></div>
        {step >= 5 && <label className="full-field">Tracking reference <span className="muted">(optional)</span><input maxLength={80} value={tracking} onChange={event => setTracking(event.target.value)} /></label>}
        <label className="check"><input type="checkbox" checked={delayed} onChange={event => { setDelayed(event.target.checked); if (event.target.checked && eta === order.eta) setEta(dateAfter(2, order.eta)); }} /> Flag this update as a delay</label>
        <label className="full-field">{delayed ? "Reason for the delay" : "Customer-visible note"}<textarea required={delayed} maxLength={350} value={note} onChange={event => setNote(event.target.value)} /></label>
        <button className="button ink compact" type="submit" disabled={busy}>Post milestone update</button>
      </form>
    </section>}
    {role === "customer" && <ForgeContact order />}
    <section className="panel" id="order-conversation"><h3>Order conversation</h3><p className="muted">Messages are visible to the customer, Forge, and the awarded supplier.</p>
      {job.activity.filter(entry => /^(Forge|Customer|Atlas Precision|Meridian Toolworks|Ridge CNC) · /.test(entry.text)).map(entry => <div className="list-line" key={entry.id}><span>{entry.text}</span><small>{readableDate(entry.at)}</small></div>)}
      <form className="message-form" onSubmit={async event => { event.preventDefault(); if (await send({ type: "message", id: job.id, text: message }, "Message posted.")) setMessage(""); }}>
        <label className="visually-hidden" htmlFor="order-message">Order message</label><input id="order-message" maxLength={480} required placeholder="Write a message" value={message} onChange={event => setMessage(event.target.value)} /><button className="button ink compact" type="submit" disabled={busy || !message.trim()}>Send</button>
      </form>
    </section>
    <Timeline job={job} />
  </div>;
}
