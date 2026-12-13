"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ChatCircle, Check, DotsThree, MagnifyingGlass, PencilSimple, Plus, Trash, X } from "@phosphor-icons/react";
import { api } from "@/lib/api";
import { useWorkspace } from "@/lib/workspace";

type Conv = { id: string; title: string; updatedAt: string };
type RowAction = { id: string; mode: "options" | "rename" | "delete" };

const day = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000;
const timeLabel = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
const dateLabel = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });
const monthLabel = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" });
const fullDateLabel = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
const searchable = (value: string) => value.normalize("NFKD").replace(/\p{M}/gu, "").toLocaleLowerCase();
const stamp = (value: string) => Date.parse(value) || 0;

function byDate(items: Conv[]) {
  const today = day(new Date());
  const buckets = new Map<string, { key: string; label: string; rows: { chat: Conv; label: string; fullDate?: string }[] }>();
  for (const chat of items) {
    const when = new Date(chat.updatedAt);
    const valid = Number.isFinite(when.getTime());
    const age = today - day(when);
    const key = !valid ? "unknown" : age === 0 ? "today" : age === 1 ? "yesterday" : age > 1 && age <= 7 ? "week" : `${when.getFullYear()}-${when.getMonth()}`;
    const label = !valid ? "Earlier" : age === 0 ? "Today" : age === 1 ? "Yesterday" : age > 1 && age <= 7 ? "Previous 7 days" : monthLabel.format(when);
    const bucket = buckets.get(key) ?? { key, label, rows: [] };
    bucket.rows.push({
      chat,
      label: valid ? (age === 0 || age === 1 ? timeLabel.format(when) : dateLabel.format(when)) : "",
      fullDate: valid ? fullDateLabel.format(when) : undefined,
    });
    buckets.set(key, bucket);
  }
  return [...buckets.values()];
}

export function ConversationList({ activeId, onOpen, onNew, onDeleted, refreshKey, editable = true, creating = false }: {
  activeId: string | null;
  onOpen: (id: string) => void;
  onNew: () => void;
  onDeleted: (id: string, rest: Conv[]) => void;
  refreshKey: number;
  editable?: boolean;
  creating?: boolean;
}) {
  const { wsPath } = useWorkspace();
  const id = useId();
  const list = useRef<HTMLElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const options = useRef(new Map<string, HTMLButtonElement>());
  const openers = useRef(new Map<string, HTMLButtonElement>());
  const firstAction = useRef<HTMLButtonElement>(null);
  const keepAction = useRef<HTMLButtonElement>(null);
  const [items, setItems] = useState<Conv[] | null>(null);
  const [query, setQuery] = useState("");
  const [action, setAction] = useState<RowAction | null>(null);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [fetchError, setFetchError] = useState("");
  const [mutationError, setMutationError] = useState("");
  const [retry, setRetry] = useState(0);
  const path = wsPath("/conversations");
  const sorted = [...(items ?? [])].sort((a, b) => stamp(b.updatedAt) - stamp(a.updatedAt));
  const words = searchable(query).trim().split(/\s+/u).filter(Boolean);
  const filtered = sorted.filter((chat) => words.every(word => searchable(chat.title).includes(word)));
  const groups = byDate(filtered);

  useEffect(() => {
    let current = true;
    api<{ conversations: Conv[] }>(path).then(
      (r) => { if (current) { setItems(r.conversations); setFetchError(""); } },
      (e) => { if (current) setFetchError((e as Error).message || "Couldn’t load chats."); },
    );
    return () => { current = false; };
  }, [path, refreshKey, retry]);

  useEffect(() => {
    if (action?.mode !== "options") return;
    const openId = action.id;
    function dismiss(event: PointerEvent) {
      if (event.target instanceof Element && event.target.closest("[data-chat-id]")?.getAttribute("data-chat-id") === openId) return;
      setAction(current => current?.mode === "options" && current.id === openId ? null : current);
    }
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [action]);

  function resetAction() {
    setAction(null);
    setMutationError("");
  }

  function closeAction(chatId: string) {
    resetAction();
    requestAnimationFrame(() => (options.current.get(chatId) ?? search.current ??
      list.current?.querySelector<HTMLButtonElement>(".new-chat-button"))?.focus());
  }

  function changeQuery(value: string) {
    setQuery(value);
    if (!busy) resetAction();
  }

  function showAction(chatId: string, mode: RowAction["mode"]) {
    if (busy) return;
    setMutationError("");
    setAction({ id: chatId, mode });
    if (mode !== "rename") requestAnimationFrame(() => (mode === "options" ? firstAction.current : keepAction.current)?.focus());
  }

  async function rename(chat: Conv) {
    const cleaned = title.trim();
    if (!cleaned || busy) return;
    if (cleaned === chat.title) { closeAction(chat.id); return; }
    setBusy(true);
    setMutationError("");
    try {
      await api(`${path}/${chat.id}`, { method: "PATCH", body: { title: cleaned } });
      setItems(all => all?.map(x => x.id === chat.id ? { ...x, title: cleaned } : x) ?? []);
      closeAction(chat.id);
    } catch (error) { setMutationError((error as Error).message || "Couldn’t rename this chat."); }
    finally { setBusy(false); }
  }

  async function remove(chat: Conv) {
    if (busy) return;
    setBusy(true);
    setMutationError("");
    const here = filtered.findIndex(item => item.id === chat.id);
    const neighbor = filtered[here + 1] ?? filtered[here - 1];
    try {
      await api(`${path}/${chat.id}`, { method: "DELETE" });
      const rest = sorted.filter(x => x.id !== chat.id);
      setItems(rest);
      resetAction();
      onDeleted(chat.id, rest);
      requestAnimationFrame(() => {
        const target = (chat.id === activeId ? list.current?.querySelector<HTMLButtonElement>(".conversation-open[aria-current]") : undefined)
          ?? (neighbor && openers.current.get(neighbor.id))
          ?? search.current
          ?? list.current?.querySelector<HTMLButtonElement>(".conversation-open, .new-chat-button");
        target?.focus();
      });
    } catch (error) { setMutationError((error as Error).message || "Couldn’t delete this chat."); }
    finally { setBusy(false); }
  }

  return (
    <nav ref={list} aria-label="Conversations" className="conversation-list"
      onKeyDown={event => {
        if (event.key !== "Escape" || !action) return;
        event.preventDefault();
        event.stopPropagation();
        if (!busy) closeAction(action.id);
      }}>
      <div className="conversation-toolbar">
        <div className="conversation-summary">
          <h2 className="conversation-heading">Recent chats</h2>
          {items && items.length > 0 && <span className="conversation-tally" aria-label={`${items.length} chats`}>{items.length}</span>}
        </div>
        {editable && <button type="button" onClick={() => { changeQuery(""); onNew(); }} disabled={creating || busy} className="new-chat-button">
          <Plus size={16} weight="bold" aria-hidden="true" /><span>{creating ? "Opening chat…" : "New chat"}</span>
        </button>}
        {items && items.length > 0 && <div className="conversation-search">
          <MagnifyingGlass size={16} aria-hidden="true" />
          <input ref={search} type="search" aria-label="Search chats" placeholder="Search chats" value={query} disabled={busy}
            onChange={event => changeQuery(event.target.value)}
            onKeyDown={event => {
              if (event.key !== "Escape" || !query) return;
              event.preventDefault();
              event.stopPropagation();
              changeQuery("");
            }} />
          {query && <button type="button" aria-label="Clear search" className="conversation-clear" disabled={busy}
            onClick={() => { changeQuery(""); search.current?.focus(); }}><X size={15} aria-hidden="true" /></button>}
        </div>}
      </div>
      <div className="conversation-items">
        {fetchError && <div role="alert" className="conversation-error">
          <span>{fetchError}</span><button type="button" onClick={() => { setFetchError(""); setRetry(n => n + 1); }}>Try again</button>
        </div>}
        {items === null && !fetchError && <div className="conversation-loading" role="status" aria-label="Loading chats">
          <span aria-hidden="true"/><span aria-hidden="true"/><span aria-hidden="true"/>
        </div>}
        {items?.length === 0 && !fetchError && <div className="conversation-empty" role="status">
          <span className="conversation-empty-icon"><ChatCircle size={19} aria-hidden="true" /></span>
          <b>No chats yet</b><p>{editable ? "Start a chat to find it here later." : "Your chats will appear here."}</p>
        </div>}
        {!!items?.length && words.length > 0 && <div className="conversation-search-result" role="status">
          {filtered.length ? `${filtered.length} ${filtered.length === 1 ? "result" : "results"}` : "No chats match your search."}
        </div>}
        {groups.map(group => (
          <section className="conversation-group" key={group.key} aria-labelledby={`${id}-${group.key}`}>
            <h3 id={`${id}-${group.key}`}>{group.label}</h3>
            <ul>
              {group.rows.map(({ chat, label, fullDate }) => {
                const selected = chat.id === activeId;
                const state = action?.id === chat.id ? action.mode : undefined;
                const panel = `${id}-${chat.id}-actions`;
                const dateId = `${id}-${chat.id}-date`;
                return (
                  <li key={chat.id} data-chat-id={chat.id}>
                    {state === "rename" ? (
                      <form className="conversation-rename" onSubmit={event => { event.preventDefault(); void rename(chat); }}>
                        <input autoFocus aria-label="Chat name" value={title} maxLength={60} onChange={event => setTitle(event.target.value)} />
                        <button type="submit" disabled={busy || !title.trim()} aria-label="Save chat name"><Check size={16} aria-hidden="true" /></button>
                        <button type="button" disabled={busy} onClick={() => closeAction(chat.id)} aria-label="Cancel rename"><X size={16} aria-hidden="true" /></button>
                      </form>
                    ) : (
                      <div className="conversation-row" data-active={selected}>
                        <button type="button" ref={node => { if (node) openers.current.set(chat.id, node); else openers.current.delete(chat.id); }}
                          disabled={busy} onClick={() => { resetAction(); onOpen(chat.id); }} aria-current={selected ? "page" : undefined}
                          aria-label={chat.title} aria-describedby={fullDate ? dateId : undefined} className="conversation-open" title={chat.title}>
                          <span className="conversation-row-icon"><ChatCircle size={14} weight={selected ? "fill" : "regular"} aria-hidden="true" /></span>
                          <span className="conversation-text">
                            <span className="conversation-title">{chat.title}</span>
                            {fullDate && <time id={dateId} aria-label={fullDate} dateTime={chat.updatedAt}>{label}</time>}
                          </span>
                        </button>
                        {editable && <button type="button" ref={node => { if (node) options.current.set(chat.id, node); else options.current.delete(chat.id); }}
                          disabled={busy} onClick={() => state ? closeAction(chat.id) : showAction(chat.id, "options")}
                          aria-expanded={state === "options" || state === "delete"} aria-controls={state ? panel : undefined}
                          aria-label={`Options for ${chat.title}`} className="conversation-options"><DotsThree size={20} weight="bold" aria-hidden="true" /></button>}
                      </div>
                    )}
                    {state === "options" && <div id={panel} className="conversation-actions" role="group" aria-label={`Actions for ${chat.title}`}>
                      <button type="button" ref={firstAction} onClick={() => { setTitle(chat.title); showAction(chat.id, "rename"); }}><PencilSimple size={14} aria-hidden="true" />Rename</button>
                      <button type="button" onClick={() => showAction(chat.id, "delete")}><Trash size={14} aria-hidden="true" />Delete</button>
                    </div>}
                    {state === "delete" && <div id={panel} className="conversation-confirm" role="group" aria-label={`Delete ${chat.title}`}>
                      <p>Delete this chat? This can’t be undone.</p>
                      <div><button type="button" ref={keepAction} disabled={busy} onClick={() => closeAction(chat.id)}>Keep chat</button>
                        <button type="button" disabled={busy} onClick={() => void remove(chat)}>{busy ? "Deleting…" : "Delete chat"}</button></div>
                    </div>}
                    {state && mutationError && <p role="alert" className="conversation-error">{mutationError}</p>}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </nav>
  );
}
