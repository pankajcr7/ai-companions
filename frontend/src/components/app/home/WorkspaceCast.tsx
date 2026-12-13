"use client";

import Image from "next/image";
import type { Agent } from "@/lib/types";
import { hopCompanion } from "@/components/landing/companion-hop";
import { CompanionAvatar } from "../CompanionAvatar";

export function WorkspaceCast({ agents, still }: { agents: Agent[]; still: boolean }) {
  if (!agents.length) return null;
  // The workspace's actual lead stays in the middle; don't add any marketing-only personas.
  const teammates = agents.filter((agent) => !agent.isHead);
  const lead = agents.find((agent) => agent.isHead);
  const middle = Math.ceil(teammates.length / 2);
  const lineup = lead ? [...teammates.slice(0, middle), lead, ...teammates.slice(middle)] : teammates;

  return (
    <div className="workspace-cast" data-cast-size={lineup.length} aria-hidden="true">
      <div className="workspace-cast-line">
        {lineup.map((agent, i) => (
          <div key={agent.id} className="workspace-cast-puppet" data-lead={agent.isHead}
            onPointerEnter={(event) => {
              if (!still && (event.pointerType === "mouse" || event.pointerType === "pen")) {
                hopCompanion(event.currentTarget, i % 2 ? 1 : -1, true);
              }
            }}>
            <span data-companion-hop><CompanionAvatar agent={agent} look={agent.appearance} identity={agent.id} size={128} framed={false} /></span>
          </div>
        ))}
      </div>
      <Image className="workspace-cast-branch" src="/hero-companions/benefits-bough-small.webp" width={840} height={115} alt="" unoptimized />
    </div>
  );
}
