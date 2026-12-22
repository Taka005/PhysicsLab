import { Hono } from "hono"
import { db } from "../../db";
import { users, worlds } from "../../db/schema";
import { verify } from "hono/jwt";
import { and, eq, isNull, lte, or } from "drizzle-orm";
import z from "zod";
import { zValidator } from "@hono/zod-validator";
import { parseDataUrl } from "../lib/parseDataUrl";
import path from "path";
import { mkdir, readFile, unlink, writeFile } from "fs/promises";
import { createHash } from "node:crypto";

export const uploadWorldSchema = z.object({
  title: z.string().trim().min(3).max(100),
  data: z.string().trim().max(10000),
  thumbnail: z.string().regex(/^data:image\/(png);base64,[A-Za-z0-9+/=]+$/)
});

const uploadDirectory = path.resolve(process.cwd(), "data", "uploads");
const uploadCooldownMs = 60 * 1000;

class DuplicateWorldDataError extends Error {}

export default new Hono()
  .get("/",async (c) => {
    const userId = c.req.query("userId");

    if(userId){
      const stored = await db
        .select()
        .from(worlds)
        .leftJoin(users, eq(worlds.authorId, users.id))
        .where(eq(worlds.authorId, userId));

      return c.json(stored);
    }else{
      const stored = await db
        .select()
        .from(worlds)
        .leftJoin(users, eq(worlds.authorId, users.id));

      return c.json(stored);
    }
  })
  .get("/:id/thumbnail",async (c) => {
    const id = c.req.param("id");

    const [stored] = await db
      .select()
      .from(worlds)
      .where(eq(worlds.id, id))
      .limit(1);

    if(!stored) return c.json({ message: "World not found" }, 404);

    const safeName = path.basename(stored.thumbnail);
    const fullPath = path.join(uploadDirectory, safeName);

    try {
      const buffer = await readFile(fullPath);
      return new Response(buffer, {
        status: 200,
        headers: {
          "Content-Type": "image/png",
          "Cache-Control": "public, max-age=3600",
        },
      });
    } catch {
      return c.json({ message: "Thumbnail not found" }, 404);
    }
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

    const now = Date.now();
    const cooldownRemainingMs = (user.lastUploadAt ?? 0) + uploadCooldownMs - now;
    if (cooldownRemainingMs > 0) {
      const retryAfterSeconds = Math.ceil(cooldownRemainingMs / 1000);
      return c.json(
        { message: "作品の投稿は1分に1回までです" },
        429,
        { "Retry-After": String(retryAfterSeconds) }
      );
    }

    const stored = await db
      .select()
      .from(worlds)
      .where(eq(worlds.authorId, userId));

    if(stored.length >= 12) return c.json({ message: "12個までしか投稿できません" }, 400);

    const { title, thumbnail, data } = c.req.valid("json");

    const parsed = parseDataUrl(thumbnail);
    if (!parsed) return c.json({ message: "Invalid or oversized image" }, 400);

    const worldId = createHash("sha256").update(data).digest("hex");
    const [existingWorld] = await db
      .select({ id: worlds.id })
      .from(worlds)
      .where(eq(worlds.id, worldId))
      .limit(1);

    if (existingWorld) return c.json({ message: "同じワールドデータは既に投稿されています" }, 409);

    const fileName = `${crypto.randomUUID()}.png`;
    const fullPath = path.join(uploadDirectory, fileName);
    await mkdir(uploadDirectory, { recursive: true });
    await writeFile(fullPath, parsed.buffer);

    let created: typeof worlds.$inferSelect | null;
    try {
      created = db.transaction((tx) => {
        const uploadedAt = Date.now();
        const updatedUser = tx
          .update(users)
          .set({ lastUploadAt: uploadedAt })
          .where(
            and(
              eq(users.id, userId),
              or(
                isNull(users.lastUploadAt),
                lte(users.lastUploadAt, uploadedAt - uploadCooldownMs)
              )
            )
          )
          .returning({ id: users.id })
          .get();

        if (!updatedUser) return null;

        const world = tx
          .insert(worlds)
          .values({
            id: worldId,
            title,
            data,
            authorId: userId,
            thumbnail: fileName,
            createdAt: uploadedAt
          })
          .onConflictDoNothing()
          .returning()
          .get();

        if (!world) throw new DuplicateWorldDataError();

        return world;
      });
    } catch (error) {
      try {
        await unlink(fullPath);
      } catch (cleanupError) {
        console.error("Failed to remove thumbnail after upload failure", cleanupError);
      }

      if (error instanceof DuplicateWorldDataError) {
        return c.json({ message: "同じワールドデータは既に投稿されています" }, 409);
      }

      throw error;
    }

    if (!created) {
      await unlink(fullPath);

      const [currentUser] = await db
        .select({ lastWorldUploadAt: users.lastUploadAt })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);

      const retryAfterSeconds = Math.max(
        1,
        Math.ceil(
          ((currentUser?.lastWorldUploadAt ?? now) + uploadCooldownMs - Date.now()) / 1000
        )
      );

      return c.json(
        { message: "作品の投稿は1分に1回までです" },
        429,
        { "Retry-After": String(retryAfterSeconds) }
      );
    }

    return c.json(created, 201);
  })
  .delete("/:id",async (c) => {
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

    const id = c.req.param("id");

    const [deleted] = await db
      .delete(worlds)
      .where(and(eq(worlds.id, id), eq(worlds.authorId, userId)))
      .returning();

    if (!deleted) return c.json({ message: "World Not found" }, 404);

    const safeName = path.basename(deleted.thumbnail);
    const fullPath = path.join(uploadDirectory, safeName);

    try {
      await unlink(fullPath);
    } catch (err: unknown) {
      if ((err as NodeJS.ErrnoException)?.code !== "ENOENT") {
        return c.json({ message: "Thumbnail do not deleted" }, 500);
      }
    }

    return c.body(null, 204);
  });