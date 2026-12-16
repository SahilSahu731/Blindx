import assert from "node:assert/strict";
import test from "node:test";
import PsstReport from "../psst/report.model.js";
import { enforceProductionFreeze } from "../middlewares/productionFreeze.middleware.js";

const invoke = ({ method, path, allowWrites = false }) => {
  const previous = { nodeEnv: process.env.NODE_ENV, allow: process.env.ALLOW_PRODUCTION_WRITES };
  process.env.NODE_ENV = "production";
  process.env.ALLOW_PRODUCTION_WRITES = allowWrites ? "true" : "false";
  let nextCalled = false;
  const response = {
    statusCode: 200,
    headers: {},
    set(name, value) { this.headers[name] = value; return this; },
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
  enforceProductionFreeze({ method, baseUrl: "/api", path }, response, () => { nextCalled = true; });
  process.env.NODE_ENV = previous.nodeEnv;
  if (previous.allow === undefined) delete process.env.ALLOW_PRODUCTION_WRITES;
  else process.env.ALLOW_PRODUCTION_WRITES = previous.allow;
  return { response, nextCalled };
};

test("production freeze blocks health-data writes", () => {
  const { response, nextCalled } = invoke({ method: "POST", path: "/appointments" });
  assert.equal(nextCalled, false);
  assert.equal(response.statusCode, 503);
  assert.equal(response.body.code, "PRODUCTION_REVIEW_ONLY");
});

test("production freeze permits reads and existing-account sign-in", () => {
  assert.equal(invoke({ method: "GET", path: "/appointments" }).nextCalled, true);
  assert.equal(invoke({ method: "POST", path: "/auth/login" }).nextCalled, true);
  assert.equal(invoke({ method: "POST", path: "/auth/mfa/verify" }).nextCalled, true);
  assert.equal(invoke({ method: "GET", path: "/auth/logout" }).nextCalled, true);
});

test("explicit approval flag enables writes", () => {
  assert.equal(invoke({ method: "POST", path: "/appointments", allowWrites: true }).nextCalled, true);
});

test("production freeze lets the Psst admin page sign in and handle one report, and nothing more", () => {
  assert.equal(invoke({ method: "POST", path: "/psst/door" }).nextCalled, true);
  assert.equal(invoke({ method: "POST", path: "/psst/door/close" }).nextCalled, true);
  const report = `/psst/review/${new PsstReport({}).id}`; // the kind of id a real report has
  assert.equal(invoke({ method: "POST", path: report }).nextCalled, true);
  assert.equal(invoke({ method: "DELETE", path: report }).nextCalled, false);
  for (const path of ["/psst/review", "/psst/review/1", "/psst/review/65f0c0ffee65f0c0ffee65f0", "/psst/contact", `${report}/more`, `/pile/review/0f8fad5b-d9cb-469f-a165-70867728950e`, `/appointments${report}`]) {
    assert.equal(invoke({ method: "POST", path }).nextCalled, false, path);
  }
});
