"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { browserApi, postJson } from "@/lib/browser-api";

type Thread = {
  id: string;
  bookingCode: string;
  listing: { id: string; title: string; city: string } | null;
  role: "guest" | "host";
  contact: {
    name: string;
    phone: string | null;
    email: string;
    verified: boolean;
  };
  lastMessage: { body: string; at: string } | null;
};
type Message = { id: string; mine: boolean; body: string; at: string };

export function Inbox() {
  const router = useRouter();
  const [threads, setThreads] = useState<Thread[]>([]);
  const [selected, setSelected] = useState<Thread | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const openThread = useCallback(async (thread: Thread) => {
    setSelected(thread);
    setError("");
    try {
      const result = await browserApi<{ messages: Message[] }>(
        `/internal/chat/threads/${encodeURIComponent(thread.id)}`,
      );
      setMessages(result.messages);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not open this conversation.",
      );
    }
  }, []);

  useEffect(() => {
    browserApi<{ threads: Thread[] }>("/internal/chat/threads")
      .then((result) => {
        setThreads(result.threads);
        setLoading(false);
        if (result.threads[0]) void openThread(result.threads[0]);
      })
      .catch((caught: unknown) => {
        if (
          typeof caught === "object" &&
          caught &&
          "status" in caught &&
          caught.status === 401
        )
          router.replace("/login?next=/inbox");
        else {
          setError(
            caught instanceof Error
              ? caught.message
              : "Could not load conversations.",
          );
          setLoading(false);
        }
      });
  }, [openThread, router]);

  async function send(formData: FormData) {
    if (!selected) return;
    const body = String(formData.get("body") ?? "").trim();
    if (!body) return;
    try {
      const result = await postJson<{ message: Message }>(
        `/internal/chat/threads/${encodeURIComponent(selected.id)}/messages`,
        { body },
      );
      setMessages((current) => [...current, result.message]);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Message could not be sent.",
      );
    }
  }

  if (loading)
    return <div className="h-96 animate-pulse rounded-3xl bg-white" />;
  if (!threads.length)
    return (
      <EmptyState
        title="No conversations yet"
        message="Chat opens for paid stay bookings, keeping guest and host contact details private until payment."
        actionHref="/trips"
        actionLabel="View trips"
      />
    );
  return (
    <div className="grid min-h-[36rem] overflow-hidden rounded-3xl border border-line bg-white lg:grid-cols-[20rem_1fr]">
      <aside className="border-b border-line lg:border-b-0 lg:border-r">
        <div className="border-b border-line p-5">
          <h2 className="font-semibold">Conversations</h2>
        </div>
        {threads.map((thread) => (
          <button
            className={`block w-full border-b border-line p-5 text-left transition hover:bg-canvas ${selected?.id === thread.id ? "bg-brand-soft/60" : ""}`}
            key={thread.id}
            onClick={() => void openThread(thread)}
            type="button"
          >
            <p className="font-semibold">{thread.contact.name}</p>
            <p className="mt-1 truncate text-sm text-muted">
              {thread.listing?.title ?? thread.bookingCode}
            </p>
            {thread.lastMessage ? (
              <p className="mt-2 truncate text-xs text-muted">
                {thread.lastMessage.body}
              </p>
            ) : null}
          </button>
        ))}
      </aside>
      <section className="flex min-h-[32rem] flex-col">
        {selected ? (
          <>
            <header className="border-b border-line p-5">
              <h2 className="font-semibold">
                {selected.contact.name}
                {selected.contact.verified ? (
                  <span className="ml-2 text-xs text-brand">Verified</span>
                ) : null}
              </h2>
              <p className="mt-1 text-xs text-muted">
                {selected.contact.email}
                {selected.contact.phone ? ` · ${selected.contact.phone}` : ""}
              </p>
            </header>
            <div className="flex-1 space-y-3 overflow-y-auto p-5">
              {messages.map((message) => (
                <div
                  className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-6 ${message.mine ? "ml-auto bg-brand text-white" : "bg-canvas text-ink"}`}
                  key={message.id}
                >
                  {message.body}
                </div>
              ))}
              {error ? (
                <p className="text-sm text-red-700" role="alert">
                  {error}
                </p>
              ) : null}
            </div>
            <form action={send} className="flex gap-2 border-t border-line p-4">
              <input
                className="min-w-0 flex-1 rounded-xl border border-line px-4 py-3 text-sm"
                maxLength={2000}
                name="body"
                placeholder="Write a message"
                required
              />
              <button
                className="rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-white"
                type="submit"
              >
                Send
              </button>
            </form>
          </>
        ) : null}
      </section>
    </div>
  );
}
