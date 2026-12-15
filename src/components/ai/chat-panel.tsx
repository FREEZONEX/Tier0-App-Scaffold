"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { useState, type ReactNode } from "react";
import { ChatAvatar } from "@/components/ui/chat-avatar";
import { ChatComposer } from "@/components/ui/chat-composer";
import { ChatMessage } from "@/components/ui/chat-message";
import { ChatThread } from "@/components/ui/chat-thread";
import { StreamText } from "@/components/ui/stream-text";
import { apiUrl, cn } from "@/lib/utils";

/**
 * ChatPanel — streamed AI chat against the App's own `/api/ai/chat` route.
 *
 * Not mounted anywhere by default: place it on a page when the user asks for
 * an AI feature. The browser only talks to the App's route; the route
 * authenticates the visitor and calls the workspace LLM on the server
 * (`src/services/ai/chat.ts`). `useChat` sends one POST per turn and does not
 * resume a reply after a reload; the conversation lives in the page only.
 */
export interface ChatPanelLabels {
  placeholder: string;
  send: string;
  stop: string;
  empty: string;
  you: string;
  assistant: string;
  usedTool: string;
  failed: string;
}

export interface ChatPanelProps {
  labels?: Partial<ChatPanelLabels>;
  /** Optional app-provided evidence or actions for a completed reply. */
  renderExtra?: (message: UIMessage) => ReactNode;
  className?: string;
}

const DEFAULT_LABELS: ChatPanelLabels = {
  placeholder: "Ask a question",
  send: "Send",
  stop: "Stop",
  empty: "Ask the assistant about this application.",
  you: "You",
  assistant: "Assistant",
  usedTool: "Used",
  failed: "The assistant could not answer. Try again.",
};

function toolName(part: UIMessage["parts"][number]): string | null {
  if (part.type === "dynamic-tool") return part.toolName;
  return part.type.startsWith("tool-") ? part.type.slice("tool-".length) : null;
}

export function ChatPanel({ labels, className, renderExtra }: ChatPanelProps) {
  const text = { ...DEFAULT_LABELS, ...labels };
  const [input, setInput] = useState("");
  const [transport] = useState(() => new DefaultChatTransport({ api: apiUrl("/api/ai/chat") }));
  const { messages, sendMessage, status, stop, error } = useChat({
    transport,
    onError: (failure) => console.error("[ai/chat] request failed:", failure),
  });
  const busy = status === "submitted" || status === "streaming";

  function submit(prompt: string) {
    if (!prompt || busy) return;
    setInput("");
    void sendMessage({ text: prompt });
  }

  return (
    <section
      className={cn(
        "flex min-h-0 min-w-0 flex-col rounded-[4px] border border-border bg-card shadow-card",
        className,
      )}
    >
      <ChatThread
        className="min-h-40"
        empty={
          <div className="flex max-w-sm flex-col items-center gap-2 text-center text-sm text-muted-foreground">
            <ChatAvatar size={28} />
            <p>{text.empty}</p>
          </div>
        }
      >
        {messages.map((message, position) => {
          const user = message.role === "user";
          const last = position === messages.length - 1;
          const writing = busy && last && !user;
          return (
            <ChatMessage
              key={message.id}
              role={user ? "user" : "assistant"}
              name={user ? text.you : text.assistant}
              extra={
                message.role === "assistant" && !writing && !(error && last) ? renderExtra?.(message) : null
              }
            >
              {message.parts.map((part, index) => {
                if (part.type === "text") {
                  return user ? (
                    <span key={index}>{part.text}</span>
                  ) : (
                    <StreamText
                      key={index}
                      text={part.text}
                      streaming={writing && index === message.parts.length - 1}
                    />
                  );
                }
                const name = toolName(part);
                return name ? (
                  <p key={index} className="my-1 text-xs text-muted-foreground [overflow-wrap:anywhere]">
                    {text.usedTool} {name}
                  </p>
                ) : null;
              })}
            </ChatMessage>
          );
        })}
        {busy && messages.at(-1)?.role !== "assistant" && (
          <ChatMessage role="assistant" name={text.assistant}>
            <StreamText text="" streaming />
          </ChatMessage>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {text.failed}
          </p>
        )}
      </ChatThread>
      <ChatComposer
        value={input}
        onChange={setInput}
        onSubmit={submit}
        streaming={busy}
        onStop={() => void stop()}
        maxLength={null}
        placeholder={text.placeholder}
        inputLabel={text.placeholder}
        submitLabel={text.send}
        stopLabel={text.stop}
      />
    </section>
  );
}
