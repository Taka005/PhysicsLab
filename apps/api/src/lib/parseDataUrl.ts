export const parseDataUrl = (dataUrl: string)=>{
  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(dataUrl);
  if (!match) return null;

  const mime = match[1];
  if (mime != "image/png") return null;

  const buffer = Buffer.from(match[2], "base64");
  if (buffer.byteLength === 0 || buffer.byteLength > 3 * 1024 * 1024) return null;

  return { buffer };
}