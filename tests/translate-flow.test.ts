import { expect, it, vi } from 'vitest';

const create = vi.fn<(o: { messages: { content: string }[] }) => Promise<unknown>>(async () => ({
  choices: [{ message: { content: '{"translation":"नमस्ते"}' }, finish_reason: 'stop' }],
}));
vi.mock('@/lib/groq-chat', async (load) => ({ ...(await load<object>()), createChatCompletion: create }));

const { translateWithSlang } = await import('@/ai/flows/translate-with-slang');
const prompt = () => create.mock.calls.at(-1)![0].messages[0]!.content;
const base = { text: 'hi', sourceLanguage: 'English', targetLanguage: 'Hindi' };

it('asks for analysis only on demand and applies the tone', async () => {
  await translateWithSlang({ ...base, analyze: false, register: 'respectful' });
  expect(prompt()).not.toContain('toneAnalysis');
  expect(prompt()).toContain('respectful register');
  await translateWithSlang({ ...base, analyze: true });
  expect(prompt()).toContain('romanization');
});
