const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

const REVIEW_ONLY_AUTH_PATHS = new Set([
  "/auth/login",
  "/auth/logout",
  "/auth/mfa/verify",
  "/psst/door", // signing in and out of Psst's admin page
  "/psst/door/close",
]);

// Block, keep or delete one Psst report. The report ids are UUIDs, and the key
// still guards the route. Psst holds no patient data, and bad reports can't wait for approval.
const PSST_REPORT = /^\/psst\/review\/[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;

export const enforceProductionFreeze = (req, res, next) => {
  const frozen = process.env.NODE_ENV === "production" && process.env.ALLOW_PRODUCTION_WRITES !== "true";
  const isReadOnlyAuthAction = req.baseUrl === "/api" && REVIEW_ONLY_AUTH_PATHS.has(req.path);

  const isPsstReport = req.baseUrl === "/api" && req.method === "POST" && PSST_REPORT.test(req.path);

  if (frozen && MUTATING_METHODS.has(req.method) && !isReadOnlyAuthAction && !isPsstReport) {
    res.set("Retry-After", "86400");
    return res.status(503).json({
      success: false,
      code: "PRODUCTION_REVIEW_ONLY",
      error: "This deployment is review-only while privacy and clinical-safety approval is pending.",
    });
  }

  next();
};
