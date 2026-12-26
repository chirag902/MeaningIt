const LIST_ITEM = /^\s*([-•*]|\d+[.)])\s/;

/**
 * Text read from a photo keeps the photo's line wraps. Join wrapped prose lines,
 * but keep paragraphs, lists and short lines (menus, signs, addresses).
 */
export function reflow(text: string): string {
  const lines = text.split('\n');
  return lines.reduce((out, line, i) => {
    if (i === 0) return line;
    const previous = lines[i - 1]!.trim();
    const wrapped = previous.length >= 35 && line.trim() !== '' && !LIST_ITEM.test(line);
    return out + (wrapped ? ' ' + line.trim() : '\n' + line);
  }, '');
}
