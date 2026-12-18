import { createHash, randomBytes, randomUUID } from "node:crypto";

export const createRefreshToken = ()=>{
  const id = randomUUID();
  const secret = randomBytes(32).toString("base64url");
  
  const token = `${id}.${secret}`;
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const expiresAt = Date.now() + 1000 * 60 * 60 * 24 * 14;

  return { id, token, tokenHash, expiresAt };
}