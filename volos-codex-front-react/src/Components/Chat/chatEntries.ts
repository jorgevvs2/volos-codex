interface EntryMessage {
  id: string;
  sender: 'user' | 'bot';
}

export interface ChatEntry<T> {
  id: string;
  question?: T;
  answers: T[];
}

/** Pairs each question with the answers that follow it, so they can be laid out side by side. */
export const groupEntries = <T extends EntryMessage>(messages: T[]): ChatEntry<T>[] => {
  const entries: ChatEntry<T>[] = [];
  for (const message of messages) {
    if (message.sender === 'user') {
      entries.push({ id: message.id, question: message, answers: [] });
    } else if (entries.length > 0) {
      entries[entries.length - 1].answers.push(message);
    } else {
      entries.push({ id: message.id, answers: [message] });
    }
  }
  return entries;
};
