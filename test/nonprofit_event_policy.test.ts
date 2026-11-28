import assert from "node:assert/strict";
import test from "node:test";
import { decideEvent, nonprofitEventSchema } from "../src/nonprofit_event_policy.js";
import { signBody, verifySignature } from "../src/signature_verifier.js";

test("a volunteer without messaging consent is recorded but not contacted", () => {
  const event = nonprofitEventSchema.parse({
    type: "volunteer.shift_upcoming",
    event_id: "evt-42",
    volunteer_id: "volunteer-private",
    shift_id: "shift-7",
    starts_at: "2026-10-03T09:00:00.000Z",
    consent_to_message: false
  });

  assert.deepEqual(decideEvent(event), {
    action: "record_without_message",
    reference_id: "shift-7",
    starts_at: "2026-10-03T09:00:00.000Z"
  });
});

test("signature verification covers the exact request bytes", () => {
  const body = Buffer.from('{"event_id":"evt-42"}');
  const signature = `sha256=${signBody(body, "test-secret")}`;
  assert.equal(verifySignature(body, signature, "test-secret"), true);
  assert.equal(verifySignature(Buffer.from("{}"), signature, "test-secret"), false);
});
