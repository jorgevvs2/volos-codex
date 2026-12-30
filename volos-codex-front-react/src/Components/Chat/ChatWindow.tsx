import React, { useState, useRef, useEffect } from 'react';
import { Alert, Box, Button, IconButton, InputBase, Typography } from '@mui/material';
import SendIcon from '@mui/icons-material/Send';
import HistoryIcon from '@mui/icons-material/History';
import { useLocation, useNavigate } from 'react-router-dom';
import BotResponse from './BotResponse';
import { groupEntries } from './chatEntries';
import { serverSessionId } from './serverSessionId';
import { useAuth } from '../../Contexts/AuthContext';
import ChatHistorySidebar from './ChatHistorySidebar';
import { useI18n } from '../../i18n/LanguageContext';

interface Message {
  id: string;
  text: string;
  sender: 'user' | 'bot';
  timestamp: Date;
}

interface ChatSessionData {
  id: string;
  title: string;
  timestamp: Date;
}

const pageWidth = { width: '100%', maxWidth: 960, mx: 'auto', px: { xs: 2, sm: 4 } };

const ChatWindow: React.FC = () => {
  const { user, token } = useAuth();
  const { lang, t } = useI18n();
  const location = useLocation();
  const navigate = useNavigate();

  // Question typed on the home page: it opens a new conversation as soon as this page loads.
  const pendingQuestion = useRef<string | null>(location.state?.question ?? null);
  const startedFromHome = useRef(pendingQuestion.current !== null);
  
  // Sidebar State
  const [isSidebarOpen, setIsSidebarOpen] = useState(
    // On phones the history covers the page, so it starts closed.
    () => typeof window.matchMedia !== 'function' || window.matchMedia('(min-width: 900px)').matches
  );
  const [sessions, setSessions] = useState<ChatSessionData[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);

  // Current Chat State
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false); // blocks input until the whole answer is received
  const [showTyping, setShowTyping] = useState(false); // dots shown only until the first streamed token arrives
  const messagesContainerRef = useRef<HTMLDivElement>(null);

  // --- EFFECT: Load Sessions on Auth Change ---
  useEffect(() => {
    if (token) {
      console.log("Token present, fetching sessions from API...");
      fetchSessionsFromApi();
    } else {
      console.log("No token, loading local sessions.");
      loadSessionsFromLocalStorage();
    }
  }, [token]);

  useEffect(() => {
    const question = pendingQuestion.current;
    if (!question) return;
    pendingQuestion.current = null; // effects run twice in development
    navigate('/chat', { replace: true, state: null }); // reloading must not ask again
    sendQuestion(question, [], null).finally(() => {
      startedFromHome.current = false;
    });
  }, []);

  // --- API Functions ---
  const fetchSessionsFromApi = async () => {
    try {
      const response = await fetch('/api/Chat/sessions', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (response.ok) {
        const data = await response.json();
        console.log("Sessions loaded:", data);
        const apiSessions = data.map((s: any) => ({
          id: s.id,
          title: s.title,
          timestamp: new Date(s.updatedAt)
        }));
        setSessions(apiSessions);
      } else {
        console.error("Failed to fetch sessions:", response.status);
      }
    } catch (error) {
      console.error("Error fetching sessions", error);
    }
  };

  const fetchMessagesFromApi = async (sessionId: string) => {
    setIsLoading(true);
    try {
      const response = await fetch(`/api/Chat/sessions/${sessionId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setMessages(data.messages.map((m: any) => ({
          id: m.id,
          text: m.text,
          sender: m.sender,
          timestamp: new Date(m.timestamp)
        })));
      }
    } catch (error) {
      console.error("Failed to load session", error);
    } finally {
      setIsLoading(false);
    }
  };

  // --- LocalStorage Functions ---
  const loadSessionsFromLocalStorage = () => {
    const savedSessions = localStorage.getItem('chatSessions');
    if (savedSessions) {
      try {
        const parsed = JSON.parse(savedSessions);
        const loadedSessions = parsed.map((s: any) => ({
          id: s.id,
          title: s.title,
          timestamp: new Date(s.timestamp)
        }));
        setSessions(loadedSessions);
        
        if (startedFromHome.current) return; // keep the new conversation on screen

        if (loadedSessions.length > 0) {
          const session = parsed.find((s: any) => s.id === loadedSessions[0].id);
          if (session) {
             setCurrentSessionId(session.id);
             setMessages(session.messages.map((m: any) => ({ ...m, timestamp: new Date(m.timestamp) })));
          }
        } else {
          startNewChat();
        }
      } catch (e) { console.error(e); startNewChat(); }
    } else if (!startedFromHome.current) {
      startNewChat();
    }
  };

  const saveToLocalStorage = (sessionId: string, title: string, msgs: Message[]) => {
    const savedSessions = localStorage.getItem('chatSessions');
    let localSessions = savedSessions ? JSON.parse(savedSessions) : [];
    
    const existingIndex = localSessions.findIndex((s: any) => s.id === sessionId);
    
    const sessionData = {
      id: sessionId,
      title: title,
      messages: msgs,
      timestamp: new Date()
    };

    if (existingIndex >= 0) {
      localSessions[existingIndex] = sessionData;
    } else {
      localSessions.unshift(sessionData);
    }
    
    localStorage.setItem('chatSessions', JSON.stringify(localSessions));
    
    setSessions(localSessions.map((s: any) => ({
      id: s.id,
      title: s.title,
      timestamp: new Date(s.timestamp)
    })));
    setCurrentSessionId(sessionId);
  };

  // --- Actions ---

  const closeSidebarOnPhone = () => {
    if (window.matchMedia('(max-width: 899.95px)').matches) setIsSidebarOpen(false);
  };

  const handleNewChat = () => {
    closeSidebarOnPhone();
    startNewChat();
  };

  const startNewChat = () => {
    setCurrentSessionId(null);
    setMessages([]);
  };

  const handleSelectSession = (sessionId: string) => {
    closeSidebarOnPhone();
    setCurrentSessionId(sessionId);
    if (token) {
      fetchMessagesFromApi(sessionId);
    } else {
      const savedSessions = localStorage.getItem('chatSessions');
      if (savedSessions) {
        const parsed = JSON.parse(savedSessions);
        const session = parsed.find((s: any) => s.id === sessionId);
        if (session) {
          setMessages(session.messages.map((m: any) => ({ ...m, timestamp: new Date(m.timestamp) })));
        }
      }
    }
  };

  const scrollToBottom = () => {
    // Scroll only the message list: scrollIntoView would also scroll the clipped page containers.
    const container = messagesContainerRef.current;
    container?.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSendMessage = (e?: React.FormEvent) => {
    e?.preventDefault();

    if (!inputValue.trim() || isLoading) return;
    setInputValue('');
    sendQuestion(inputValue, messages, currentSessionId);
  };

  const sendQuestion = async (question: string, previousMessages: Message[], sessionId: string | null) => {
    const userMessage: Message = {
      id: Date.now().toString(),
      text: question,
      sender: 'user',
      timestamp: new Date(),
    };

    const updatedMessages = [...previousMessages, userMessage];
    setMessages(updatedMessages);
    setIsLoading(true);

    try {
      const payload = {
        prompt: userMessage.text,
        sistema: 0,
        language: lang,
        sessionId: serverSessionId(sessionId)
      };

      const headers: HeadersInit = {
        'Content-Type': 'application/json',
      };

      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      setShowTyping(true);

      // Answers are streamed (Server-Sent Events) so the text appears while the LLM is still generating.
      const response = await fetch('/api/Questions/stream', {
        method: 'POST',
        headers: headers,
        body: JSON.stringify(payload),
      });

      if (!response.ok || !response.body) {
        throw new Error(`Error: ${response.status}`);
      }

      const botId = (Date.now() + 1).toString();
      let botResponseText = '';
      const streamState: { sessionId: string | null } = { sessionId: null };
      let botMessageAdded = false;

      const handleEvent = (evt: { type: string; text?: string; sessionId?: string; message?: string }) => {
        if (evt.type === 'token' && evt.text) {
          botResponseText += evt.text;
          if (!botMessageAdded) {
            botMessageAdded = true;
            setShowTyping(false);
            setMessages(prev => [...prev, { id: botId, text: botResponseText, sender: 'bot', timestamp: new Date() }]);
          } else {
            setMessages(prev => prev.map(m => (m.id === botId ? { ...m, text: botResponseText } : m)));
          }
        } else if (evt.type === 'done') {
          streamState.sessionId = evt.sessionId ?? null;
        } else if (evt.type === 'error') {
          throw new Error(evt.message || 'Failed to generate the answer.');
        }
      };

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        // SSE events are separated by a blank line
        const events = buffer.split('\n\n');
        buffer = events.pop() ?? '';
        for (const rawEvent of events) {
          const dataLine = rawEvent.split('\n').find(l => l.startsWith('data: '));
          if (dataLine) handleEvent(JSON.parse(dataLine.slice(6)));
        }
      }

      // Update Session ID from response
      let activeSessionId = sessionId;
      if (streamState.sessionId) {
        activeSessionId = streamState.sessionId;
        setCurrentSessionId(streamState.sessionId);
      } else if (!activeSessionId) {
        activeSessionId = Date.now().toString();
        setCurrentSessionId(activeSessionId);
      }

      const botMessage: Message = {
        id: botId,
        text: botResponseText || t.chat.emptyAnswer,
        sender: 'bot',
        timestamp: new Date(),
      };

      const finalMessages = [...updatedMessages, botMessage];
      setMessages(finalMessages);

      // --- Persistence Logic ---
      if (token) {
        // Refresh sessions list to show new chat or updated timestamp
        // We call this AFTER setting messages to ensure UI is responsive
        fetchSessionsFromApi();
      } else {
        let title = t.chat.newChat;
        const existingSession = sessions.find(s => s.id === activeSessionId);
        if (existingSession) {
          title = existingSession.title;
        } else {
          title = userMessage.text.substring(0, 30) + (userMessage.text.length > 30 ? '...' : '');
        }
        saveToLocalStorage(activeSessionId!, title, finalMessages);
      }

    } catch (error) {
      console.error('Failed to send message:', error);
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        text: t.chat.sendError,
        sender: 'bot',
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setShowTyping(false);
      setIsLoading(false);
    }
  };

  const entries = groupEntries(messages);

  return (
    <Box sx={{ display: 'flex', height: '100%', overflow: 'hidden' }}>
      <ChatHistorySidebar
        sessions={sessions}
        currentSessionId={currentSessionId}
        onSelectSession={handleSelectSession}
        onNewChat={handleNewChat}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
      />

      <Box sx={{ flexGrow: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        {!isSidebarOpen && (
          <Box sx={{ px: { xs: 1, sm: 2 }, pt: 1, flexShrink: 0 }}>
            <Button color="inherit" startIcon={<HistoryIcon />} onClick={() => setIsSidebarOpen(true)}>
              {t.chat.openHistory}
            </Button>
          </Box>
        )}

        <Box ref={messagesContainerRef} sx={{ flexGrow: 1, minHeight: 0, overflowY: 'auto' }}>
          <Box sx={{ ...pageWidth, py: { xs: 2, md: 5 } }}>
            {t.chat.portugueseOnlyNotice && (
              <Alert severity="info" sx={{ mb: 3 }}>{t.chat.portugueseOnlyNotice}</Alert>
            )}

            {entries.length === 0 && !isLoading && (
              <Box sx={{ pt: { xs: 4, md: 8 } }}>
                <Typography variant="h1" sx={{ fontSize: { xs: '3.25rem', md: '4.5rem' }, mb: 2 }}>
                  {t.chat.welcome}
                </Typography>
                <Typography color="text.secondary">{t.chat.welcomeSubtitle}</Typography>
              </Box>
            )}

            {/* Each question is a note in the margin; its answer takes the page. */}
            {entries.map((entry, index) => (
              <Box
                key={entry.id}
                component="article"
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: '190px minmax(0, 1fr)' },
                  columnGap: 4,
                  rowGap: 2,
                  mb: { xs: 5, md: 7 },
                }}
              >
                <Box
                  sx={{
                    alignSelf: 'start',
                    color: 'codex.note',
                    textAlign: { md: 'right' },
                    borderStyle: 'solid',
                    borderColor: 'codex.note',
                    borderWidth: entry.question ? { xs: '0 0 0 2px', md: '0 2px 0 0' } : 0,
                    pl: { xs: 2, md: 0 },
                    pr: { md: 2 },
                  }}
                >
                  {entry.question && (
                    <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', fontWeight: 500, lineHeight: 1.35 }}>
                      {entry.question.text}
                    </Typography>
                  )}
                </Box>

                <Box sx={{ minWidth: 0, maxWidth: '68ch' }}>
                  {entry.answers.map((answer) => (
                    <BotResponse key={answer.id} text={answer.text} />
                  ))}
                  {showTyping && index === entries.length - 1 && (
                    <Typography
                      role="status"
                      color="text.secondary"
                      sx={{
                        fontStyle: 'italic',
                        animation: 'codex-thinking 1.6s ease-in-out infinite alternate',
                        '@keyframes codex-thinking': { from: { opacity: 1 }, to: { opacity: 0.55 } },
                      }}
                    >
                      {t.chat.thinking}
                    </Typography>
                  )}
                </Box>
              </Box>
            ))}
          </Box>
        </Box>

        <Box sx={{ ...pageWidth, flexShrink: 0, pb: 2, pt: 1 }}>
          <Box
            component="form"
            onSubmit={handleSendMessage}
            sx={{
              display: 'flex',
              alignItems: 'center',
              bgcolor: 'background.paper',
              border: '1px solid',
              borderColor: 'divider',
              borderRadius: 1,
              p: 0.75,
              '&:focus-within': { borderColor: 'codex.note', boxShadow: (theme) => `0 0 0 1px ${theme.palette.codex.note}` },
            }}
          >
            <InputBase
              sx={{ flex: 1, px: 1.5, fontSize: '1.125rem', '& input:focus-visible': { outline: 'none' } }}
              placeholder={t.chat.placeholder}
              inputProps={{ 'aria-label': t.chat.placeholder }}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              disabled={isLoading}
              autoComplete="off"
            />
            <IconButton type="submit" aria-label={t.chat.send} color="primary" disabled={!inputValue.trim() || isLoading}>
              <SendIcon />
            </IconButton>
          </Box>
          {!user && messages.length > 0 && (
            <Typography variant="caption" component="p" color="text.secondary" sx={{ mt: 1 }}>
              {t.chat.signInToSave}
            </Typography>
          )}
        </Box>
      </Box>
    </Box>
  );
};

export default ChatWindow;
