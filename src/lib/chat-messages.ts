import { z } from 'zod';
import { EventPlanSchema } from '@/domain/event-plan.schema';
import { MockChatMessage } from '@/lib/mock-data';

/** Chat errors used to be persisted with a leading warning glyph instead of a flag. */
const LEGACY_ERROR_PREFIX = /^\u26A0\uFE0F?\s*/;

export function normalizeChatMessage(message: MockChatMessage): MockChatMessage {
  // Only assistant messages without a proposal were ever written with the prefix.
  const isLegacyError =
    message.sender === 'assistant' && !message.proposalDiff && LEGACY_ERROR_PREFIX.test(message.text);
  if (!isLegacyError) return message;
  return { ...message, text: message.text.replace(LEGACY_ERROR_PREFIX, ''), isError: true };
}

const StagedProposalSchema = z.object({
  messageId: z.string().min(1),
  eventId: z.string().nullable(),
  plan: EventPlanSchema,
  baseVersion: z.number().int(),
  revision: z.number().nullable(),
});

/** A validated server proposal waiting for the user, tied to the chat message that shows it. */
export type StagedProposal = z.infer<typeof StagedProposalSchema>;

export function parseStagedProposal(raw: string | null): StagedProposal | null {
  if (!raw) return null;
  try {
    const result = StagedProposalSchema.safeParse(JSON.parse(raw));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}
