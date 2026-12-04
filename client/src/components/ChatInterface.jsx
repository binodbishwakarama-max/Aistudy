import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion as Motion } from 'framer-motion';
import { useStudy } from '../context/StudyContext';
import { chatWithAI } from '../services/api';
import { getFriendlyErrorMessage } from '../utils/errorHandler';
import { Bot, MessageSquare, Minimize2, Send, User, X } from 'lucide-react';
import Markdown from 'react-markdown';

const STARTER_PROMPTS = [
  'Summarize the key concepts concisely',
  'Ask me 3 tough exam-style questions',
  'Explain the trickiest concept simply',
];

const ChatInterface = ({ deckTitle = '' }) => {
  const { text, lastDeckId } = useStudy();
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [hasSentUserMessage, setHasSentUserMessage] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);

  const welcomeMessage = useMemo(() => {
    if (!text) {
      return {
        role: 'assistant',
        content: 'Load a study deck from your Library or upload notes so I can answer questions grounded in your material.',
      };
    }
    const label = deckTitle ? `"${deckTitle}"` : 'your loaded notes';
    return {
      role: 'assistant',
      content: `Ask any follow-up question about ${label}. I will cite matching sections when available.`,
    };
  }, [text, deckTitle]);

  const renderedMessages = messages.length > 0 ? messages : [welcomeMessage];

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [renderedMessages.length, isOpen, loading]);

  useEffect(() => {
    if (!isOpen || isMinimized) return;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsMinimized(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isMinimized]);

  const sendMessageText = async (rawMessage) => {
    const userMessage = rawMessage.trim();
    if (!userMessage || loading) return;

    if (!text) {
      setMessages((prev) => [
        ...prev,
        { role: 'user', content: userMessage },
        {
          role: 'assistant',
          content: 'No study material is loaded yet. Open a saved deck from Library or upload notes first.',
        },
      ]);
      setHasSentUserMessage(true);
      return;
    }

    const previousInput = input;
    setInput('');
    setHasSentUserMessage(true);

    const baseMessages = messages.length > 0 ? messages : [welcomeMessage];
    const newHistory = [...baseMessages, { role: 'user', content: userMessage }];
    setMessages(newHistory);
    setLoading(true);

    try {
      const response = await chatWithAI(userMessage, text, newHistory.slice(-6), lastDeckId);
      setMessages((prev) => [...prev, response]);
    } catch (error) {
      const errMsg = getFriendlyErrorMessage(error, 'Unable to reach AI Tutor right now. Please try again.');
      setInput(previousInput || userMessage);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: errMsg,
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    await sendMessageText(input);
  };

  if (!isOpen) {
    return (
      <Motion.button
        type="button"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        whileHover={{ scale: 1.04 }}
        whileTap={{ scale: 0.96 }}
        onClick={() => setIsOpen(true)}
        aria-label="Open AI Tutor"
        title="Ask AI Tutor"
        className="fixed right-[max(0.75rem,var(--safe-area-right))] z-40 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--accent)] text-white shadow-[var(--shadow-raised)] transition-colors hover:bg-[var(--accent-strong)] max-xl:bottom-[calc(var(--bottom-nav-offset)+0.5rem)] xl:bottom-6 xl:right-6 xl:h-14 xl:w-14"
      >
        <MessageSquare size={22} />
      </Motion.button>
    );
  }

  if (isMinimized) {
    return (
      <div
        style={{ bottom: 'var(--bottom-nav-offset)' }}
        className="fixed left-[max(0.75rem,var(--safe-area-left))] right-[max(0.75rem,var(--safe-area-right))] z-40 w-auto max-w-64 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] shadow-[var(--shadow-raised)] xl:left-auto xl:right-6 xl:bottom-6 xl:w-64"
      >
        <div className="flex items-center justify-between px-4 py-2.5">
          <button
            type="button"
            onClick={() => setIsMinimized(false)}
            className="flex flex-1 items-center gap-2 text-left text-sm font-semibold text-[var(--text-primary)]"
          >
            <Bot size={16} className="text-[var(--accent)]" />
            <span>AI Tutor</span>
          </button>
          <button
            type="button"
            aria-label="Close AI Tutor"
            onClick={() => setIsOpen(false)}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--danger)]"
          >
            <X size={15} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <Motion.div
      role="region"
      aria-label="MindFlow AI Tutor"
      initial={{ opacity: 0, y: 16, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 16, scale: 0.98 }}
      transition={{ duration: 0.2 }}
      className="fixed left-[max(0.75rem,var(--safe-area-left))] right-[max(0.75rem,var(--safe-area-right))] z-50 flex h-[min(32rem,62dvh)] max-h-[calc(100dvh-var(--mobile-header-h)-var(--bottom-nav-offset)-1rem)] flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] shadow-[var(--shadow-raised)] max-xl:[bottom:var(--bottom-nav-offset)] xl:left-auto xl:right-6 xl:bottom-6 xl:h-[min(32rem,75dvh)] xl:max-h-[calc(100dvh-3rem)] xl:w-[380px]"
    >
      <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--bg-elevated)] px-4 py-3 sm:py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent)]/15">
            <Bot size={18} className="text-[var(--accent)]" />
          </div>
          <div>
            <h3 className="text-sm font-bold leading-none text-[var(--text-primary)]">Study Tutor</h3>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  text ? 'bg-[var(--success)]' : 'bg-[var(--warning)]'
                }`}
              />
              <span>{text ? 'Notes loaded' : 'No notes loaded'}</span>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Minimize AI Tutor"
            onClick={() => setIsMinimized(true)}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-muted)] transition-mindflow hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
          >
            <Minimize2 size={15} />
          </button>
          <button
            type="button"
            aria-label="Close AI Tutor"
            onClick={() => setIsOpen(false)}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-muted)] transition-mindflow hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto bg-[var(--bg-surface)]/50 p-3 sm:p-4">
        {renderedMessages.map((msg, idx) => (
          <Motion.div
            key={idx}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className={`flex gap-2.5 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}
          >
            <div
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                msg.role === 'user'
                  ? 'bg-[var(--accent)] text-white'
                  : 'border border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
              }`}
            >
              {msg.role === 'user' ? <User size={14} /> : <Bot size={14} />}
            </div>

            <div
              className={`max-w-[85%] rounded-xl px-3 py-2.5 text-sm leading-relaxed sm:max-w-[80%] sm:px-3.5 ${
                msg.role === 'user'
                  ? 'rounded-tr-sm border border-[var(--border-accent)] bg-[var(--accent)]/15 text-[var(--text-primary)]'
                  : msg.isError
                    ? 'rounded-tl-sm border border-[rgba(215,0,21,0.25)] bg-[var(--danger-soft)] text-[var(--danger)]'
                    : 'glass-card rounded-tl-sm text-[var(--text-secondary)]'
              }`}
            >
              {msg.role === 'user' ? (
                msg.content
              ) : (
                <div>
                  <div className="prose prose-sm max-w-none prose-p:my-1 prose-ul:my-1 prose-li:my-0.5 prose-headings:text-[var(--text-primary)] prose-p:text-inherit prose-li:text-inherit">
                    <Markdown>{msg.content}</Markdown>
                  </div>
                  {msg.sources?.length > 0 && (
                    <div className="mt-3 space-y-2 border-t border-[var(--border)] pt-3">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        Sources
                      </p>
                      {msg.sources.map((source, sourceIndex) => (
                        <div
                          key={sourceIndex}
                          className="rounded-lg bg-[var(--bg-surface)] px-2.5 py-2 text-xs text-[var(--text-secondary)]"
                        >
                          <span className="font-semibold text-[var(--accent)]">{source.label}</span>
                          <p className="mt-1 leading-5">&ldquo;{source.excerpt}&rdquo;</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </Motion.div>
        ))}

        {text && !hasSentUserMessage && !loading && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {STARTER_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => sendMessageText(prompt)}
                className="rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-1.5 text-left text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
              >
                {prompt}
              </button>
            ))}
          </div>
        )}

        {loading && (
          <div className="flex gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-muted)]">
              <Bot size={14} />
            </div>
            <div className="glass-card flex items-center gap-1.5 rounded-xl rounded-tl-sm px-4 py-3 text-xs text-[var(--text-muted)]">
              Thinking...
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="border-t border-[var(--border)] bg-[var(--bg-surface)] p-3">
        <form onSubmit={handleSend} className="flex items-center gap-2">
          <label htmlFor="ai-tutor-input" className="sr-only">
            Ask a question about your notes
          </label>
          <input
            id="ai-tutor-input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={text ? 'Ask about your notes...' : 'Load a deck first to ask...'}
            disabled={loading}
            className="min-h-[42px] flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] px-3.5 py-2 text-sm font-medium text-[var(--text-primary)] outline-none transition-mindflow placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/30"
          />
          <button
            type="submit"
            disabled={!input.trim() || loading}
            aria-label="Send message"
            className="flex h-[42px] w-[42px] items-center justify-center rounded-lg bg-[var(--accent)] text-white transition-mindflow hover:bg-[var(--accent-strong)] disabled:opacity-30"
          >
            <Send size={16} />
          </button>
        </form>
      </div>
    </Motion.div>
  );
};

export default ChatInterface;
