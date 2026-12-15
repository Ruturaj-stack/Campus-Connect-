import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { AlertCircle, Bot, MessageCircle, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { chat } from "@/lib/chat.functions";
import { BRAND_NAME } from "@/lib/brand";
import { ChatInput } from "./ChatInput";
import { ChatMessage, TypingIndicator } from "./ChatMessage";
import {
  CHAT_MAX_CHARS,
  CHAT_MAX_MESSAGES,
  CHAT_STORAGE_PREFIX,
  CONCIERGE_STARTER_PROMPT,
  STARTER_PROMPTS,
  friendlyError,
  newChatId,
  readStoredChat,
  type ChatListing,
  type ChatMessageData,
} from "./chat-types";

export default function ChatWidget({ userId }: { userId: string }) {
  const navigate = useNavigate();
  const storageKey = `${CHAT_STORAGE_PREFIX}:${userId}`;
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessageData[]>([]);
  const [listings, setListings] = useState<Record<string, ChatListing>>({});
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [hydrated, setHydrated] = useState(false);

  const bubbleRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const runRef = useRef(0);

  useEffect(() => {
    const stored = readStoredChat(storageKey);
    setMessages(stored.messages);
    setListings(stored.listings);
    setHydrated(true);
  }, [storageKey]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.sessionStorage.setItem(
        storageKey,
        JSON.stringify({ messages: messages.slice(-30), listings }),
      );
    } catch {
      // Storage can be full or blocked; the conversation still works in memory.
    }
  }, [messages, listings, hydrated, storageKey]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      panelRef.current?.querySelector<HTMLTextAreaElement>("textarea")?.focus();
    }, 60);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      window.setTimeout(() => bubbleRef.current?.focus(), 0);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    if (!open || !window.matchMedia("(max-width: 639px)").matches) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  useEffect(() => {
    const node = scrollRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [messages, busy, error, open]);

  async function run(conversation: ChatMessageData[]) {
    const ticket = (runRef.current += 1);
    setBusy(true);
    setError("");
    try {
      const payload = conversation.slice(-CHAT_MAX_MESSAGES).map((message) => ({
        role: message.role,
        content: message.content.slice(0, CHAT_MAX_CHARS),
      }));
      while (payload[0]?.role === "assistant") payload.shift();
      const result = await chat({ data: { messages: payload } });
      if (ticket !== runRef.current) return;
      setMessages([...conversation, { id: newChatId(), role: "assistant", content: result.reply }]);
      setListings((current) => {
        const next = { ...current };
        for (const listing of result.listings) next[listing.id] = listing;
        return next;
      });
    } catch (caught) {
      if (ticket !== runRef.current) return;
      setError(friendlyError(caught));
    } finally {
      if (ticket === runRef.current) setBusy(false);
    }
  }

  function send(text: string) {
    if (busy) return;
    const content = text.trim().slice(0, CHAT_MAX_CHARS);
    if (!content) return;
    if (content === CONCIERGE_STARTER_PROMPT) {
      setOpen(false);
      navigate({ to: "/concierge" });
      return;
    }
    const next = [...messages, { id: newChatId(), role: "user" as const, content }];
    setMessages(next);
    setDraft("");
    setError("");
    void run(next);
  }

  function retry() {
    if (busy || messages[messages.length - 1]?.role !== "user") return;
    void run(messages);
  }

  function newChat() {
    runRef.current += 1;
    setBusy(false);
    setMessages([]);
    setListings({});
    setDraft("");
    setError("");
    try {
      window.sessionStorage.removeItem(storageKey);
    } catch {
      // Ignore blocked storage.
    }
    window.setTimeout(
      () => panelRef.current?.querySelector<HTMLTextAreaElement>("textarea")?.focus(),
      0,
    );
  }

  function close() {
    setOpen(false);
    window.setTimeout(() => bubbleRef.current?.focus(), 0);
  }

  if (!open) {
    return (
      <button
        ref={bubbleRef}
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open CampusBot chat"
        aria-expanded={false}
        aria-controls="campusbot-panel"
        className="fixed bottom-4 right-4 z-50 grid h-14 w-14 place-items-center rounded-full border border-[#096B65] bg-[var(--primary-strong)] text-[var(--primary-foreground)] shadow-[var(--shadow-press)] transition-transform hover:-translate-y-px hover:shadow-[var(--shadow-press-hover)] active:translate-y-0.5 active:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)] sm:bottom-6 sm:right-6 dark:border-[#1A8A82]"
      >
        <MessageCircle size={24} aria-hidden="true" />
      </button>
    );
  }

  return (
    <div
      id="campusbot-panel"
      ref={panelRef}
      role="dialog"
      aria-modal="false"
      aria-labelledby="campusbot-title"
      className="fixed inset-0 z-50 flex h-[100dvh] w-full flex-col overflow-hidden border-0 border-[var(--border)] bg-[var(--card)] sm:inset-auto sm:bottom-24 sm:right-6 sm:h-[min(620px,calc(100dvh-8rem))] sm:w-[380px] sm:rounded-[16px] sm:border sm:shadow-[0_12px_32px_rgba(14,42,43,0.14)]"
    >
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--card)] px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            aria-hidden="true"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-[var(--border)] bg-[var(--tint)] text-[var(--primary-strong)]"
          >
            <Bot size={18} />
          </span>
          <div className="min-w-0">
            <p id="campusbot-title" className="m-0 text-sm font-bold text-[var(--foreground)]">
              CampusBot
            </p>
            <p className="m-0 flex items-center gap-1.5 text-[11px] text-[var(--muted-foreground)]">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[var(--success)]" />
              Live listings · rooms & roommates
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={newChat}
            aria-label="Start a new chat"
            title="New chat"
            className="h-9 w-9 text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
          >
            <RotateCcw size={16} aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={close}
            aria-label="Close chat"
            title="Close"
            className="h-9 w-9 text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
          >
            <X size={18} aria-hidden="true" />
          </Button>
        </div>
      </header>

      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto overscroll-contain bg-[var(--background)] px-4 py-4"
      >
        <div role="log" aria-live="polite" aria-relevant="additions" className="space-y-3">
          {messages.length === 0 ? <Welcome onPick={send} /> : null}
          {messages.map((message) => (
            <ChatMessage key={message.id} message={message} listings={listings} />
          ))}
          {busy ? <TypingIndicator /> : null}
          {error ? (
            <div
              role="alert"
              className="rounded-[12px] border border-[var(--border)] bg-[var(--card)] px-3.5 py-3"
            >
              <p className="m-0 flex items-start gap-2 text-[13px] leading-snug text-[var(--foreground)]">
                <AlertCircle
                  size={15}
                  aria-hidden="true"
                  className="mt-0.5 shrink-0 text-[var(--destructive)]"
                />
                {error}
              </p>
              <div className="mt-2">
                <Button size="sm" variant="outline" onClick={retry} disabled={busy}>
                  <RotateCcw aria-hidden="true" />
                  Retry
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <div className="shrink-0">
        <ChatInput value={draft} onChange={setDraft} onSend={send} disabled={busy} />
        <p className="m-0 bg-[var(--card)] px-3 pb-2 text-center text-[10px] text-[var(--muted-foreground)]">
          Verify details and visit before paying. CampusBot can make mistakes.
        </p>
      </div>
    </div>
  );
}

function Welcome({ onPick }: { onPick: (prompt: string) => void }) {
  return (
    <div className="rounded-[14px] border border-[var(--border)] bg-[var(--card)] p-4">
      <p className="m-0 text-sm font-bold text-[var(--foreground)]">Hi, I&apos;m CampusBot.</p>
      <p className="mb-0 mt-1.5 text-[13px] leading-relaxed text-[var(--muted-foreground)]">
        Ask me about rooms near NMITD, rent, or finding a roommate. I use live {BRAND_NAME}
        listings and platform help, not a fixed FAQ.
      </p>
      <div className="mt-3 space-y-1.5">
        {STARTER_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => onPick(prompt)}
            className="w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-left text-[12.5px] font-semibold text-[var(--foreground)] transition-colors hover:border-[var(--primary)] hover:bg-[var(--tint)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
          >
            {prompt}
          </button>
        ))}
      </div>
    </div>
  );
}
