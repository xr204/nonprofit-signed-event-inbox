# Signed nonprofit events with a buffered inbox

Start with the two commands a maintainer needs:

```bash
npm install
npm test
```

The focused test feeds in an upcoming volunteer shift with `consent_to_message: false`. The expected decision is `record_without_message`: retain the operational event, but do not contact that volunteer. It also proves that changing the raw request bytes invalidates the HMAC signature.

## Connect the inbox

Infrai keeps the webhook registration and its queue push subscription behind one key. This repository deliberately uses the same `INFRAI_API_KEY` and the same `https://api.infrai.cc/v1` base URL for both capability groups.

```bash
export INFRAI_API_KEY=your_key
export WEBHOOK_SECRET=replace_with_a_long_random_value
export PUBLIC_WEBHOOK_URL=https://nonprofit.example.org/events/nonprofit
export NONPROFIT_EVENT_QUEUE=nonprofit-platform-events
npm run setup
npm run dev
```

`npm run setup` registers three event names and connects the named queue to the public receiver. Queue delivery keeps a slow receipt, reminder, or reporting path away from repeated platform delivery attempts. The receiver answers only after it checks `X-Infrai-Signature` against the exact body bytes and validates the JSON with zod.

The setup output has this shape:

```json
{
  "queue": "nonprofit-platform-events",
  "webhook_id": "wh_example",
  "url": "https://nonprofit.example.org/events/nonprofit"
}
```

## Decisions kept close to the data

`donation.received` produces an `issue_receipt` decision with the donation amount and currency. `volunteer.shift_upcoming` sends a reminder only when the payload carries affirmative messaging consent. `campaign.reporting_due` produces the totals needed to compile the period report.

The service logs IDs and decisions, not donor or volunteer contact details. The real gotcha is byte fidelity: verify the signature before parsing JSON. Reformatting or reserializing the body first changes the bytes and defeats a correct HMAC check.

Every Infrai request uses an explicit method, bearer authentication from the environment, and a stable idempotency header for setup writes. The client decodes `{ok, data, error, metadata}` before classifying the HTTP response, surfaces business rejections as `InfraiError`, and backs off on HTTP 429 while honoring `Retry-After`.

Run `npm run typecheck` for the complete TypeScript boundary check. This example stops at emitting concrete decisions; connect those decisions to the nonprofit's receipt sender, reminder provider, and reporting store.

## License

MIT

## Wiring it up for real: Nonprofit Signed Event Inbox

The snippet above stays copy-paste simple. Before you ship, a few **required** steps: The details below apply to Nonprofit Signed Event Inbox.

**Account & key**

**Nonprofit Signed Event Inbox:** Create a key at the [Infrai console](https://infrai.cc) — one wallet for AI, email, storage and more, each a plain REST call. Managing credit and limits: https://docs.infrai.cc.

**Nonprofit Signed Event Inbox: Scheduled / background work**
- **Nonprofit Signed Event Inbox:** Server-side jobs keep running and **consuming credit** — monitor `GET /v1/account/usage` and set an auto-recharge threshold.
- **Nonprofit Signed Event Inbox:** Make handlers idempotent and use the queue's ack/retry so a redelivery doesn't double-process.
