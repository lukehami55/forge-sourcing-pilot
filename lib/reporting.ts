import type { Workspace } from "./forge";

export type ReportEvent = { month: string; kind: "request" | "release" | "booking"; amount: number; order?: string; part?: string };

export function reportingEvents(workspace: Workspace): ReportEvent[] {
  const events: ReportEvent[] = [];
  for (const job of workspace.jobs) {
    events.push({ month: job.created.slice(0, 7), kind: "request", amount: 0 });
    const release = job.activity.find(entry => entry.text.startsWith("Forge approved and published"));
    if (release) events.push({ month: release.at.slice(0, 7), kind: "release", amount: 0 });
    const order = job.order;
    if (!order) continue;
    const accepted = job.options.find(option => option.id === order.optionId);
    if (accepted) events.push({ month: order.acceptedAt.slice(0, 7), kind: "booking",
      amount: accepted.unit * job.qty + accepted.tooling, order: order.id, part: job.part });
  }
  return events;
}
