import { Hono } from "hono"
import { db } from "../../db";
import { users } from "../../db/schema";
import { eq } from "drizzle-orm";
import { verify } from "hono/jwt";
import z from "zod";
import { zValidator } from "@hono/zod-validator";

const updateMeSchema = z.object({
  name: z.string().optional(),
});

export default new Hono()
  .get("/me",async (c) => {
    const authHeader = c.req.header("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return c.json({ message: "Unauthorized" }, 401);
    }

    const token = authHeader.slice("Bearer ".length).trim();
    if (!token) {
      return c.json({ message: "Unauthorized" }, 401);
    }

    let userId: string;
    try {
      const payload = await verify(token, process.env.JWT_ACCESS_SECRET!, "HS256");

      if (payload.type !== "access" || typeof payload.sub !== "string") return c.json({ message: "Invalid token" }, 401);

      userId = payload.sub;
    } catch {
      return c.json({ message: "Invalid or expired token" }, 401);
    }

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id,userId))
      .limit(1);

    if (!user) return c.json({ message: "Unauthorized" }, 401);

    return c.json(user);
  })
  .post("/me",zValidator("json", updateMeSchema), async (c) => {
    const authHeader = c.req.header("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return c.json({ message: "Unauthorized" }, 401);
    }

    const token = authHeader.slice("Bearer ".length).trim();
    if (!token) {
      return c.json({ message: "Unauthorized" }, 401);
    }

    let userId: string;
    try{
      const payload = await verify(token, process.env.JWT_ACCESS_SECRET!, "HS256");

      if (payload.type !== "access" || typeof payload.sub !== "string") {
        return c.json({ message: "Invalid token" }, 401);
      }

      userId = payload.sub;
    }catch{
      return c.json({ message: "Invalid or expired token" }, 401);
    }

    const [existingUser] = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!existingUser) {
      return c.json({ message: "Unauthorized" }, 401);
    }

    const { name } = c.req.valid("json");

    if (typeof name === "string") {
      const nextName = name.trim();
      if (nextName.length >= 3) {
        const [updatedUser] = await db
          .update(users)
          .set({
            name: nextName,
            updatedAt: Date.now(),
          })
          .where(eq(users.id, userId))
          .returning();

        return c.json(updatedUser);
      }else{
        return c.json({ message: "The name is too short" }, 401);
      }
    }

    return c.json(existingUser);
  });
