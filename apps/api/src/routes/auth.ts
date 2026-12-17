import { Hono } from "hono"
import { googleAuth } from "@hono/oauth-providers/google";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { sign, verify } from "hono/jwt";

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
    const googleUser = c.get("user-google");

    if (!googleUser?.id) {
      return c.redirect(`${process.env.FRONTEND_URL!}/?error=oauth_failed`);
    }

    console.log(googleUser)

    const userId = googleUser.id;

    const now = Math.floor(Date.now() / 1000);

    const refreshToken = await sign(
      { sub: userId, type: "refresh", exp: now + 60 * 60 * 24 * 14 },
      process.env.JWT_REFRESH_SECRET!
    );

    setCookie(c, "refresh_token", refreshToken, {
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

    try{
      const payload = await verify(refreshToken, process.env.JWT_REFRESH_SECRET!, "HS256");
      if(payload.type !== "refresh" || typeof payload.sub !== "string"){
        return c.json({ message: "Invalid token" }, 401);
      }

      const now = Math.floor(Date.now() / 1000);
      const accessToken = await sign(
        { sub: payload.sub, type: "access", exp: now + 60 * 15 },
        process.env.JWT_ACCESS_SECRET!
      );

      return c.json({ accessToken });
    }catch{
      return c.json({ message: "Unauthorized" }, 401);
    }
  })
  .post("/logout", (c) => {
    deleteCookie(c, "refresh_token", {
      httpOnly: true,
      secure: true,
      sameSite: "None",
      path: "/auth",
    });
    return c.json({ ok: true });
  });