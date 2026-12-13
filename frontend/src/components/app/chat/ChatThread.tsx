"use client";

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ArrowUpRight, ChatCircle, Stop } from "@phosphor-icons/react";
import { api } from "@/lib/api";
import { filesFromClipboard } from "@/lib/attachments";
import { replyArrived } from "@/lib/chat";
import { readEvents } from "@/lib/sse";
import { splitSuggestion, visibleWhileStreaming, type HireSuggestion } from "@/lib/suggest";
import { CHATGPT_USAGE_URL, type ChatMessageDTO } from "@/lib/types";
import { CopyButton } from "./CopyButton";
import { AttachButton, AttachmentChips, useAttachments } from "./AttachmentPicker";
import { AttachmentList } from "./AttachmentList";
import { ChatEditCard } from "./ChatEditCard";
import { RichText } from "./RichText";
import { SuggestionCard } from "./SuggestionCard";
import { ToolActivity } from "./ToolActivity";
import { AgentReplyStatus } from "./AgentReplyStatus";
import "./chat-composer.css";
import "./chat-transcript.css";

type Pending = { sent: string; text: string; stopped?: boolean; settled?: boolean; error?: { code: string; message: string }; activity?: { name: string; label: string }[] };

/** A streaming chat against any endpoint that speaks the start/delta/error/done SSE protocol. */
export function ChatThread({ welcome, composerTools, disabledHint, attachmentsPath, initialDraft, draftRequest, path, name, inputLabel, logLabel, placeholder, emptyText, canSend, usageLink, footer, command, onCommandSent, onThinking, suggestions, postPath, extraBody, examples, renderExtra, goalStop, fill, hideMeta, avatar, teamWorking }: {
  path: string;
  name: string;
  avatar?: ReactNode;
  teamWorking?: boolean;
  inputLabel: string;
  logLabel: string;
  placeholder: string;
  emptyText: string;
  canSend: boolean;
  usageLink?: boolean;
  footer?: ReactNode;
  command?: string;
  onCommandSent?: () => void;
  onThinking?: (busy: boolean) => void;
  /** When set, Nova's suggest blocks become cards that plan work or add companions. */
  suggestions?: { onPlan?: (goal: string, newProject: boolean, messageId: string) => Promise<void>; onHire?: (hire: HireSuggestion) => void };
  /** Where messages are sent, when it differs from where history loads. */
  postPath?: string;
  extraBody?: () => Record<string, unknown>;
  /** Example requests shown in an empty chat; clicking one fills the input. */
  examples?: (string | { title: string; prompt: string; icon?: ReactNode })[];
  welcome?: { avatar?: ReactNode; scene?: ReactNode; greeting: string; title: string; description: string };
  composerTools?: ReactNode;
  disabledHint?: string;
  /** Extra content under a message, such as the goal it started. */
  renderExtra?: (m: ChatMessageDTO) => ReactNode;
  /** While the team works, Send becomes this Stop button. */
  goalStop?: { label: string; onClick: () => void } | null;
  /** Text already in the input when the chat opens (e.g. "@Lina " from the Team page). */
  initialDraft?: string;
  /** Fill the composer from a result action, leaving the user in control of sending. */
  draftRequest?: { text: string } | null;
  /** Upload URL for chat attachments; when set, files can be attached, pasted or dropped. */
  attachmentsPath?: string;
  /** Fill the available height (full-page chat) instead of a fixed-height panel. */
  fill?: boolean;
  /** Hide the model name and token counts (the home chat is for non-technical owners). */
  hideMeta?: boolean;
}) {
  const inputId = useId();
  const input = useRef<HTMLTextAreaElement>(null);
  const [messages, setMessages] = useState<ChatMessageDTO[] | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState(draftRequest?.text ?? initialDraft ?? "");
  const [appliedDraft, setAppliedDraft] = useState(draftRequest);
  if (draftRequest && draftRequest !== appliedDraft) { setAppliedDraft(draftRequest); setDraft(draftRequest.text); }
  useEffect(() => { if (draftRequest) input.current?.focus(); }, [draftRequest]);
  const att = useAttachments(canSend ? attachmentsPath : undefined);
  const abort = useRef<AbortController | null>(null);
  const log = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const [awayFromLatest, setAwayFromLatest] = useState(false);
  const goToLatest = useCallback(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, []);

  const load = useCallback(() => api<{ messages: ChatMessageDTO[] }>(path).then((r) => setMessages(r.messages)), [path]);
  useEffect(() => {
    load().catch((e) => setError((e as Error).message));
    return () => abort.current?.abort();
  }, [load]);
  // Follow streamed output without dragging readers away from earlier messages.
  useEffect(() => {
    if (following.current) goToLatest();
  }, [messages, pending, goToLatest]);
  // A message from the office command bar is sent once history has loaded.
  useEffect(() => {
    if (!command || pending || messages === null || !canSend) return;
    onCommandSent?.();
    send(command);
  });

  async function send(text = draft) {
    const own = text === draft;
    const files = own ? att.ids : [];
    // Files can be sent on their own; the message then just points at them.
    const message = text.trim() || (files.length ? "(see the attached files)" : "");
    if (!canSend || messages === null || !message || pending || (own && att.uploading)) return;
    if (own) {
      setDraft("");
      att.clear();
    }
    setError("");
    following.current = true;
    setAwayFromLatest(false);
    setPending({ sent: message, text: "" });
    onThinking?.(true);
    const ac = new AbortController();
    abort.current = ac;
    const lastIdBeforeSend = messages?.at(-1)?.id ?? null;
    let stopped = false;
    try {
      const res = await fetch(postPath ?? path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message, ...(files.length ? { attachmentIds: files } : {}), ...(extraBody?.() ?? {}) }), signal: ac.signal });
      if (!res.ok) throw new Error(((await res.json().catch(() => null)) as { error?: { message?: string } } | null)?.error?.message ?? "Couldn't send the message.");
      for await (const ev of readEvents(res)) {
        if (ev.event === "delta") setPending((p) => ({ ...p, sent: message, text: (p?.text ?? "") + (ev.data as { text: string }).text }));
        // A tool event means the text so far was the tool call itself: clear it and show what's happening instead.
        if (ev.event === "reset") setPending((p) => ({ ...p, sent: message, text: "" }));
        if (ev.event === "tool") setPending((p) => ({ ...p, sent: message, text: "", activity: [...(p?.activity ?? []), ev.data as { name: string; label: string }] }));
        if (ev.event === "error") setPending((p) => ({ ...p, sent: message, text: p?.text ?? "", error: ev.data as { code: string; message: string } }));
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") setError((e as Error).message);
      else stopped = true;
    } finally {
      onThinking?.(false);
      abort.current = null;
      setPending((p) => p ? { ...p, settled: true, stopped: p.stopped || stopped } : p);
      if (stopped) {
        // The server saves the stopped reply a moment later; keep it on screen until the saved copy arrives.
        setPending((p) => (p ? { ...p, stopped: true } : p));
        let latest: ChatMessageDTO[] | null = null;
        for (let i = 0; i < 8; i++) {
          const r = await api<{ messages: ChatMessageDTO[] }>(path).catch(() => null);
          if (r) latest = r.messages;
          if (latest && replyArrived(latest, lastIdBeforeSend)) break;
          await new Promise((res) => setTimeout(res, 1000));
        }
        if (latest) setMessages(latest);
      } else {
        await load().catch(() => {});
      }
      setPending(null);
    }
  }

  const empty = messages?.length === 0 && !pending;
  const responding = !!pending && !pending.stopped && !pending.settled && !pending.error && !error;
  const author = (role: "user" | "assistant", date?: string) => (
    <header className="ct-author">
      {role === "assistant" && <span className="ct-author-avatar" aria-hidden="true">{avatar ?? <ChatCircle size={17} />}</span>}
      <span>{role === "assistant" ? name : "You"}</span>
      {date && <time dateTime={date}>{new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(new Date(date))}</time>}
    </header>
  );
  const bubble = (role: "user" | "assistant") => `chat-log-entry chat-message chat-message-${role} ct-message`;
  const starters = examples && (
    <div className={welcome ? "chat-starters" : "flex flex-wrap justify-center gap-2"}>
      {examples.map((example) => {
        const e = typeof example === "string" ? { title: example, prompt: example, icon: null } : example;
        return <button key={e.prompt} type="button" disabled={!canSend} onClick={() => { setDraft(e.prompt); input.current?.focus(); }} className={welcome ? "chat-starter" : "rounded-full border border-line bg-paper px-3 py-1.5 text-sm hover:border-ink"}>{e.icon}<span>{e.title}</span>{welcome && <ArrowUpRight size={14} className="chat-starter-arrow" />}</button>;
      })}
    </div>
  );

  return (
    <div
      className={welcome ? "chat-thread" : fill ? "flex min-h-0 flex-1 flex-col gap-3" : "flex flex-col gap-3"}
      data-empty={empty}
      onDragOver={(e) => attachmentsPath && canSend && e.dataTransfer.types.includes("Files") && e.preventDefault()}
      onDrop={(e) => {
        if (!attachmentsPath || !canSend || !e.dataTransfer.files.length) return;
        e.preventDefault();
        att.add([...e.dataTransfer.files]);
      }}
    >
      <div
        ref={log}
        role="log"
        aria-label={logLabel}
        tabIndex={messages && !empty ? 0 : undefined}
        onScroll={(event) => {
          const node = event.currentTarget;
          const atLatest = node.scrollHeight - node.clientHeight - node.scrollTop < 72;
          following.current = atLatest;
          setAwayFromLatest(!atLatest);
        }}
        className={welcome ? "chat-log ct-log" : fill ? "ct-log flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto" : "ct-log flex max-h-[45dvh] min-h-40 flex-col gap-3 overflow-y-auto lg:max-h-[50dvh]"}
      >
        {messages === null && <div className="h-16 animate-pulse rounded-[12px] bg-bg" aria-busy="true" />}
        {empty && (welcome ? (
          <div className="chat-welcome">
            {welcome.avatar && <div className="chat-welcome-avatar">{welcome.avatar}<span aria-hidden="true" /></div>}
            <p className="chat-welcome-greeting">{welcome.greeting}</p>
            <h1>{welcome.title}</h1>
            <p className="chat-welcome-description">{welcome.description}</p>
            {welcome.scene}
          </div>
        ) : <div className="space-y-3 py-6 text-center"><p className="text-sm text-muted">{emptyText}</p>{starters}</div>)}
        {messages?.map((m) => {
          const { text, suggestion } = suggestions && m.role === "assistant" ? splitSuggestion(m.content) : { text: m.content, suggestion: null };
          return (
            <div key={m.id} className={bubble(m.role)}>
              {author(m.role, m.createdAt)}
              {m.role === "user" ? <p className="ct-prompt">{m.content}</p> : text ? <div className="ct-reply"><RichText text={text} /></div> : m.status !== "complete" ? <span className="italic text-muted">No reply</span> : null}
              <AttachmentList items={m.attachments ?? []} canSave={canSend} />
              {m.role === "assistant" && m.visionFallback && <p className="mt-1.5 text-[11px] text-[#7a5200]">This AI model can&apos;t see images. Choose a vision model (GPT, Claude, Gemini) for {name}.</p>}
              {suggestion && !m.goalId && <SuggestionCard suggestion={suggestion} onPlan={canSend && suggestions?.onPlan ? (goal, newProject) => suggestions.onPlan!(goal, newProject, m.id) : undefined} onHire={canSend ? suggestions?.onHire : undefined} />}
              {m.role === "assistant" && <ToolActivity uses={m.toolUses ?? []} suggestions={m.edits?.length ?? 0} />}
              {m.role === "assistant" && <ChatEditCard edits={m.edits ?? []} canDecide={canSend} onChanged={() => load().catch(() => {})} />}
              {renderExtra?.(m)}
              {m.role === "assistant" && (text || m.status !== "complete" || (!hideMeta && m.model)) && (
                <div className="ct-reply-footer">
                  {m.status === "stopped" && <span className="ct-reply-note">Stopped</span>}
                  {m.status === "error" && <span className="ct-reply-note" data-error="true">{m.errorMessage || "Couldn’t finish the reply."}</span>}
                  {!hideMeta && m.model && <span>{m.model}{m.outputTokens != null ? ` · ${(m.inputTokens ?? 0) + m.outputTokens} tokens` : ""}</span>}
                  {text && <CopyButton text={text} label="Copy message" />}
                </div>
              )}
            {usageLink && m.errorCode === "usage_limit" && (
              <a href={CHATGPT_USAGE_URL} target="_blank" rel="noreferrer" className="mt-2 inline-block rounded-[8px] bg-[#0b0d10] px-3 py-1.5 text-xs font-semibold text-white">Manage usage</a>
            )}
            </div>
          );
        })}
        {pending && <div className={bubble("user")}>{author("user")}<p className="ct-prompt">{pending.sent}</p></div>}
        {pending && (
          <div className={`${bubble("assistant")} chat-live-message`} data-working={responding} aria-live="polite" aria-busy={responding}>
            {author("assistant")}
            {responding && <AgentReplyStatus name={name} writing={!!pending.text} uses={pending.activity} />}
            {pending.text ? <div className="chat-stream-content ct-reply"><RichText text={visibleWhileStreaming(pending.text)} />{responding && <span className="chat-stream-cursor" aria-hidden="true" />}</div> : pending.stopped ? <span className="text-muted">No reply</span> : null}
            {pending.error && <p className="ct-reply-note" data-error="true">{pending.error.message}</p>}
            {pending.stopped && <p className="ct-reply-note">Stopped</p>}
          </div>
        )}
      </div>
      {!empty && awayFromLatest && <button type="button" className="ct-latest" onClick={() => { following.current = true; setAwayFromLatest(false); log.current?.focus({ preventScroll:true }); goToLatest(); }}><ArrowDown size={15} aria-hidden="true" /> Jump to latest</button>}

      {error && <p role="alert" className="text-sm text-[#b42318]">{error}{messages === null && <button onClick={() => load().then(() => setError("")).catch((e) => setError((e as Error).message))} className="ml-2 underline">Try again</button>}</p>}
      {footer}

      {(canSend || welcome) && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
          className="chat-composer cc-composer"
          data-disabled={!canSend}
          data-working={responding || !!goalStop || !!teamWorking}
        >
          <svg className="cc-comet-rail" aria-hidden="true" focusable="false">
            <g className="cc-comet">
              {Array.from({length:7}, (_, i) => <rect key={i} className="cc-comet-path" pathLength={1000} />)}
            </g>
          </svg>
          <label htmlFor={inputId} className="sr-only">{inputLabel}</label>
          <textarea
            ref={input}
            id={inputId}
            disabled={!canSend}
            aria-describedby={welcome ? `${inputId}-hint` : undefined}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onPaste={(e) => {
              const files = attachmentsPath ? filesFromClipboard(e) : [];
              if (!files.length) return;
              e.preventDefault();
              att.add(files);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send();
              }
            }}
            rows={2}
            maxLength={8000}
            placeholder={!canSend && welcome ? "Your first conversation starts here…" : placeholder}
            className="chat-input"
          />
          {canSend && <AttachmentChips items={att.items} onRemove={att.remove} />}
          <div className="chat-composer-toolbar">
            <div className="chat-composer-tools">
              {attachmentsPath && <AttachButton onFiles={att.add} disabled={!canSend || !!pending} label="Attach files" />}
              {composerTools && <fieldset disabled={!canSend}>{composerTools}</fieldset>}
            </div>
            {pending ? (
              <button type="button" disabled={!responding} onClick={() => { setPending((p) => p ? { ...p, stopped: true } : p); onThinking?.(false); abort.current?.abort(); }} className="chat-send chat-stop"><Stop size={16} weight="fill" aria-hidden="true" />Stop</button>
            ) : goalStop ? (
              <button type="button" onClick={goalStop.onClick} className="chat-send chat-stop"><Stop size={16} weight="fill" aria-hidden="true" />{goalStop.label}</button>
            ) : (
              <button type="submit" disabled={!canSend || messages === null || (!draft.trim() && !att.ids.length) || att.uploading} className="chat-send">Send<ArrowUp size={17} weight="bold" aria-hidden="true" /></button>
            )}
          </div>
        </form>
      )}
      {welcome && <p id={`${inputId}-hint`} className="chat-composer-hint">{!canSend ? disabledHint : empty ? "Just describe your idea. You’ll approve the plan before your team gets to work." : "Enter to send · Shift + Enter for a new line"}</p>}
      {welcome && empty && <div className="chat-starter-section"><p>Not sure where to start?</p>{starters}</div>}
      {canSend && messages && messages.length > 0 && !pending && (
        <details className={welcome ? "chat-more-options" : "text-xs text-muted"}><summary>Chat options</summary>
        <button
          onClick={async () => {
            if (!confirm(`Clear this chat with ${name}?`)) return;
            await api(path, { method: "DELETE" }).catch((e) => setError((e as Error).message));
            await load();
          }}
          className="self-start text-xs text-muted underline"
        >
          Clear chat
        </button>
        </details>
      )}
    </div>
  );
}
