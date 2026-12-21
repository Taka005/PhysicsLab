import { Hono } from "hono";
import { cors } from "hono/cors";
import auth from "./routes/auth";
import worlds from "./routes/worlds";
import users from "./routes/users";

const app = new Hono()
  .use(
    "*",
    cors({
      origin: (origin, c) => {
        const allowed = [process.env.FRONTEND_URL!, "http://localhost:3000"];
        return allowed.includes(origin) ? origin : null;
      },
      credentials: true,
      allowHeaders: ["Content-Type", "Authorization"],
      allowMethods: ["GET", "POST", "DELETE", "OPTIONS"],
    })
  )
  .get("/", (c) => c.json({ status: "ok" }))
  .route("/auth",auth)
  .route("/worlds",worlds)
  .route("/users",users);

export type AppType = typeof app;
export default app;
