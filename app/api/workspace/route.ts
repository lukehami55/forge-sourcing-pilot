import { and, eq } from "drizzle-orm";
import { getDb } from "../../../db";
import { workspaces } from "../../../db/schema";
import { getChatGPTUser } from "../../chatgpt-auth";
import { apply, commandSchema, roleSchema, seed, selectedSeller, view, WorkflowError } from "../../../lib/forge";

const noCache = { "Cache-Control": "no-store" };

function respond(data: unknown, status = 200) {
  return Response.json(data, { status, headers: noCache });
}

export async function GET(request: Request) {
  const identity = await getChatGPTUser();
  if (!identity) return respond({ error: "Sign in to open your private pilot workspace." }, 401);
  const query = new URL(request.url).searchParams;
  const role = roleSchema.safeParse(query.get("role") ?? "customer");
  if (!role.success) return respond({ error: "Choose a valid workspace role." }, 400);
  const db = getDb();
  const [row] = await db.select().from(workspaces).where(eq(workspaces.userId, identity.userId)).limit(1);
  const data = row?.data ?? seed();
  if (query.has("seller")) {
    if (role.data !== "customer") return respond({ error: "Seller review is available in the customer workspace." }, 400);
    const seller = selectedSeller(data, query.get("job") ?? "", query.get("seller") ?? "");
    return seller ? respond({ seller }) : respond({ error: "This option is unavailable." }, 404);
  }
  return respond(view(data, role.data));
}

export async function POST(request: Request) {
  const identity = await getChatGPTUser();
  if (!identity) return respond({ error: "Sign in to edit your private pilot workspace." }, 401);
  if (request.headers.get("sec-fetch-site") === "cross-site") return respond({ error: "Use the Forge workspace to send updates." }, 403);
  if (Number(request.headers.get("content-length")) > 25000) return respond({ error: "The request is too large." }, 413);
  const command = commandSchema.safeParse(await request.json().catch(() => null));
  if (!command.success) {
    return respond({ error: "Check " + (command.error.issues[0]?.path.slice(1).join(" ") || "the form") + " and try again." }, 400);
  }
  const { role, action } = command.data;
  const db = getDb();
  for (let attempt = 0; attempt < 3; attempt++) {
    const [row] = await db.select().from(workspaces).where(eq(workspaces.userId, identity.userId)).limit(1);
    const data = row?.data ?? seed();
    let id;
    try { id = apply(data, role, action); }
    catch (error) {
      if (error instanceof WorkflowError) return respond({ error: error.message }, 409);
      throw error;
    }
    const changed = row
      ? await db.update(workspaces).set({ version: row.version + 1, data })
          .where(and(eq(workspaces.userId, identity.userId), eq(workspaces.version, row.version))).returning({ version: workspaces.version })
      : await db.insert(workspaces).values({ userId: identity.userId, version: 1, data })
          .onConflictDoNothing().returning({ version: workspaces.version });
    if (changed.length) return respond({ ...view(data, role), id });
  }
  return respond({ error: "The workspace changed. Try again." }, 409);
}
