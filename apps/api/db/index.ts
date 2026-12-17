import { mkdirSync } from "node:fs";
import { dirname } from "path";
import { Database } from "bun:sqlite";
import { drizzle } from "drizzle-orm/bun-sqlite";
import * as schema from "./schema";

const dbFileName = "./data/app.db";

mkdirSync(dirname(dbFileName), { recursive: true });

export const sqlite = new Database(dbFileName);

sqlite.run("PRAGMA journal_mode = WAL;");
sqlite.run("PRAGMA foreign_keys = ON;");

export const db = drizzle({ client: sqlite, schema });
