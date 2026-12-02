import assert from "node:assert/strict";
import test from "node:test";
import { hasScheduledFlights, parseOfferInput } from "../src/lib/offers.ts";

const flight = {
  flightId: "418", flightNumber: "XH704", departureDate: "2026-12-14",
  origin: "DAM", destination: "DXB",
};
const payload = {
  code: "DXB-QA",
  title: { en: "Dubai test", ar: "\u0639\u0631\u0636 \u062f\u0628\u064a" },
  type: "destination",
  status: "draft",
  details: { destination: "DXB", cabinClass: "any" },
  discount: { type: "percentage", value: 10 },
  expiry: { type: "time", startsAt: "2026-12-02T00:00:00Z", endsAt: "2026-12-30T23:00:00Z" },
};

function parseFlights(scheduledFlights, status = "draft") {
  return parseOfferInput({ ...payload, status, details: { ...payload.details, scheduledFlights } });
}

test("legacy offers still validate and explicit empty selections can be removed", () => {
  const legacy = parseOfferInput(payload);
  assert.equal(legacy.ok, true);
  assert.equal("scheduledFlights" in legacy.offer.details, false);
  const clear = parseFlights([]);
  assert.equal(clear.ok, true);
  assert.deepEqual(clear.offer.details.scheduledFlights, []);
  assert.equal(hasScheduledFlights(clear.offer.details), false);
});

test("stores exactly the chosen flight identity and distinguishes later departures", () => {
  const second = { ...flight, departureDate: "2026-12-15" };
  const parsed = parseFlights([{ ...flight, unknown: "discarded" }, second]);
  assert.equal(parsed.ok, true);
  assert.deepEqual(parsed.offer.details.scheduledFlights, [flight, second]);
  assert.equal(hasScheduledFlights(parsed.offer.details), true);
});

test("rejects duplicated, malformed and contradictory departures", () => {
  for (const badFlights of [
    [flight, flight],
    [{ ...flight, departureDate: "2026-02-31" }],
    [{ ...flight, destination: "AUH" }],
    [{ ...flight, flightId: "" }],
  ]) {
    const parsed = parseFlights(badFlights);
    assert.equal(parsed.ok, false);
    assert.ok(parsed.issues.some((entry) => entry.path === "details.scheduledFlights"));
  }
});

test("declines activation until a booking flow enforces the selected departure", () => {
  assert.equal(parseFlights([flight], "active").ok, false);
  assert.equal(parseFlights([], "active").ok, true);
});
