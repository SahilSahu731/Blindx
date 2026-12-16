import crypto from "node:crypto";

const secret = () => {
  if (!process.env.SESSION_SECRET) throw new Error("SESSION_SECRET is required");
  return process.env.SESSION_SECRET;
};

export const randomToken = (bytes = 32) => crypto.randomBytes(bytes).toString("base64url");
export const hashToken = (value) => crypto.createHmac("sha256", secret()).update(String(value)).digest("hex");
export const hashIp = (value = "unknown") => hashToken(`ip:${value}`);
export const safeEqual = (left, right) => {
  const a = Buffer.from(String(left)); const b = Buffer.from(String(right));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};
export const requestIp = (req) => req.ip || req.socket?.remoteAddress || "unknown";
