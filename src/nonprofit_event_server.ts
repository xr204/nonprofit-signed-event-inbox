import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { ZodError } from "zod";
import { decideEvent, nonprofitEventSchema } from "./nonprofit_event_policy.js";
import { verifySignature } from "./signature_verifier.js";

async function rawBody(request: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks);
}

function reply(response: ServerResponse, status: number, value: unknown): void {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(value));
}

const server = createServer(async (request, response) => {
  if (request.method !== "POST" || request.url !== "/events/nonprofit") {
    reply(response, 404, { error: "route_not_found" });
    return;
  }

  const secret = process.env.WEBHOOK_SECRET;
  if (!secret) {
    reply(response, 503, { error: "receiver_not_configured" });
    return;
  }

  try {
    const body = await rawBody(request);
    const signature = request.headers["x-infrai-signature"];
    const header = Array.isArray(signature) ? signature[0] : signature;
    if (!verifySignature(body, header, secret)) {
      reply(response, 401, { error: "invalid_signature" });
      return;
    }
    const event = nonprofitEventSchema.parse(JSON.parse(body.toString("utf8")));
    const decision = decideEvent(event);
    console.log(JSON.stringify({ event_id: event.event_id, decision }));
    reply(response, 202, { event_id: event.event_id, decision });
  } catch (error) {
    if (error instanceof ZodError || error instanceof SyntaxError) {
      reply(response, 400, { error: "invalid_event" });
      return;
    }
    reply(response, 500, { error: "event_processing_failed" });
  }
});

server.listen(Number(process.env.PORT ?? 3000), () => {
  console.log("Nonprofit event receiver listening on http://localhost:3000");
});
