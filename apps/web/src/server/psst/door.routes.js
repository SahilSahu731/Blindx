import cookieParser from "cookie-parser";
import express from "express";
import { z } from "zod";

import { writeAuditEvent } from "../utils/audit.js";
import { requestIp } from "../utils/security.js";
import { cookieOptions } from "../utils/session.js";
import { close, DEVICE, isOpen, SESSION, tryKey } from "./door.js";

const SESSION_COOKIE = "psst_door";
const DEVICE_COOKIE = "psst_device";
// Only sent to the admin page's own requests, and never along from another site.
const cookie = (maxAge) => ({ ...cookieOptions(maxAge), sameSite: "strict", path: "/api/psst", domain: undefined });
const body = z.object({ key: z.string().regex(/^\d{6}$/) }).strict();
const SAID = {
  unset: [503, "No key has been set yet. Run npm run psst:key first."],
  wait: [429, "Too many wrong tries. Wait a while, then try again."],
  wrong: [401, "That key is wrong."],
};

/** The lock on the admin page: `routes` to sign in and out, `guard` for everything behind it. */
export const makeDoor = (store) => {
  const routes = express.Router();
  routes.use(cookieParser());
  const safely = (work) => async (req, res, next) => {
    try { await work(req, res, next); } catch (error) {
      console.error("Psst door failed:", error?.name || "Error");
      res.status(500).json({ success: false, error: "Something broke on our side. Try again.", requestId: req.id });
    }
  };
  routes.get("/", safely(async (req, res) => { res.json({ success: true, open: await isOpen(store, req.cookies[SESSION_COOKIE]) }); }));
  routes.post("/", safely(async (req, res) => {
    const asked = body.safeParse(req.body);
    if (!asked.success) { res.status(400).json({ success: false, error: "The key is 6 digits." }); return; }
    const result = await tryKey(store, { key: asked.data.key, address: requestIp(req), device: req.cookies[DEVICE_COOKIE] });
    await writeAuditEvent(req, "psst.door", result.state === "open" ? "success" : result.state === "wait" ? "blocked" : "failure");
    if (result.state !== "open") { const [status, error] = SAID[result.state]; res.status(status).json({ success: false, error }); return; }
    res.cookie(SESSION_COOKIE, result.session, cookie(SESSION));
    res.cookie(DEVICE_COOKIE, result.device, cookie(DEVICE));
    res.json({ success: true, open: true });
  }));
  routes.post("/close", safely(async (req, res) => {
    await close(store, req.cookies[SESSION_COOKIE]);
    res.clearCookie(SESSION_COOKIE, cookie());
    res.json({ success: true, open: false });
  }));
  const guard = [cookieParser(), safely(async (req, res, next) => {
    if (await isOpen(store, req.cookies[SESSION_COOKIE])) next();
    else res.status(401).json({ success: false, error: "Enter your key first." });
  })];
  return { routes, guard };
};
