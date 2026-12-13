"use client";

import { shadeColor } from "@/lib/companion-look";
import { companionPortrait, type PortraitAgent } from "@/lib/companion-portraits";
import type { Appearance } from "@/lib/types";

type FigureProps = {
  look: Appearance;
  identity?: string;
  working?: boolean;
  agent?: PortraitAgent;
  framed?: boolean;
};

function AvatarPlate({ look, human = false }: { look: Appearance; human?: boolean }) {
  const width = look.head === "tall" ? 57 : 69;
  const height = 67;
  const fill = shadeColor(look.color, human ? "#252528" : "#fcfcfb", human ? .71 : .78);
  const stroke = human ? "none" : shadeColor(look.color, "#9b9b9b", .44);
  return (
    <g aria-hidden="true" data-avatar-frame="">
      <rect x={-width / 2} y={-height / 2} width={width} height={height}
        rx={look.head === "round" ? 28 : 14} fill={fill} stroke={stroke} strokeOpacity={.42} strokeWidth={1.1} />
      {look.style === "orb" && <rect x={5 - width / 2} y={5 - height / 2} width={width - 10} height={height - 10}
        rx={look.head === "round" ? 23 : 9} fill="none" stroke={human ? "white" : stroke} strokeOpacity={.54} strokeWidth={1.25} />}
    </g>
  );
}

/** Plush and human badges share one coordinate system across workspace surfaces and both Office maps. */
export function CompanionFigure({ look, identity = "", working = false, agent, framed = false }: FigureProps) {
  if (agent?.kind === "human") {
    const initials = agent.name.trim().split(/\s+/).slice(0, 2).map(word => Array.from(word)[0] ?? "").join("").toUpperCase();
    return <g className="companion-figure" data-working={working} data-companion-render="human" aria-hidden="true">
      <AvatarPlate look={look} human />
      {initials
        ? <text x={0} y={8} fill="white" textAnchor="middle" fontFamily="system-ui, sans-serif" fontWeight={650} fontSize={initials.length > 2 ? 19 : 24}>{initials}</text>
        : <g fill="white"><circle cy={-8} r={8} /><path d="M-17 15a17 17 0 0 1 34 0Z" /></g>}
    </g>;
  }
  return <g className="companion-figure" data-working={working} data-companion-render="plush">
    {framed && <AvatarPlate look={look} />}
    <image href={companionPortrait(look, agent, identity)} x={-41} y={-43} width={82} height={82} aria-hidden="true" />
  </g>;
}

export function CompanionAvatar({ look, identity, size = 64, label, agent, framed = true }: {
  look: Appearance; identity?: string; size?: number; label?: string; agent?: PortraitAgent; framed?: boolean;
}) {
  return <svg viewBox="-42 -46 84 88" width={size} height={size} className="companion-avatar"
    role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
    <CompanionFigure look={look} identity={identity} agent={agent} framed={framed} />
  </svg>;
}
