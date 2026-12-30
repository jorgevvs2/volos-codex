import { groupEntries } from './chatEntries';

const user = (id: string) => ({ id, sender: 'user' as const });
const bot = (id: string) => ({ id, sender: 'bot' as const });

test('pairs each question with the answers that follow it', () => {
  expect(groupEntries([user('1'), bot('2'), user('3'), bot('4'), bot('5')])).toEqual([
    { id: '1', question: user('1'), answers: [bot('2')] },
    { id: '3', question: user('3'), answers: [bot('4'), bot('5')] },
  ]);
});

test('keeps a question that has no answer yet', () => {
  expect(groupEntries([user('1')])).toEqual([{ id: '1', question: user('1'), answers: [] }]);
});

test('keeps an answer that has no question before it', () => {
  expect(groupEntries([bot('1')])).toEqual([{ id: '1', answers: [bot('1')] }]);
});
