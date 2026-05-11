import React, { useState, useRef, useEffect, useCallback } from 'react';
import { X, Send, Bot, Sparkles, RotateCcw } from 'lucide-react';
import { chatWithPharmacyData, ChatMessage } from '../services/groqService';
import { ClassifiedMedicine } from '../data/types';

const SUGGESTIONS = [
  'What should I reorder today?',
  'Which medicines are expiring soon?',
  'Top prescription leakage opportunities?',
  'Summarise AZ medicines for my CMO',
  'Which supplier needs urgent attention?',
  'How much budget do I need this week?',
];

const WELCOME: ChatMessage = {
  role: 'assistant',
  content: `Hello! I'm your Pharmacy Copilot for General Healthcare. I have real-time access to all 110 medicines in your inventory.\n\nAsk me anything — reorder priorities, expiry risks, supplier consolidation, prescription leakage, or a CMO-ready briefing.`,
};

interface Props {
  medicines: ClassifiedMedicine[];
}

export default function Chatbot({ medicines }: Props) {
  const [open, setOpen]       = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME]);
  const [input, setInput]     = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const hasKey = !!import.meta.env.VITE_GROQ_API_KEY;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  useEffect(() => {
    if (open) setTimeout(() => textareaRef.current?.focus(), 300);
  }, [open]);

  const sendMessage = useCallback(async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = { role: 'user', content: trimmed };
    const history = messages.filter(m => m !== WELCOME);
    const nextHistory = [...history, userMsg];

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setLoading(true);
    setError(null);

    try {
      const reply = await chatWithPharmacyData(nextHistory, medicines);
      setMessages(prev => [...prev, { role: 'assistant', content: reply }]);
    } catch (err: any) {
      setError(err.message === 'GROQ_API_KEY_MISSING'
        ? 'Add VITE_GROQ_API_KEY to your .env file to enable the AI Copilot.'
        : err.message);
    } finally {
      setLoading(false);
    }
  }, [messages, loading, medicines]);

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  const reset = () => {
    setMessages([WELCOME]);
    setError(null);
    setInput('');
  };

  const formatMessage = (text: string) => {
    return text.split('\n').map((line, i) => {
      if (line.startsWith('• ') || line.startsWith('- ')) {
        return <div key={i} className="flex gap-1.5 mt-1"><span style={{ color: 'var(--blue)', flexShrink: 0 }}>•</span><span>{line.slice(2)}</span></div>;
      }
      if (line === '') return <div key={i} className="h-2" />;
      return <div key={i}>{line}</div>;
    });
  };

  return (
    <>
      {/* FAB */}
      {!open && (
        <button className="chat-fab" onClick={() => setOpen(true)} aria-label="Open AI Copilot">
          <Sparkles size={22} color="white" />
          {/* Unread dot */}
          <span style={{
            position: 'absolute', top: 10, right: 10,
            width: 8, height: 8, borderRadius: '50%',
            background: '#22c55e',
            border: '2px solid #4f46e5',
            boxShadow: '0 0 6px rgba(34,197,94,0.7)',
          }} />
        </button>
      )}

      {/* Chat Panel */}
      {open && (
        <div className="chat-panel">
          {/* Header */}
          <div className="chat-header">
            <div className="flex items-center gap-3">
              <div style={{
                width: 38, height: 38, borderRadius: 11,
                background: 'rgba(255,255,255,0.15)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                backdropFilter: 'blur(4px)',
              }}>
                <Bot size={18} color="white" />
              </div>
              <div>
                <div style={{ color: 'white', fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 14, letterSpacing: '-0.02em' }}>
                  Pharmacy Copilot
                </div>
                <div style={{ color: 'rgba(196,181,253,0.8)', fontSize: 11, fontFamily: 'var(--font-body)', marginTop: 1 }}>
                  {loading ? '● Thinking…' : '● Ready · llama-3.3-70b'}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button onClick={reset} title="Clear conversation"
                style={{ width: 30, height: 30, borderRadius: 8, background: 'rgba(255,255,255,0.1)', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'rgba(255,255,255,0.7)', cursor: 'pointer' }}>
                <RotateCcw size={13} />
              </button>
              <button onClick={() => setOpen(false)}
                style={{ width: 30, height: 30, borderRadius: 8, background: 'rgba(255,255,255,0.1)', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'rgba(255,255,255,0.7)', cursor: 'pointer' }}>
                <X size={14} />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="chat-messages">
            {messages.map((msg, i) => (
              <div key={i} className={msg.role === 'user' ? 'msg-user' : 'msg-ai'}>
                {msg.role === 'assistant' ? formatMessage(msg.content) : msg.content}
              </div>
            ))}

            {loading && (
              <div className="msg-ai">
                <div className="msg-typing">
                  <div className="typing-dot" />
                  <div className="typing-dot" />
                  <div className="typing-dot" />
                </div>
              </div>
            )}

            {error && (
              <div className="msg-ai" style={{ borderColor: '#fecaca', background: '#fef2f2', color: '#b91c1c', fontSize: 12 }}>
                {error}
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          {/* Suggestion chips — only show when no user messages yet */}
          {messages.length === 1 && !loading && (
            <div className="chat-chips">
              {SUGGESTIONS.map(s => (
                <button key={s} className="chip" onClick={() => sendMessage(s)}>
                  {s}
                </button>
              ))}
            </div>
          )}

          {/* Input */}
          <div className="chat-input-area">
            <textarea
              ref={textareaRef}
              className="chat-textarea"
              placeholder={hasKey ? 'Ask about your inventory…' : 'Add VITE_GROQ_API_KEY to enable'}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKey}
              rows={1}
              disabled={!hasKey || loading}
              style={{ height: 'auto', minHeight: 38 }}
              onInput={e => {
                const t = e.currentTarget;
                t.style.height = 'auto';
                t.style.height = Math.min(t.scrollHeight, 100) + 'px';
              }}
            />
            <button
              className="chat-send-btn"
              onClick={() => sendMessage(input)}
              disabled={!input.trim() || loading || !hasKey}
              aria-label="Send"
            >
              <Send size={15} color="white" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
