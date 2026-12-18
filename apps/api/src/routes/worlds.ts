import { Hono } from "hono"

export default new Hono()
  .get("/upload",async (c) => {

    return c.json({});
  });