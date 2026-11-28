import { infrai } from "./infrai_client.js";

async function main(): Promise<void> {
  const url = process.env.PUBLIC_WEBHOOK_URL;
  const secret = process.env.WEBHOOK_SECRET;
  const queue = process.env.NONPROFIT_EVENT_QUEUE ?? "nonprofit-platform-events";
  if (!url) throw new Error("PUBLIC_WEBHOOK_URL is required");
  if (!secret) throw new Error("WEBHOOK_SECRET is required");

  const subscription = await infrai.queue.push_subscribe(
    queue,
    { url },
    `nonprofit-queue-subscription:${queue}:${url}`
  );
  const webhook = await infrai.account.webhooks.register(
    {
      url,
      events: ["account.created", "account.updated", "account.deleted"],
      description: "Signed nonprofit operations events",
      secret
    },
    `nonprofit-webhook:${url}`
  );
  console.log(JSON.stringify({ queue: subscription.queue, webhook_id: webhook.id, url }, null, 2));
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
