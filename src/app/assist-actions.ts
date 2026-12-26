'use server';

import { headers } from 'next/headers';
import { z } from 'zod';

import { composeMessage, MAX_DOC_CHARS, MAX_DOC_WORDS, readBack, summarizeDocument } from '@/ai/flows/assist';
import { toFlowError, type GroqFlowError } from '@/lib/groq-chat';
import { logger } from '@/lib/logger';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

const myLanguage = z.enum(['Hinglish', 'Hindi', 'English']);

function reason({ status, providerCode, message }: GroqFlowError): string {
  if (status === 422) return message;
  if (status === 429) return 'The AI service has reached its free-plan limit. Wait a minute, then try again.';
  if (status === 413) return 'This document is too large for the AI plan. Try a shorter one.';
  if (status === 504) return 'The AI service took too long to answer. Please try again.';
  if (status === 401 || status === 403 || status === 404) return 'The AI service is not set up correctly (key or model). This is our fault, not your file.';
  if (providerCode === 'json_validate_failed') return 'The AI could not format its answer. Please try again, or use a shorter document.';
  if (status && status >= 500) return 'The AI service is unavailable right now. Try again in a few minutes.';
  return message;
}

type Result<T> = { success: true; data: T } | { success: false; error: string };

/** Every call gets one id: logged here, and shown to the person if it fails. */
async function run<T>(action: string, work: () => Promise<T>): Promise<Result<T>> {
  const requestId = crypto.randomUUID();
  const started = Date.now();
  const fail = (error: string, status?: number, code?: string): Result<T> => {
    // Never the person's text: only what is needed to trace the failure.
    logger.warn('assist.failed', { requestId, action, ms: Date.now() - started, status, code });
    return { success: false, error: `${error} (ref ${requestId.slice(0, 8)})` };
  };

  try {
    const limit = await checkRateLimit('translation', getClientIp(await headers()));
    if (!limit.ok) return fail('Too many requests. Wait a minute and try again.', 429);
    const data = await work();
    logger.info('assist.ok', { requestId, action, ms: Date.now() - started });
    return { success: true, data };
  } catch (error) {
    if (error instanceof z.ZodError) return fail('That input is empty or too long.', 400);
    const flow = toFlowError(error);
    return fail(reason(flow), flow.status, flow.providerCode);
  }
}

export async function composeAction(input: unknown) {
  return run('compose', async () => {
    const v = z
      .object({
        need: z.string().trim().min(3).max(1000),
        recipient: z.enum(['boss', 'elder', 'client', 'friend']),
        theirLanguage: z.string().min(2).max(50),
        myLanguage,
      })
      .parse(input);
    const draft = await composeMessage(v.need, v.recipient, v.theirLanguage);
    return { ...draft, readback: await readBack(draft.message, v.myLanguage) };
  });
}

export async function readBackAction(input: unknown) {
  return run('readBack', async () => {
    const v = z.object({ message: z.string().trim().min(1).max(3000), myLanguage }).parse(input);
    return readBack(v.message, v.myLanguage);
  });
}

export async function summarizeAction(input: unknown) {
  return run('summarize', async () => {
    const v = z
      .object({
        text: z
          .string()
          .trim()
          .min(20)
          .max(MAX_DOC_CHARS)
          .refine((t) => t.split(/\s+/).length <= MAX_DOC_WORDS),
        myLanguage,
      })
      .parse(input);
    return summarizeDocument(v.text, v.myLanguage);
  });
}