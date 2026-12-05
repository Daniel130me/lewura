"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { MessageCircle, Send } from "lucide-react";
import { apiFetch, jsonBody } from "@/lib/api/client";
import { useAuth } from "@/components/auth-provider";
import { EmptyState } from "@/components/empty-state";

interface ChatThread {
  id: string;
  bookingCode: string;
  bookingStatus: string;
  listing: { id: string; title: string; city: string } | null;
  role: string;
  contact: { name: string; email: string; phone: string | null };
  lastMessage: { body: string; at: string } | null;
}

interface ChatMessage {
  id: string;
  mine: boolean;
  body: string;
  at: string;
}

export default function MessagesPage() {
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [selected, setSelected] = useState<ChatThread | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace("/login?next=/messages");
      return;
    }
    let active = true;
    async function loadThreads() {
      try {
        const result = await apiFetch<{ threads: ChatThread[] }>("/api/chat/threads");
        if (active) {
          setThreads(result.threads || []);
          if (result.threads?.length) setSelected(result.threads[0]);
        }
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "We couldn't load your messages.");
      } finally {
        if (active) setIsLoading(false);
      }
    }
    void loadThreads();
    return () => { active = false; };
  }, [authLoading, user, router]);

  useEffect(() => {
    if (!selected) return;
    let active = true;
    async function loadMessages() {
      try {
        const result = await apiFetch<{ messages: ChatMessage[] }>("/api/chat/threads/" + selected?.id);
        if (active) setMessages(result.messages || []);
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "This conversation is unavailable.");
      }
    }
    void loadMessages();
    return () => { active = false; };
  }, [selected]);

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || !message.trim()) return;
    setIsSending(true);
    setError("");
    try {
      const result = await apiFetch<{ message: ChatMessage }>(
        "/api/chat/threads/" + selected.id + "/messages",
        jsonBody("POST", { body: message.trim() }),
      );
      setMessages((current) => [...current, result.message]);
      setMessage("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Your message could not be sent.");
    } finally {
      setIsSending(false);
    }
  }

  if (authLoading || isLoading) return <div className="container page-section"><div className="skeleton skeleton--card" /></div>;

  return (
    <div className="container page-section">
      <div className="page-heading"><span className="eyebrow">Stay in touch</span><h1>Messages</h1><p>Chat with the other participant in your paid stay booking.</p></div>
      {error ? <div className="form-error" style={{ marginBottom: 16 }}>{error}</div> : null}
      {!threads.length ? (
        <EmptyState icon={<MessageCircle size={22} />} title="No conversations yet" description="Messages become available for paid stay bookings." />
      ) : (
        <div className="messages-layout">
          <aside className="panel messages-list">
            {threads.map((thread) => (
              <button className={selected?.id === thread.id ? "messages-list__item is-selected" : "messages-list__item"} type="button" key={thread.id} onClick={() => setSelected(thread)}>
                <strong>{thread.contact.name}</strong>
                <span>{thread.listing?.title || thread.bookingCode}</span>
                <small>{thread.lastMessage?.body || "No messages yet"}</small>
              </button>
            ))}
          </aside>
          <section className="panel conversation-panel">
            {selected ? (
              <>
                <div className="conversation-heading"><div><h2>{selected.contact.name}</h2><p>{selected.listing?.title || selected.bookingCode}</p></div><span className="badge badge--green">{selected.bookingStatus}</span></div>
                <div className="conversation-messages">
                  {messages.map((item) => <div className={item.mine ? "message-bubble mine" : "message-bubble"} key={item.id}>{item.body}<small>{new Date(item.at).toLocaleString()}</small></div>)}
                  {!messages.length ? <p className="muted small">No messages yet. You can start the conversation below.</p> : null}
                </div>
                <form className="conversation-form" onSubmit={sendMessage}>
                  <input aria-label="Write a message" value={message} onChange={(event) => setMessage(event.target.value)} maxLength={2000} placeholder="Write a message..." />
                  <button className="btn" type="submit" disabled={isSending || !message.trim()}><Send size={16} /> Send</button>
                </form>
              </>
            ) : null}
          </section>
        </div>
      )}
    </div>
  );
}
