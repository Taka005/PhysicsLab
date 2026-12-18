import { Hono } from "hono"
import { db } from "../../db";
import { users } from "../../db/schema";

export default new Hono()
  .get("/upload",async (c) => {

    const stored = await db
      .select()
      .from(users);

    return c.json(stored);
  });