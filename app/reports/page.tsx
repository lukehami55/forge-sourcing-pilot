import { eq } from "drizzle-orm";
import { getDb } from "../../db";
import { workspaces } from "../../db/schema";
import { seed } from "../../lib/forge";
import { reportingEvents } from "../../lib/reporting";
import { requireChatGPTUser } from "../chatgpt-auth";
import { ForgeBrand } from "../site-brand";
import { Reports } from "./reports";

export default async function ReportsPage() {
  const user = await requireChatGPTUser("/reports");
  const [row] = await getDb().select().from(workspaces).where(eq(workspaces.userId, user.userId)).limit(1);
  return <>
    <header className="site-header workspace-header"><div className="shell nav"><ForgeBrand />
      <span className="nav-pilot">Administrator demo</span><a className="workspace-back-link" href="/workspace">Workspace</a>
    </div></header>
    <main className="shell workspace"><div className="workspace-top"><div><p className="eyebrow">Administrator workspace</p>
      <h1>Financial activity</h1><p>Requests, released quotes, and booked sales in your sample workspace.</p></div></div>
      <Reports events={reportingEvents(row?.data ?? seed())} />
    </main>
  </>;
}
