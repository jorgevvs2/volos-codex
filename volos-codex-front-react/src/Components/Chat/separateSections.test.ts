import { separateSections } from './separateSections';

test('starts each section of an answer on its own', () => {
  const answer =
    '**Resumo:** Uma arma simples.\n**Dados:**\n- **Dano:** 1d4\n    - **Peso:** 0,5 kg\n**Como funciona:**\n- Leve\n**Fonte:** [dnd2024, p. 221]';

  expect(separateSections(answer)).toBe(
    '**Resumo:** Uma arma simples.\n\n### Dados\n\n- **Dano:** 1d4\n    - **Peso:** 0,5 kg\n\n### Como funciona\n\n- Leve\n\n**Fonte:** [dnd2024, p. 221]'
  );
});

test('does not turn a label into a title while its line is still arriving', () => {
  expect(separateSections('**Resumo:**')).toBe('**Resumo:**');
});

test('leaves bold text in the middle of a paragraph and code blocks alone', () => {
  const text = 'O alvo usa um\n**ataque desarmado** contra você.\n\n```\na\n**b:**\nc\n```';
  expect(separateSections(text)).toBe(text);
});
