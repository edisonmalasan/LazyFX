import type { Migration } from "kysely/migration";
import * as m0001 from "./0001_accounts.js";
import * as m0002 from "./0002_rate_limits.js";
import * as m0003 from "./0003_purchases.js";
import * as m0004 from "./0004_devices.js";

/** Ordered by key. Add new migrations here; never edit or remove an applied one. */
export const migrations: Record<string, Migration> = {
  "0001_accounts": m0001,
  "0002_rate_limits": m0002,
  "0003_purchases": m0003,
  "0004_devices": m0004,
};
