import { createHmac, timingSafeEqual } from "node:crypto";

export function signBody(body: Buffer, secret: string): string {
  return createHmac("sha256", secret).update(body).digest("hex");
}

export function verifySignature(body: Buffer, signature: string | undefined, secret: string): boolean {
  if (!signature) return false;
  const supplied = signature.startsWith("sha256=") ? signature.slice(7) : signature;
  const expected = signBody(body, secret);
  if (!/^[a-f0-9]{64}$/i.test(supplied)) return false;
  return timingSafeEqual(Buffer.from(supplied, "hex"), Buffer.from(expected, "hex"));
}
