"use client";

import { useEffect, useRef, useState } from "react";
import {
  Bot,
  ExternalLink,
  LoaderCircle,
  MessageCircle,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { getBearerToken } from "@/lib/firebase";

type ChatRole = "user" | "assistant";
type Citation = { title: string; url: string };
type ChatMessage = {
  role: ChatRole;
  content: string;
  sources?: Citation[];
  mode?: "gemini" | "demo";
  updatedAt?: string;
};
type AskResponse = {
  answer: string;
  sources: Citation[];
  data_as_of: string;
  mode: "gemini" | "demo";
};

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080/api/v1";
const QUICK_QUESTIONS = [
  "Walk me through recovering a lost item",
  "Why does this look like a possible match?",
  "How do I verify and collect an item safely?",
  "Show me the newest campus reports",
];

export function AskAiAssistant() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content:
        "I can guide you through a recovery, explain match signals, or check recent campus reports. Each answer uses the latest safe CaseFile snapshot.",
    },
  ]);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    const openAssistant = () => setOpen(true);
    window.addEventListener("casefile:open-ai", openAssistant);
    return () => window.removeEventListener("casefile:open-ai", openAssistant);
  }, []);

  useEffect(() => {
    if (listRef.current)
      listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages, sending]);

  async function sendMessage(value = input) {
    const question = value.trim();
    if (!question || sending) return;
    const previous = messages.filter(
      (message) => message.role !== "assistant" || message.mode,
    );
    setMessages((current) => [...current, { role: "user", content: question }]);
    setInput("");
    setSending(true);
    try {
      const token = await getBearerToken();
      const response = await fetch(`${API_BASE}/assistant/ask`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          question,
          history: previous
            .slice(-8)
            .map(({ role, content }) => ({ role, content })),
        }),
      });
      const payload = (await response.json()) as
        AskResponse | { error?: { message?: string } };
      if (!response.ok) {
        const message = "error" in payload ? payload.error?.message : undefined;
        throw new Error(
          message ?? "Ask AI couldn't respond. Please try again.",
        );
      }
      const answer = payload as AskResponse;
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          content: answer.answer,
          sources: answer.sources,
          mode: answer.mode,
          updatedAt: answer.data_as_of,
        },
      ]);
    } catch (error) {
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          content:
            error instanceof Error
              ? error.message
              : "Ask AI is temporarily unavailable.",
        },
      ]);
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  }

  return (
    <div className="ask-ai-dock">
      {open && (
        <section
          className="ask-ai-panel"
          role="dialog"
          aria-label="Ask CaseFile AI"
          onKeyDown={(event) => {
            if (event.key === "Escape") setOpen(false);
          }}
        >
          <div className="ask-ai-heading">
            <span className="ask-ai-avatar">
              <Sparkles size={17} />
            </span>
            <span className="ask-ai-title">
              <small>CASEFILE ASSISTANT</small>
              <strong>Ask AI</strong>
            </span>
            <span className="ask-ai-live">
              <i /> LIVE DATA
            </span>
            <button
              className="ask-ai-close"
              type="button"
              aria-label="Close Ask AI"
              onClick={() => setOpen(false)}
            >
              <X size={17} />
            </button>
          </div>
          <div className="ask-ai-context">
            <span className="ask-ai-pulse" /> Gemini can search current public
            information and read safe CaseFile aggregates. Private clues stay
            out of chat.
          </div>
          <div
            className="ask-ai-messages"
            ref={listRef}
            aria-live="polite"
            aria-relevant="additions text"
          >
            {messages.map((message, index) => (
              <article
                className={`ask-ai-message ${message.role}`}
                key={`${message.role}-${index}`}
              >
                {message.role === "assistant" && (
                  <span className="ask-ai-message-icon">
                    <Bot size={14} />
                  </span>
                )}
                <div className="ask-ai-bubble">
                  <p>{message.content}</p>
                  {message.sources && message.sources.length > 0 && (
                    <div className="ask-ai-sources">
                      <small>WEB SOURCES</small>
                      {message.sources.map((source) => (
                        <a
                          href={source.url}
                          key={source.url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {source.title}
                          <ExternalLink size={12} />
                        </a>
                      ))}
                    </div>
                  )}
                  {message.updatedAt && (
                    <small className="ask-ai-timestamp">
                      {message.mode === "demo" ? "DEMO SNAPSHOT" : "UPDATED"} ·{" "}
                      {new Date(message.updatedAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </small>
                  )}
                </div>
              </article>
            ))}
            {sending && (
              <div className="ask-ai-thinking">
                <LoaderCircle size={14} /> Checking fresh information...
              </div>
            )}
          </div>
          {messages.length === 1 && (
            <div className="ask-ai-quick-questions">
              {QUICK_QUESTIONS.map((question) => (
                <button
                  type="button"
                  key={question}
                  onClick={() => void sendMessage(question)}
                >
                  {question}
                  <span>↗</span>
                </button>
              ))}
            </div>
          )}
          <form
            className="ask-ai-compose"
            onSubmit={(event) => {
              event.preventDefault();
              void sendMessage();
            }}
          >
            <label className="sr-only" htmlFor="ask-ai-input">
              Ask a question
            </label>
            <input
              id="ask-ai-input"
              ref={inputRef}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Ask about reports or campus info..."
              maxLength={600}
              disabled={sending}
            />
            <button
              type="submit"
              aria-label="Send question"
              disabled={sending || !input.trim()}
            >
              <Send size={16} />
            </button>
          </form>
          <div className="ask-ai-disclaimer">
            AI can make mistakes. Check source links for current public
            information.
          </div>
        </section>
      )}
      <button
        type="button"
        className={`ask-ai-launcher ${open ? "is-open" : ""}`}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((current) => !current)}
      >
        <span className="ask-ai-launcher-icon">
          {open ? <X size={19} /> : <MessageCircle size={19} />}
        </span>
        <span>{open ? "Close" : "Ask AI"}</span>
        {!open && <i />}
      </button>
    </div>
  );
}
