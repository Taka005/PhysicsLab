export const getRefreshTokenId = (token: string): string | null =>{
  const [id, secret] = token.split(".");
  if (!id || !secret) return null;
  
  return id;
}