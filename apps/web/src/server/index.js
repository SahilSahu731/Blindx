import compression from "compression";
import cookieParser from "cookie-parser";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import morgan from "morgan";

import { validateProductionEnvironment } from "./config/env.js";
import { issueCsrfToken, validateCsrf } from "./middlewares/csrf.middleware.js";
import { correlationId, noStore, rejectOperatorInjection } from "./middlewares/requestSecurity.middleware.js";
import { makeContact, notes } from "./psst/contact.routes.js";
import { store } from "./psst/door.model.js";
import { makeDoor } from "./psst/door.routes.js";
import reviewRoutes from "./psst/review.routes.js";
import { proxyHops } from "./utils/clientAddress.js";

export function createApplication({ nextHandler, smallFiles } = {}) {
  validateProductionEnvironment();

  const app = express();
  app.set("trust proxy", proxyHops());
  app.set("query parser", "simple");
  app.disable("x-powered-by");

  app.get("/_health", (req, res) => { res.json({ ok: true }); });

  // The pages get their own headers in next.config.ts. These are for the API.
  const api = express.Router();
  api.use(helmet());
  api.use(correlationId);
  // Only the path and how long it took. Never what was sent.
  api.use(morgan((tokens, req, res) => `${tokens.method(req, res)} ${req.path} ${tokens.status(req, res)} ${tokens["response-time"](req, res)} ms`));
  api.use(compression());
  api.use(noStore);
  api.use(rateLimit({
    windowMs: 15 * 60 * 1000, limit: Number(process.env.RATE_LIMIT_MAX || 300), standardHeaders: "draft-8", legacyHeaders: false,
    message: { success: false, error: "Too many requests, please try again later." },
  }));
  api.use(express.json({ limit: "32kb", strict: true }));
  api.use(cookieParser());
  api.use(rejectOperatorInjection);
  api.use(validateCsrf);

  api.get("/csrf", issueCsrfToken);
  const door = makeDoor(store);
  api.use("/psst/door", door.routes);
  api.use("/psst/review", door.guard, reviewRoutes);
  api.use("/psst/notes", door.guard, notes);
  api.use("/psst/contact", makeContact());
  api.use((req, res) => { res.status(404).json({ success: false, error: "Route not found", requestId: req.id }); });
  api.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    console.error("API error:", error?.name || "Error");
    const status = error.status >= 400 && error.status < 500 ? error.status : 500;
    return res.status(status).json({ success: false, error: status < 500 ? "That request didn't look right." : "Something broke on our side. Try again.", requestId: req.id });
  });
  app.use("/api", api);

  if (smallFiles) app.use(smallFiles);
  if (nextHandler) app.use((req, res, next) => { Promise.resolve(nextHandler(req, res)).catch(next); });
  else app.use((req, res) => { res.status(404).json({ success: false, error: "Route not found" }); });

  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    console.error("Page error:", error?.name || "Error");
    return res.status(500).type("text/plain").send("Something broke on our side. Please try again.");
  });
  return app;
}
