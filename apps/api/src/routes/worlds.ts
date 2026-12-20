import { Hono } from "hono"
import { db } from "../../db";
import { users, worlds } from "../../db/schema";
import { verify } from "hono/jwt";
import { eq } from "drizzle-orm";
import z from "zod";
import { zValidator } from "@hono/zod-validator";
import { parseDataUrl } from "../lib/parseDataUrl";
import path from "path";
import { writeFile } from "fs/promises";

export const uploadWorldSchema = z.object({
  title: z.string().trim().min(3).max(100),
  data: z.string().trim().max(10000),
  thumbnail: z.string().regex(/^data:image\/(png);base64,[A-Za-z0-9+/=]+$/)
});

export default new Hono()
  .get("/",async (c) => {

    const stored = await db
      .select()
      .from(worlds);

    return c.json(stored);
  })
  .post("/upload",zValidator("json", uploadWorldSchema),async (c) => {
    const authHeader = c.req.header("Authorization");
    if (!authHeader?.startsWith("Bearer ")) return c.json({ message: "Unauthorized" }, 401);

    const token = authHeader.slice("Bearer ".length).trim();
    if (!token) return c.json({ message: "Unauthorized" }, 401);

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

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user) return c.json({ message: "Unauthorized" }, 401);

    const { title, thumbnail, data } = c.req.valid("json");

    const parsed = parseDataUrl(thumbnail);
    if (!parsed) return c.json({ message: "Invalid or oversized image" }, 400);

    const uploadDir = path.resolve(process.cwd(), "uploads");

    const worldId = crypto.randomUUID();

    const fileName = `${worldId}.png`;
    const fullPath = path.join(uploadDir, fileName);
    await writeFile(fullPath, parsed.buffer);

    const [created] = await db
      .insert(worlds)
      .values({
        id: worldId,
        title: title,
        data: data,
        authorId: userId,
        thumbnail: fileName,
        createdAt: Date.now()
      })
      .returning();

    return c.json(created, 201);
  });