import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import type { Workspace } from "../lib/forge";

export const workspaces = sqliteTable("forge_pilot_workspaces", {
  userId: text("user_id").primaryKey(),
  version: integer("version").notNull(),
  data: text("data", { mode: "json" }).$type<Workspace>().notNull(),
});
