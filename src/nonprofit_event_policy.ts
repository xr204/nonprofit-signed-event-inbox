import { z } from "zod";

const donorReceipt = z.object({
  type: z.literal("donation.received"),
  event_id: z.string().min(1),
  donor_id: z.string().min(1),
  donation_id: z.string().min(1),
  amount_cents: z.number().int().positive(),
  currency: z.string().length(3)
});

const volunteerReminder = z.object({
  type: z.literal("volunteer.shift_upcoming"),
  event_id: z.string().min(1),
  volunteer_id: z.string().min(1),
  shift_id: z.string().min(1),
  starts_at: z.string().datetime(),
  consent_to_message: z.boolean()
});

const campaignReport = z.object({
  type: z.literal("campaign.reporting_due"),
  event_id: z.string().min(1),
  campaign_id: z.string().min(1),
  period: z.string().min(1),
  donation_count: z.number().int().nonnegative(),
  total_cents: z.number().int().nonnegative()
});

export const nonprofitEventSchema = z.discriminatedUnion("type", [
  donorReceipt,
  volunteerReminder,
  campaignReport
]);

export type NonprofitEvent = z.infer<typeof nonprofitEventSchema>;

export type EventDecision =
  | { action: "issue_receipt"; reference_id: string; amount_cents: number; currency: string }
  | { action: "send_reminder" | "record_without_message"; reference_id: string; starts_at: string }
  | { action: "compile_campaign_report"; reference_id: string; period: string; donation_count: number; total_cents: number };

export function decideEvent(event: NonprofitEvent): EventDecision {
  if (event.type === "donation.received") {
    return {
      action: "issue_receipt",
      reference_id: event.donation_id,
      amount_cents: event.amount_cents,
      currency: event.currency
    };
  }
  if (event.type === "volunteer.shift_upcoming") {
    return {
      action: event.consent_to_message ? "send_reminder" : "record_without_message",
      reference_id: event.shift_id,
      starts_at: event.starts_at
    };
  }
  return {
    action: "compile_campaign_report",
    reference_id: event.campaign_id,
    period: event.period,
    donation_count: event.donation_count,
    total_cents: event.total_cents
  };
}
