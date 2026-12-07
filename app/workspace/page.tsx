import type { Metadata } from "next";
import Forge from "../forge-app";
import { sampleDraftFromQuery, sampleShopFromQuery } from "../../lib/forge";

export const metadata: Metadata = { title: "Workspace | Forge" };

export default async function WorkspacePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    if (typeof value === "string") query.set(key, value);
  }
  const page = query.get("view") === "new" ? "new" : "workspace";
  const submitted = query.get("submitted");
  const request = submitted && /^RFQ-[A-Z0-9]+$/.test(submitted) ? submitted : undefined;
  const initialSample = page === "new" && query.get("sample") === "1" && query.get("from") !== "design" && query.get("resume") !== "1"
    ? { draft: sampleDraftFromQuery(query), shop: sampleShopFromQuery(query) }
    : undefined;
  return <Forge page={page} request={request} initialSample={initialSample} />;
}
