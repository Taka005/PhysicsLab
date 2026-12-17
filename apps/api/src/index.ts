import { Hono } from "hono";
import { cors } from "hono/cors";

const app = new Hono()
  .use("*", cors())
  .get("/", (c) => c.json({ service: "physicslab-api" }))
  .get("/health", (c) => c.json({ status: "ok" }));

export type AppType = typeof app;
export default app;
