"use client";

import { Brain, Check, FileCode, FileText, FolderSimple, Globe, ImageSquare, MagnifyingGlass, PencilLine, Pulse, WarningCircle } from "@phosphor-icons/react";
import { WorkingIndicator } from "./WorkingIndicator";
import "./chat-agent-results.css";

type Use = { name: string; label: string };

const tools = {
  read_file: ["Reading a file", "Read file", FileText],
  list_files: ["Looking through files", "Looked through files", FolderSimple],
  read_attachment: ["Reading an attachment", "Read attachment", FileText],
  list_attachments: ["Checking attachments", "Checked attachments", FolderSimple],
  search: ["Searching", "Searched", MagnifyingGlass],
  web_search: ["Searching the web", "Searched the web", Globe],
  open_url: ["Opening a page", "Opened a page", Globe],
  write_file: ["Writing a file", "Wrote file", FileCode],
  generate_image: ["Making an image", "Made image", ImageSquare],
  look_at_website: ["Checking a website", "Checked website", Globe],
  study_website: ["Studying a website", "Studied website", Globe],
} as const;

export function toolStep(name: string) {
  return Object.hasOwn(tools, name) ? tools[name as keyof typeof tools] : ["Using a tool", name.replace(/_/g, " "), Pulse] as const;
}

export function AgentReplyStatus({ name, writing, uses = [] }: { name: string; writing?: boolean; uses?: Use[] }) {
  const latest = uses.at(-1);
  const [current] = latest ? toolStep(latest.name) : [""];
  const status = writing ? `${name} is writing` : latest ? `${name} is ${current.toLowerCase()}` : `${name} is thinking`;
  const Icon = writing ? PencilLine : Brain;
  const before = Math.max(0, uses.length - 3);
  return <section className="ar-reply-status" aria-label="Live companion activity">
    <div className="ar-reply-head">
      <span className="ar-symbol"><Icon size={18} aria-hidden="true" /></span>
      <div><span className="ar-kicker">LIVE ACTIVITY</span><p key={status}>{status}</p></div>
      <span className="ar-reply-pulse"><WorkingIndicator /></span>
    </div>
    {uses.length > 0 && <ol className="ar-steps" aria-label="Recent activity" start={before + 1}>
      {uses.slice(before).map((use, index) => {
        const isLatest = !writing && index + before === uses.length - 1;
        const [verb, , StepIcon] = toolStep(use.name);
        return <li key={index + before} data-current={isLatest || undefined}>
          <span className="ar-step-icon"><StepIcon size={14} aria-hidden="true" /></span>
          <span><strong>{verb}</strong>{use.label && <small>{use.label}</small>}</span>
          {isLatest && <span className="ar-step-status">Latest</span>}
        </li>;
      })}
    </ol>}
  </section>;
}

export function ToolStepResult({ ok }: { ok: boolean }) {
  return <span className="ar-step-status" data-result={ok ? "success" : "failure"}>
    {ok ? <Check size={13} weight="bold" aria-hidden="true" /> : <WarningCircle size={14} aria-hidden="true" />}
    {ok ? "Finished" : "Didn’t finish"}
  </span>;
}
