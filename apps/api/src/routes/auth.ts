import { Hono } from "hono"
import { googleAuth } from "@hono/oauth-providers/google";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { sign, verify } from "hono/jwt";
import { db } from "../../db";
import { refreshTokens, users } from "../../db/schema";
import { generateName } from "../lib/generateName";
import { createRefreshToken } from "../lib/createRefreshToken";
import { and, eq, isNull } from "drizzle-orm";
import { getRefreshTokenId } from "../lib/getRefreshTokenId";
import { createHash } from "node:crypto";

export default new Hono()
  .use(
    "/login",
    googleAuth({
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      scope: ["openid", "profile"]
    })
  )
  .get("/login",async (c) => {
    const user = c.get("user-google");

    if (!user?.id) {
      return c.redirect(`${process.env.FRONTEND_URL!}/?error=oauth_failed`);
    }

    await db
      .insert(users)
      .values({
        id: user.id,
        name: generateName(user.id),
        avatarUrl: user.picture,
        createdAt: Date.now(),
        updatedAt: Date.now()
      })
      .onConflictDoUpdate({
        target: users.id,
        set:{
          avatarUrl: user.picture,
          updatedAt: Date.now()
        },
      });

    const nextToken = createRefreshToken();
    await db.insert(refreshTokens).values({
      id: nextToken.id,
      userId: user.id,
      tokenHash: nextToken.tokenHash,
      expiresAt: nextToken.expiresAt,
      revokedAt: null,
      createdAt: Date.now(),
    });

    setCookie(c, "refresh_token", nextToken.token, {
      httpOnly: true,
      secure: true,
      sameSite: "None",
      path: "/auth",
      maxAge: 60 * 60 * 24 * 14,
    });

    return c.redirect(`${process.env.FRONTEND_URL!}`);
  })
  .post("/refresh", async (c) => {
    const refreshToken = getCookie(c, "refresh_token");
    if (!refreshToken) {
      return c.json({ message: "Unauthorized" }, 401);
    }

    const tokenId = getRefreshTokenId(refreshToken);
    if (!tokenId) {
      return c.json({ message: "Invalid token" }, 401);
    }

    const tokenHash = createHash("sha256").update(refreshToken).digest("hex");
    const [stored] = await db
      .select()
      .from(refreshTokens)
      .where(eq(refreshTokens.id, tokenId))
      .limit(1);

    if (!stored || stored.tokenHash !== tokenHash) {
      return c.json({ message: "Unauthorized" }, 401);
    }

    if(stored.revokedAt !== null){
      await db
        .update(refreshTokens)
        .set({ revokedAt: Date.now() })
        .where(
          and(
            eq(refreshTokens.userId, stored.userId),
            isNull(refreshTokens.revokedAt)
          )
        );

      deleteCookie(c, "refresh_token", {
        httpOnly: true,
        secure: true,
        sameSite: "None",
        path: "/auth",
      });

      return c.json({ message: "Token reuse detected" }, 401);
    }
    
    if(stored.expiresAt <= Date.now()){
      await db
        .update(refreshTokens)
        .set({ revokedAt: Date.now() })
        .where(eq(refreshTokens.id, stored.id));

      deleteCookie(c, "refresh_token", {
        httpOnly: true,
        secure: true,
        sameSite: "None",
        path: "/auth",
      });

      return c.json({ message: "Token expired" }, 401);
    }

    const [user] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, stored.userId))
      .limit(1);

    if (!user){
      deleteCookie(c, "refresh_token", {
        httpOnly: true,
        secure: true,
        sameSite: "None",
        path: "/auth",
      });

      return c.json({ message: "Forbidden" }, 403);
    }

    const nextToken = createRefreshToken();

    await db.transaction(async (tx) => {
      await tx.insert(refreshTokens).values({
        id: nextToken.id,
        userId: user.id,
        tokenHash: nextToken.tokenHash,
        expiresAt: nextToken.expiresAt,
        revokedAt: null,
        createdAt: Date.now()
      });

      await tx
        .update(refreshTokens)
        .set({ revokedAt: Date.now() })
        .where(and(eq(refreshTokens.id, stored.id), isNull(refreshTokens.revokedAt)));
    });

    setCookie(c, "refresh_token", nextToken.token, {
      httpOnly: true,
      secure: true,
      sameSite: "None",
      path: "/auth",
      maxAge: 60 * 60 * 24 * 14,
    });

    const accessToken = await sign(
      { sub: user.id, type: "access", exp: Math.floor(Date.now() / 1000) + 60 * 15 },
      process.env.JWT_ACCESS_SECRET!
    );

    return c.json({ accessToken });
  })
  .post("/logout", async(c) => {
    const rawToken = getCookie(c, "refresh_token");
    if(rawToken){
      const tokenId = getRefreshTokenId(rawToken);
      if (tokenId){
        await db
          .update(refreshTokens)
          .set({ revokedAt: Date.now() })
          .where(and(eq(refreshTokens.id, tokenId), isNull(refreshTokens.revokedAt)));
      }
    }

    deleteCookie(c, "refresh_token", {
      httpOnly: true,
      secure: true,
      sameSite: "None",
      path: "/auth",
    });

    return c.json({ ok: true });
  });