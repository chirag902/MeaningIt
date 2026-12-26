import { expect, it, vi } from 'vitest';

const create = vi.fn<(o: { messages: { content: string }[] }) => Promise<unknown>>();
vi.mock('@/lib/groq-chat', async (load) => ({ ...(await load<object>()), createChatCompletion: create }));
const { composeMessage, readBack, summarizeDocument } = await import('@/ai/flows/assist');
const reply = (content: object, finish = 'stop') =>
  create.mockResolvedValueOnce({ choices: [{ message: { content: JSON.stringify(content) }, finish_reason: finish }] });

it('reads a message back without seeing the intent', async () => {
  reply({ message: 'May I take leave tomorrow?', caution: '' });
  await composeMessage('kal chhutti chahiye', 'boss', 'English');
  reply({ readback: 'क्या मैं कल छुट्टी ले सकता हूँ?' });
  await readBack('May I take leave tomorrow?', 'Hindi');
  expect(JSON.stringify(create.mock.calls.at(-1)![0].messages)).not.toContain('chhutti');
});

it('rejects a cut-off summary instead of showing part of it', async () => {
  reply({ about: 'x' }, 'length');
  await expect(summarizeDocument('some long document text', 'English')).rejects.toThrow('too much detail');
});
