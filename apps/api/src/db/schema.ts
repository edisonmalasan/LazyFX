import type { ColumnType, Generated, Selectable } from "kysely";

export interface AccountsTable {
  id: Generated<string>;
  issuer: string;
  subject: string;
  created_at: ColumnType<Date, never, never>;
}

export interface RateLimitsTable {
  key: string;
  window_start: Date;
  count: number;
}

export interface Database {
  accounts: AccountsTable;
  rate_limits: RateLimitsTable;
}

export type AccountRow = Selectable<AccountsTable>;
