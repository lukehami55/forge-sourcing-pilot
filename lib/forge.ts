import { samplePerformance, type Performance } from "./partner-performance";
import { z } from "zod";

export const suppliers = {
  atlas: { name: "Atlas Precision", contact: "Morgan Ellis", label: "Preferred · 3-axis CNC", lead: 10 },
  meridian: { name: "Meridian Toolworks", contact: "Jordan Park", label: "Alternate · 5-axis CNC", lead: 7 },
  ridge: { name: "Ridge CNC", contact: "Taylor Ross", label: "Alternate · 3- and 5-axis CNC", lead: 12 },
} as const;
export const supplierIds = ["atlas", "meridian", "ridge"] as const;
export type Supplier = typeof supplierIds[number];
export type Role = "customer" | "rep" | Supplier;
export const intents = ["Prototype", "Pilot / Validation", "Production"] as const;
export const milestones = ["Confirmed", "Scheduled", "Manufacturing", "Inspection", "Ready to ship", "Shipped", "Delivered"] as const;
const stageNames = ["Reviewing", "Supplier quoting", "Quote ready", "Ordered"] as const;
type Stage = typeof stageNames[number];

const clean = (max: number) => z.string().trim().min(1).max(max);
const attachment = z.object({ name: clean(160).regex(/\.(step|stp|pdf)$/i), size: z.number().int().min(1).max(20_000_000) });
export const draftSchema = z.object({
  part: clean(90), partNumber: clean(40), rev: clean(20), qty: z.number().int().min(1).max(100_000),
  mode: z.enum(intents), material: clean(80), company: clean(100), contact: clean(100),
  email: z.string().trim().email().max(150), target: z.string().max(10).regex(/^(|\d{4}-\d{2}-\d{2})$/),
  inspection: z.string().trim().max(140), notes: z.string().trim().max(600),
  files: z.array(attachment).min(1).max(10).refine(files => files.some(file => /\.(step|stp)$/i.test(file.name)), "Add a STEP model"),
});
type Draft = z.infer<typeof draftSchema>;
const bidValues = z.object({
  unit: z.number().int().min(1).max(100_000_000), days: z.number().int().min(1).max(365),
  tooling: z.number().int().min(0).max(100_000_000), notes: z.string().trim().max(240),
});
type Bid = z.infer<typeof bidValues> & { id: string; supplier: Supplier };

type Activity = { id: string; at: string; text: string; audience: "shared" | "rep" };
type Published = { id: string; supplier: Supplier; unit: number; tooling: number; days: number; notes: string };
type Order = { id: string; optionId: string; step: number; eta: string; acceptedAt: string; tracking: string; delay?: { id: string; note: string; acknowledged: boolean } };
export type Job = Draft & {
  id: string; stage: Stage; created: string; invites: Supplier[];
  bids: Bid[]; passes: Supplier[]; options: Published[]; order?: Order; activity: Activity[];
};
export type Workspace = { jobs: Job[] };

export type VisibleJob = Omit<Job, "invites" | "bids" | "passes" | "options" | "order"> & {
  invites?: Supplier[]; bids?: Bid[]; passes?: Supplier[];
  options: (Omit<Published, "supplier"> & { supplier?: Supplier; label: string; scores: Performance })[];
  order?: Omit<Order, "delay"> & { delay?: { note: string; id?: string; acknowledged?: boolean } };
};
export type View = { role: Role; jobs: VisibleJob[] };

export const roleSchema = z.enum(["customer", "rep", ...supplierIds]);
const jobId = clean(40);
const actionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("submit"), draft: draftSchema }),
  z.object({ type: z.literal("route"), id: jobId, suppliers: z.array(z.enum(supplierIds)).min(1).max(3) }),
  z.object({ type: z.literal("bid"), id: jobId, bid: bidValues }),
  z.object({ type: z.literal("pass"), id: jobId }),
  z.object({ type: z.literal("publish"), id: jobId, bidIds: z.array(jobId).min(1).max(5), markup: z.number().min(0).max(100) }),
  z.object({ type: z.literal("accept"), id: jobId, optionId: jobId, confirmed: z.literal(true) }),
  z.object({ type: z.literal("milestone"), id: jobId, step: z.number().int().min(0).max(6), eta: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), note: z.string().trim().max(350), delayed: z.boolean(), tracking: z.string().trim().max(80) }),
  z.object({ type: z.literal("ack"), id: jobId, updateId: jobId }),
  z.object({ type: z.literal("message"), id: jobId, text: clean(480) }),
]);
export type Action = z.infer<typeof actionSchema>;
export const commandSchema = z.object({ role: roleSchema, action: actionSchema });

export const demoDraft: Draft = {
  part: "Manifold housing", partNumber: "MNF-240", rev: "B", qty: 8, mode: "Pilot / Validation",
  material: "Aluminum 6061-T6", company: "Example Instruments", contact: "Avery Chen",
  email: "avery@example.com", target: "", inspection: "First article inspection · Bore and mounting faces",
  notes: "Verify the primary bore and mounting faces before running the batch.",
  files: [{ name: "MNF-240_revB.step", size: 184600 }, { name: "MNF-240_revB.pdf", size: 92700 }],
};

export const sampleOffers = {
  atlas: { notes: "First article inspection included" },
  meridian: { notes: "Inspection price pending" },
} as const;
export type SampleShop = keyof typeof sampleOffers;

export function isSampleHousing(part: Pick<Draft, "partNumber" | "rev" | "files">) {
  return part.partNumber === demoDraft.partNumber && part.rev === demoDraft.rev &&
    part.files.some(file => file.name === demoDraft.files[0].name);
}

export function sampleQuoteHref(quantity: number, intent: Draft["mode"], supplier?: Supplier) {
  const query = new URLSearchParams({ view: "new", sample: "1", quantity: String(quantity), intent });
  if (supplier === "atlas" || supplier === "meridian") query.set("compared", supplier);
  return "/workspace?" + query;
}

export function sampleShopFromQuery(query: URLSearchParams): SampleShop | undefined {
  const shop = query.get("compared");
  return shop === "atlas" || shop === "meridian" ? shop : undefined;
}

export function sampleDraftFromQuery(query: URLSearchParams): Draft {
  const quantity = Number(query.get("quantity"));
  const intent = query.get("intent");
  const mode = intents.find(option => option === intent) ?? demoDraft.mode;
  const qty = Number.isInteger(quantity) && quantity >= 1 && quantity <= 100_000 ? quantity : demoDraft.qty;
  const shop = sampleShopFromQuery(query);
  const reviewedQuote = shop
    ? demoDraft.notes + " Demo quote reviewed with " + suppliers[shop].name + ". " + sampleOffers[shop].notes + "."
    : demoDraft.notes;
  const notes = shop === "meridian" ? reviewedQuote + " Request a price for first article inspection." : reviewedQuote;
  return { ...demoDraft, qty, mode, notes };
}

function activity(text: string, audience: Activity["audience"] = "shared", at = new Date().toISOString()): Activity {
  return { text, audience, at, id: crypto.randomUUID() };
}

export function dateAfter(days: number, startingDate?: string) {
  const now = startingDate ? new Date(startingDate + "T12:00:00Z") : new Date();
  now.setUTCDate(now.getUTCDate() + days);
  return now.toISOString().slice(0, 10);
}

function businessDateAfter(days: number) {
  const date = new Date();
  while (days > 0) {
    date.setUTCDate(date.getUTCDate() + 1);
    if (date.getUTCDay() !== 0 && date.getUTCDay() !== 6) days--;
  }
  return date.toISOString().slice(0, 10);
}

function example(id: string, draft: Draft, stage: Stage, daysAgo: number): Job {
  const created = dateAfter(-daysAgo) + "T15:00:00.000Z";
  return { ...draft, id, stage, created, invites: [], bids: [], passes: [], options: [], activity: [activity("Request submitted to Forge.", "shared", created)] };
}

export function seed(): Workspace {
  const ready = example("RFQ-1047", demoDraft, "Quote ready", 3);
  ready.invites = ["atlas", "meridian"];
  ready.options = [
    { id: "sample-a", supplier: "atlas", unit: 23100, tooling: 0, days: 10, notes: "First article inspection included." },
    { id: "sample-b", supplier: "meridian", unit: 26800, tooling: 0, days: 7, notes: "First article inspection included. Expedited production." },
  ];
  ready.activity.push(activity("Forge approved and published two quote options."));
  const review = example("RFQ-1052", { ...demoDraft, part: "Sensor mounting bracket", partNumber: "BRK-110", rev: "A", qty: 12, mode: "Prototype", inspection: "", files: [{ name: "BRK-110_revA.step", size: 54200 }] }, "Reviewing", 0);
  const order = example("RFQ-1039", { ...demoDraft, part: "Fixture base plate", partNumber: "FXT-018", rev: "C", qty: 24, mode: "Production", files: [{ name: "FXT-018_revC.step", size: 78200 }] }, "Ordered", 9);
  order.invites = ["atlas", "ridge"];
  order.options = [{ id: "sample-order", supplier: "atlas", unit: 9600, tooling: 0, days: 14, notes: "Dimensional report included." }];
  order.order = { id: "ORD-1039", optionId: "sample-order", step: 2, eta: dateAfter(5), acceptedAt: dateAfter(-6), tracking: "" };
  order.activity.push(activity("Atlas Precision reported manufacturing in progress."));
  return { jobs: [review, ready, order] };
}

const isSupplier = (role: Role): role is Supplier => role !== "customer" && role !== "rep";

export function view(workspace: Workspace, role: Role): View {
  const jobs = workspace.jobs
    .filter(job => !isSupplier(role) || (job.order ? job.options.some(option => option.id === job.order?.optionId && option.supplier === role) : job.invites.includes(role)))
    .map((job): VisibleJob => {
      const { invites, bids, passes, options, order, activity: timeline, ...base } = job;
      const output: VisibleJob = {
        ...base,
        activity: timeline.filter(entry => entry.audience === "shared" || role === "rep"),
        options: [],
      };
      if (order) {
        const { delay, ...fields } = order;
        output.order = { ...fields, ...(delay ? { delay: role === "rep" ? delay : { note: delay.note } } : {}) };
      }
      if (role === "rep") {
        output.invites = invites;
        output.bids = bids;
        output.passes = passes;
      }
      if (isSupplier(role)) {
        output.company = "";
        output.contact = "";
        output.email = "";
        output.bids = bids.filter(bid => bid.supplier === role);
        output.passes = passes.filter(supplier => supplier === role);
      }
      if (role === "customer" || role === "rep") {
        output.options = options
          .map(({ supplier, ...option }, index) => ({
            ...option, scores: samplePerformance[supplier], label: "Supplier " + String.fromCharCode(65 + index),
            ...(role === "rep" || option.id === order?.optionId ? { supplier } : {}),
          }))
          .filter(option => role === "rep" || !order || option.id === order.optionId);
      }
      return output;
    });
  return { role, jobs };
}

export function selectedSeller(workspace: Workspace, jobId: string, optionId: string) {
  const job = workspace.jobs.find(item => item.id === jobId && item.stage === "Quote ready");
  const option = job?.options.find(item => item.id === optionId);
  return option ? suppliers[option.supplier].name : null;
}

export class WorkflowError extends Error {}

function requireState(condition: unknown, text: string): asserts condition {
  if (!condition) throw new WorkflowError(text);
}

export function sellPrice(bid: { unit: number; tooling: number }, markup: number) {
  return {
    unit: Math.round(bid.unit * (1 + markup / 100)),
    tooling: Math.round(bid.tooling * (1 + markup / 100)),
  };
}

export function apply(workspace: Workspace, role: Role, action: Action) {
  if (action.type === "submit") {
    requireState(role === "customer", "Switch to the customer workspace to submit a request.");
    requireState(workspace.jobs.length < 80, "This pilot workspace has reached its request limit.");
    const id = "RFQ-" + crypto.randomUUID().slice(0, 6).toUpperCase();
    const job = example(id, action.draft, "Reviewing", 0);
    job.created = new Date().toISOString();
    job.activity = [activity("Request submitted to Forge.")];
    workspace.jobs.unshift(job);
    return id;
  }
  const job = workspace.jobs.find(item => item.id === action.id);
  requireState(job, "Request not found.");
  const winningSupplier = job.options.find(option => option.id === job.order?.optionId)?.supplier;
  if (isSupplier(role)) {
    requireState(job.order ? role === winningSupplier : job.invites.includes(role), "This request is outside the selected supplier workspace.");
  }
  switch (action.type) {
    case "route": {
      requireState(role === "rep" && ["Reviewing", "Supplier quoting"].includes(job.stage), "Only Forge can route an open RFQ.");
      const added = [...new Set(action.suppliers)].filter(supplier => !job.invites.includes(supplier));
      requireState(added.length, "Choose at least one new supplier.");
      job.invites.push(...added);
      job.stage = "Supplier quoting";
      job.activity.push(activity("Forge sent the RFQ to manufacturing partners."));
      break;
    }
    case "bid":
      requireState(isSupplier(role) && job.stage === "Supplier quoting" && !job.passes.includes(role), "The RFQ is closed to bids for this supplier.");
      requireState(job.bids.filter(bid => bid.supplier === role).length < 5, "Each supplier can submit up to five options.");
      job.bids.push({ ...action.bid, id: crypto.randomUUID(), supplier: role });
      job.activity.push(activity(suppliers[role].name + " submitted a bid.", "rep"));
      break;
    case "pass":
      requireState(isSupplier(role) && job.stage === "Supplier quoting" && !job.passes.includes(role) && !job.bids.some(bid => bid.supplier === role), "This supplier has already responded or quoting is closed.");
      job.passes.push(role);
      job.activity.push(activity(suppliers[role].name + " declined to quote.", "rep"));
      break;
    case "publish": {
      requireState(role === "rep" && job.stage === "Supplier quoting", "Only Forge can publish a supplier quote.");
      const ids = [...new Set(action.bidIds)];
      const bids = ids.map(id => job.bids.find(bid => bid.id === id));
      requireState(bids.every(bid => !!bid), "Select valid bids from this RFQ.");
      job.options = (bids as Bid[]).map(bid => ({
        ...bid, id: crypto.randomUUID(),
        ...sellPrice(bid, action.markup),
      }));
      job.stage = "Quote ready";
      job.activity.push(activity(ids.length === 1 ? "Forge approved and published your quote." : "Forge approved and published " + ids.length + " quote options."));
      job.activity.push(activity("Applied markup of " + action.markup + "%.", "rep"));
      break;
    }
    case "accept": {
      requireState(role === "customer" && job.stage === "Quote ready", "This quote is unavailable for acceptance.");
      const option = job.options.find(item => item.id === action.optionId);
      requireState(option, "Select an available quote option.");
      job.order = {
        id: job.id.replace("RFQ", "ORD"), optionId: option.id, step: 0,
        eta: businessDateAfter(option.days), acceptedAt: new Date().toISOString(), tracking: "",
      };
      job.stage = "Ordered";
      job.activity.push(activity("Customer accepted the pilot quote. Order confirmed."));
      break;
    }
    case "milestone": {
      requireState(isSupplier(role) && role === winningSupplier && job.order, "Only the awarded supplier can update this order.");
      requireState(action.step >= job.order.step, "Choose the current milestone or a later one.");
      requireState(!action.delayed || action.note.trim(), "Tell the customer what caused the delay.");
      const delay = action.delayed || action.eta > job.order.eta;
      job.order.step = action.step;
      job.order.eta = action.eta;
      if (action.step >= 5) job.order.tracking = action.tracking;
      if (delay) job.order.delay = { id: crypto.randomUUID(), note: action.note || "Supplier revised the estimated delivery date.", acknowledged: false };
      job.activity.push(activity(suppliers[role].name + " reported " + milestones[action.step].toLowerCase() + (action.note ? " · " + action.note : ".")));
      break;
    }
    case "ack":
      requireState(role === "rep" && job.order?.delay?.id === action.updateId && !job.order.delay.acknowledged, "There is no matching open delay to acknowledge.");
      job.order.delay.acknowledged = true;
      job.activity.push(activity("Forge acknowledged the supplier delay.", "rep"));
      break;
    case "message":
      requireState(job.order && job.activity.length < 160, "Messaging is only available in an open pilot order workspace.");
      job.activity.push(activity((role === "rep" ? "Forge" : role === "customer" ? "Customer" : suppliers[role].name) + " · " + action.text));
      break;
  }
  return job.id;
}
