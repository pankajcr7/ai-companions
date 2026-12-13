"use client";

import Link from "next/link";
import { ArrowUpRight, ChatCircle, PaperPlaneTilt } from "@phosphor-icons/react";
import { hopCompanion } from "@/components/landing/companion-hop";
import { canGiveTask, roleLabel, type TeamStatus } from "@/lib/team";
import type { Agent, Role } from "@/lib/types";
import { CompanionAvatar } from "../CompanionAvatar";
import { StatusPill } from "./CompanionPage";

export function TeamCard({ agent, status, base, role, onSetUp, still = false }: { agent: Agent; status: TeamStatus; base: string; role: Role; onSetUp: () => void; still?: boolean }) {
  const page = `${base}/team/${agent.id}`;
  return (
    <article aria-label={agent.name} className="td-card" data-lead={agent.isHead}>
      <div className="td-portrait-stage"
        onPointerEnter={(event) => {
          if (!still && (event.pointerType === "mouse" || event.pointerType === "pen")) {
            hopCompanion(event.currentTarget, 1, true);
          }
        }}>
        <span className="td-portrait-kind">{agent.kind === "ai" ? "AI companion" : "Teammate"}</span>
        <div className="td-portrait" data-companion-hop><CompanionAvatar identity={agent.id} look={agent.appearance} agent={agent} size={144} framed={false} /></div>
      </div>
      <div className="td-card-body">
        <div className="td-card-title">
          <div>
            <h4><Link href={page}>{agent.name}<ArrowUpRight size={15} aria-hidden="true" /></Link></h4>
            <p>{roleLabel(agent)}</p>
          </div>
          <StatusPill status={status} />
        </div>
        {agent.isHead && <p className="td-lead-copy">Your point of contact for planning work and bringing in the right teammates.</p>}
        <div className="td-card-actions">
          {status.kind === "setup" && role !== "viewer" ? (
            <button onClick={onSetUp} className="td-chat-action">Set up <ArrowUpRight size={14} aria-hidden="true" /></button>
          ) : (
            <Link href={page} aria-label={status.kind === "former" ? `View ${agent.name}` : `Chat with ${agent.name}`} className="td-chat-action">
              <ChatCircle size={15} aria-hidden="true" />{status.kind === "former" ? "View profile" : "Chat"}
            </Link>
          )}
          {canGiveTask(role, agent) && status.kind !== "setup" && (
            <Link href={`${base}?ask=${encodeURIComponent(`@${agent.name} `)}`} className="td-task-action"><PaperPlaneTilt size={14} aria-hidden="true" />Give a task</Link>
          )}
        </div>
      </div>
    </article>
  );
}
