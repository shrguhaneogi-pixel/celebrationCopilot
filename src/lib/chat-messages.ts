import { MockChatMessage } from '@/lib/mock-data';

/** Chat errors used to be persisted with a leading warning glyph instead of a flag. */
const LEGACY_ERROR_PREFIX = /^\u26A0\uFE0F?\s*/;

export function normalizeChatMessage(message: MockChatMessage): MockChatMessage {
  if (!LEGACY_ERROR_PREFIX.test(message.text)) return message;
  return { ...message, text: message.text.replace(LEGACY_ERROR_PREFIX, ''), isError: true };
}
