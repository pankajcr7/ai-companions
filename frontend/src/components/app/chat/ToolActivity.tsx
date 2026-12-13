"use client";

import { useId, useState } from "react";
import { CaretDown, CaretUp, ListChecks } from "@phosphor-icons/react";
import { activitySummary, type ToolUseDTO } from "@/lib/activity";
import { ToolStepResult, toolStep } from "./AgentReplyStatus";

/** "Read 3 files · Searched 1 time", opening into each step. */
export function ToolActivity({ uses, suggestions = 0 }: { uses: ToolUseDTO[]; suggestions?: number }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const successes = uses.filter(use => use.ok);
  const unfinished = uses.length - successes.length;
  const completed = activitySummary(successes, suggestions) || (successes.length ? `${successes.length} ${successes.length === 1 ? "tool step" : "tool steps"}` : "");
  const summary = [completed, unfinished ? `${unfinished} unfinished ${unfinished === 1 ? "step" : "steps"}` : ""].filter(Boolean).join(" · ");
  if (!summary) return null;
  const heading = <><span className="ar-symbol"><ListChecks size={16} aria-hidden="true" /></span><span><span className="ar-kicker">ACTIVITY LOG</span><strong>{summary}</strong></span></>;
  return (
    <div className="ar-toolbox">
      {uses.length ? <button type="button" onClick={() => setOpen((o) => !o)} aria-label={summary} aria-expanded={open} aria-controls={open ? id : undefined} className="ar-tool-bar">{heading}{open ? <CaretUp size={16} aria-hidden="true" /> : <CaretDown size={16} aria-hidden="true" />}</button> : <div className="ar-tool-bar">{heading}</div>}
      {open && uses.length > 0 && (
        <ol className="ar-steps" id={id} aria-label="Tool activity">
          {uses.map((use, i) => {
            const [running, finished, Icon] = toolStep(use.name);
            return <li key={i}>
              <span className="ar-step-icon"><Icon size={14} aria-hidden="true" /></span>
              <span><strong>{use.ok ? finished : running}</strong>{use.label && <small>{use.label}</small>}</span>
              <ToolStepResult ok={use.ok} />
            </li>;
          })}
        </ol>
      )}
    </div>
  );
}
