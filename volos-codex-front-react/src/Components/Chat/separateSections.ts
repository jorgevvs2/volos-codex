const TITLE = /^\*\*([^*]+?):?\*\*:?\s*$/; // a line that is only bold text: "**Dados:**"
const LABEL = /^\*\*[^*]+(:\*\*|\*\*:)/; // a line that starts with a label: "**Fonte:** ..."

/**
 * The model writes one section per line, but Markdown joins lines that have no blank line between them.
 * Adds the blank lines and turns the lines that are only a label into titles.
 */
export const separateSections = (text: string): string => {
  const lines = text.split('\n');
  const result: string[] = [];
  let inCode = false;

  lines.forEach((line, index) => {
    if (line.trimStart().startsWith('```')) inCode = !inCode;

    // The last line may still be arriving: "**Resumo:**" can be followed by more text.
    const title = !inCode && index < lines.length - 1 ? line.match(TITLE) : null;
    const startsSection = title || (!inCode && LABEL.test(line));

    if (startsSection && result.length > 0 && result[result.length - 1] !== '') result.push('');
    result.push(title ? `### ${title[1]}` : line);
    if (title && lines[index + 1] !== '') result.push('');
  });

  return result.join('\n');
};
