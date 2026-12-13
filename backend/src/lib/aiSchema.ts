import { z } from 'zod';
export const MAX_MESSAGE_CHARS = 1000;
export const MAX_MESSAGES_PER_DAY = 100;
export const HISTORY_WINDOW = 10;
export const chatInputSchema = z.object({
  conversationId: z.string().trim().max(40).optional().transform((v) => (v ? v : undefined)),
  message: z.string().trim().min(1, 'Type a question first.').max(MAX_MESSAGE_CHARS, `Keep your question under ${MAX_MESSAGE_CHARS} characters.`),
});
export const recommendationQuerySchema = z.object({ role: z.string().trim().max(40).optional().transform((v) => (v ? v : undefined)) });
