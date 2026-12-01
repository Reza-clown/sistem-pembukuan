import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useLocation } from 'react-router-dom';
import { normalizeRoleKey } from '../constants/permissions';
import {
  getAccessibleHelpMenuShortcuts,
  getHelpQuickTopics,
} from '../constants/helpQuickActions';
import {
  askHelpAssistant,
  clearHelpChatHistory,
  getHelpQuickPrompts,
  loadHelpChatHistory,
  saveHelpChatHistory,
} from '../services/helpAssistantService';
import { useAuth } from './authStore';
import { HelpAssistantContext } from './helpAssistantStore';

function createMessageId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function HelpAssistantProvider({ children }) {
  const location = useLocation();
  const { isAuthenticated, user, userIdentity, session, permissions } = useAuth();

  const userId = user?.id || userIdentity?.userId || session?.userId || 'guest';
  const userName = userIdentity?.name || session?.name || 'Pengguna';
  const rawRoleId = String(userIdentity?.roleId || session?.role || '')
    .trim()
    .toLowerCase();
  const userRole = normalizeRoleKey(rawRoleId || 'cashier');

  const [messages, setMessages] = useState(() => loadHelpChatHistory(userId));
  const [inputValue, setInputValue] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [prevAuthState, setPrevAuthState] = useState({
    isAuthenticated,
    pathname: location.pathname,
  });

  if (
    prevAuthState.isAuthenticated !== isAuthenticated ||
    prevAuthState.pathname !== location.pathname
  ) {
    setPrevAuthState({ isAuthenticated, pathname: location.pathname });
    if (
      isDrawerOpen &&
      (!isAuthenticated || location.pathname === '/pusat-bantuan')
    ) {
      setIsDrawerOpen(false);
    }
  }

  const streamTimerRef = useRef(null);
  const activeRunIdRef = useRef(0);
  const loadedUserIdRef = useRef(userId);
  const mainInputRef = useRef(null);
  const messagesRef = useRef(messages);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  const quickPrompts = useMemo(() => getHelpQuickPrompts(userRole), [userRole]);
  const quickTopics = useMemo(() => getHelpQuickTopics(userRole), [userRole]);
  const menuShortcuts = useMemo(
    () => getAccessibleHelpMenuShortcuts(userRole, permissions),
    [userRole, permissions],
  );

  const promptPlaceholder = useMemo(
    () =>
      rawRoleId === 'cashier' || rawRoleId === 'kasir'
        ? 'Tanya cara catat transaksi, metode bayar, atau cek stok...'
        : 'Tanya soal transaksi, stok, laporan, atau pengaturan toko...',
    [rawRoleId],
  );

  const stopStreaming = useCallback(() => {
    activeRunIdRef.current += 1;
    if (streamTimerRef.current) {
      window.clearInterval(streamTimerRef.current);
      streamTimerRef.current = null;
    }
    setIsGenerating(false);
    setMessages((prev) =>
      prev
        .filter((msg) => !(msg.role === 'assistant' && msg.isPending && !msg.text))
        .map((msg) =>
          msg.isStreaming || msg.isPending
            ? { ...msg, isPending: false, isStreaming: false }
            : msg,
        ),
    );
  }, []);

  // Reload isolated chat history whenever the signed-in user switches.
  useEffect(() => {
    if (loadedUserIdRef.current !== userId) {
      loadedUserIdRef.current = userId;
      activeRunIdRef.current += 1;
      if (streamTimerRef.current) {
        window.clearInterval(streamTimerRef.current);
        streamTimerRef.current = null;
      }
      setIsGenerating(false);
      setInputValue('');
      setMessages(loadHelpChatHistory(userId));
    }
  }, [userId]);

  // Persist completed messages per user ID in localStorage.
  useEffect(() => {
    if (!isGenerating) {
      saveHelpChatHistory(userId, messages);
    }
  }, [userId, messages, isGenerating]);

  // Cleanup active timer on unmount.
  useEffect(() => {
    return () => {
      activeRunIdRef.current += 1;
      if (streamTimerRef.current) {
        window.clearInterval(streamTimerRef.current);
        streamTimerRef.current = null;
      }
    };
  }, []);

  const sendPrompt = useCallback(
    async (rawPromptText) => {
      const promptText = String(
        rawPromptText !== undefined ? rawPromptText : inputValue,
      ).trim();
      if (!promptText || isGenerating) return;

      const runId = activeRunIdRef.current + 1;
      activeRunIdRef.current = runId;

      const userMessage = {
        id: createMessageId('usr'),
        role: 'user',
        text: promptText,
      };
      const assistantPlaceholderId = createMessageId('ai');
      const assistantPlaceholder = {
        id: assistantPlaceholderId,
        role: 'assistant',
        text: '',
        isPending: true,
        isStreaming: false,
        suggestedRoute: null,
        followUps: [],
      };

      const historySnapshot = messagesRef.current
        .filter((m) => !m.isPending && !m.isStreaming && m.text)
        .slice(-10)
        .map((m) => ({ role: m.role, text: m.text }));

      setInputValue('');
      setIsGenerating(true);
      setMessages((prev) => [...prev, userMessage, assistantPlaceholder]);

      try {
        const response = await askHelpAssistant({
          prompt: promptText,
          history: historySnapshot,
          userRole,
          userName,
        });

        if (activeRunIdRef.current !== runId) return;

        const fullText = String(response?.text || '').trim();
        const suggestedRoute = response?.suggestedRoute || null;
        const followUps = Array.isArray(response?.followUps)
          ? response.followUps
          : [];

        if (!fullText) {
          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === assistantPlaceholderId
                ? {
                    ...msg,
                    text: 'Maaf, saya belum dapat memproses pertanyaan tersebut saat ini.',
                    isPending: false,
                    isStreaming: false,
                    suggestedRoute: null,
                    followUps: quickPrompts.slice(0, 3),
                  }
                : msg,
            ),
          );
          setIsGenerating(false);
          return;
        }

        let cursor = 0;
        const totalLength = fullText.length;
        const stepSize = totalLength > 550 ? 6 : 4;

        cursor = Math.min(stepSize, totalLength);
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === assistantPlaceholderId
              ? {
                  ...msg,
                  isPending: false,
                  isStreaming: cursor < totalLength,
                  text: fullText.slice(0, cursor),
                  ...(cursor >= totalLength ? { suggestedRoute, followUps } : {}),
                }
              : msg,
          ),
        );

        if (cursor >= totalLength) {
          setIsGenerating(false);
          return;
        }

        streamTimerRef.current = window.setInterval(() => {
          if (activeRunIdRef.current !== runId) {
            if (streamTimerRef.current) {
              window.clearInterval(streamTimerRef.current);
              streamTimerRef.current = null;
            }
            return;
          }

          cursor = Math.min(totalLength, cursor + stepSize);
          const isFinished = cursor >= totalLength;

          setMessages((prev) =>
            prev.map((msg) => {
              if (msg.id !== assistantPlaceholderId) return msg;
              return {
                ...msg,
                text: fullText.slice(0, cursor),
                isPending: false,
                isStreaming: !isFinished,
                ...(isFinished ? { suggestedRoute, followUps } : {}),
              };
            }),
          );

          if (isFinished) {
            if (streamTimerRef.current) {
              window.clearInterval(streamTimerRef.current);
              streamTimerRef.current = null;
            }
            setIsGenerating(false);
          }
        }, 16);
      } catch {
        if (activeRunIdRef.current !== runId) return;
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === assistantPlaceholderId
              ? {
                  ...msg,
                  text: 'Terjadi kendala saat menyiapkan jawaban. Silakan coba kirim ulang pertanyaan Anda.',
                  isPending: false,
                  isStreaming: false,
                  suggestedRoute: null,
                  followUps: quickPrompts.slice(0, 3),
                }
              : msg,
          ),
        );
        setIsGenerating(false);
      }
    },
    [inputValue, isGenerating, quickPrompts, userName, userRole],
  );

  const registerMainInputRef = useCallback((el) => {
    mainInputRef.current = el;
  }, []);

  const focusMainInput = useCallback(() => {
    window.requestAnimationFrame(() => {
      mainInputRef.current?.focus();
    });
  }, []);

  const resetChat = useCallback(
    (focusRef = null) => {
      stopStreaming();
      setMessages([]);
      setInputValue('');
      clearHelpChatHistory(userId);
      window.requestAnimationFrame(() => {
        if (focusRef?.current) {
          focusRef.current.focus();
        } else {
          mainInputRef.current?.focus();
        }
      });
    },
    [stopStreaming, userId],
  );

  const openDrawer = useCallback(() => setIsDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setIsDrawerOpen(false), []);
  const toggleDrawer = useCallback(() => {
    setIsDrawerOpen((prev) => !prev);
  }, []);

  const value = useMemo(
    () => ({
      userId,
      userName,
      rawRoleId,
      userRole,
      permissions,
      messages,
      inputValue,
      setInputValue,
      isGenerating,
      isDrawerOpen,
      openDrawer,
      closeDrawer,
      toggleDrawer,
      sendPrompt,
      stopStreaming,
      resetChat,
      quickPrompts,
      quickTopics,
      menuShortcuts,
      promptPlaceholder,
      registerMainInputRef,
      focusMainInput,
    }),
    [
      userId,
      userName,
      rawRoleId,
      userRole,
      permissions,
      messages,
      inputValue,
      isGenerating,
      isDrawerOpen,
      openDrawer,
      closeDrawer,
      toggleDrawer,
      sendPrompt,
      stopStreaming,
      resetChat,
      quickPrompts,
      quickTopics,
      menuShortcuts,
      promptPlaceholder,
      registerMainInputRef,
      focusMainInput,
    ],
  );

  return (
    <HelpAssistantContext.Provider value={value}>
      {children}
    </HelpAssistantContext.Provider>
  );
}
