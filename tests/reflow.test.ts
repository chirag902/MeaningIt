import { expect, it } from 'vitest';
import { reflow } from '@/lib/reflow';

it('joins wrapped prose but keeps lists, short lines and paragraphs', () => {
  const long = 'विक्रम ने उसकी बात को मज़ाक समझा। घर आकर जैसे ही रात के';
  expect(reflow(`${long}\nबारह बजे`)).toBe(`${long} बारह बजे`);
  expect(reflow('Tea 20\nCoffee 40')).toBe('Tea 20\nCoffee 40');
  expect(reflow(`${long}\n\nNext`)).toBe(`${long}\n\nNext`);
  expect(reflow(`${long}\n- item`)).toBe(`${long}\n- item`);
});
