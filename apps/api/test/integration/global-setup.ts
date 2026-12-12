import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import type { TestProject } from "vitest/node";
import { createDb } from "../../src/db/client.js";
import { migrateToLatest } from "../../src/db/migrator.js";
import { POSTGRES_IMAGE } from "../helpers/postgres-image.js";

declare module "vitest" {
  export interface ProvidedContext {
    databaseUrl: string;
  }
}

let container: StartedPostgreSqlContainer | undefined;

export async function setup(project: TestProject) {
  container = await new PostgreSqlContainer(POSTGRES_IMAGE)
    .withDatabase("lazyfx_test")
    .withUsername("lazyfx_test")
    .withPassword("fake-test-password")
    .start();
  const url = container.getConnectionUri();
  const db = createDb(url, 1);
  try {
    await migrateToLatest(db);
  } finally {
    await db.destroy();
  }
  project.provide("databaseUrl", url);
}

export async function teardown() {
  await container?.stop();
}
