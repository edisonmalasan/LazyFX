import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createContractApp } from "../contract-app.js";
import { serializeOpenApiDocument } from "../openapi.js";

const target = fileURLToPath(new URL("../../openapi.json", import.meta.url));
writeFileSync(target, serializeOpenApiDocument(createContractApp()));
process.stdout.write(`wrote ${target}\n`);
