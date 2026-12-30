import { serverSessionId } from './serverSessionId';

test('keeps the ID of a session saved on the server', () => {
  const id = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';
  expect(serverSessionId(id)).toBe(id);
});

test('drops the ID of a conversation that only exists in this browser', () => {
  expect(serverSessionId('1798652280335')).toBeNull();
  expect(serverSessionId(null)).toBeNull();
});
