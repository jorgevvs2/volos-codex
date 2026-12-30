const GUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Conversations kept only in the browser have a numeric ID, which the API rejects: it expects a GUID. */
export const serverSessionId = (sessionId: string | null): string | null =>
  sessionId && GUID.test(sessionId) ? sessionId : null;
