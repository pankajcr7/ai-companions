"use client";

import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { Buildings, ChatCircle, MagnifyingGlass, Plus, SquaresFour, X } from "@phosphor-icons/react";
import { groupTeam, roleLabel, statusText, teamStatus, workingTasks } from "@/lib/team";
import { canAdmin, canEdit } from "@/lib/types";
import { useWorkspace } from "@/lib/workspace";
import { CompanionAvatar } from "../CompanionAvatar";
import { CompanionForm } from "../CompanionForm";
import { OfficeMap } from "../office/Office";
import { OrganizeDialog } from "./OrganizeDialog";
import { TeamCard } from "./TeamCard";
import { useActiveWork } from "./useActiveWork";
import { WorkspaceCast } from "../home/WorkspaceCast";
import "./team-directory.css";

const VIEW_KEY = "team-view-v3";
const subscribeStorage = (cb: () => void) => {
  window.addEventListener("storage", cb);
  return () => window.removeEventListener("storage", cb);
};
const readView = () => {
  try {
    return localStorage.getItem(VIEW_KEY);
  } catch {
    return null;
  }
};

/** The directory is the default; the saved Office layout is still one click away. */
export function TeamPage() {
  const { snapshot, reload } = useWorkspace();
  const router = useRouter();
  const base = `/w/${snapshot.workspace.slug}`;
  const goal = useActiveWork();
  const working = workingTasks(goal);
  const stored = useSyncExternalStore(subscribeStorage, readView, () => null);
  const [picked, setPicked] = useState<"cards" | "office" | null>(null);
  const view = picked ?? (stored === "office" ? "office" : "cards");
  const [editing, setEditing] = useState<"new" | string | null>(null);
  const [organizing, setOrganizing] = useState(false);
  const [showFormer, setShowFormer] = useState(false);
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("");
  const still = snapshot.preferences.reducedMotion || snapshot.preferences.calmMode;
  const { groups, former } = groupTeam(snapshot.agents, snapshot.departments);
  const people = groups.reduce((n, g) => n + g.agents.length, 0);
  const activeAgents = groups.flatMap((g) => g.agents);
  const cast = activeAgents.filter((a) => a.kind === "ai" && (a.isHead || a.status === "active")).slice(0, 5);
  const search = query.trim().toLocaleLowerCase();
  const chosenGroup = groups.some((g) => g.id === group) ? group : "";
  const visibleGroups = groups.filter((g) => !chosenGroup || g.id === chosenGroup).map((g) => ({
    ...g, agents: g.agents.filter((a) => !search || `${a.name} ${roleLabel(a)} ${g.name}`.toLocaleLowerCase().includes(search)),
  })).filter((g) => g.agents.length);
  const visiblePeople = visibleGroups.reduce((count, g) => count + g.agents.length, 0);

  function choose(v: "cards" | "office") {
    setPicked(v);
    try {
      localStorage.setItem(VIEW_KEY, v);
    } catch {}
  }

  return (
    <section className="team-workspace team-directory" aria-labelledby="team-title">
      <header className="td-hero" data-has-cast={!!cast.length}>
        <div className="td-intro">
          <p className="td-eyebrow"><span aria-hidden="true" /> The people behind the work</p>
          <h1 id="team-title">Your team</h1>
          <p className="td-description">See who’s here, find the right teammate, and start a conversation.</p>
          <div className="td-hero-actions">
            {canEdit(snapshot.role) && <button onClick={() => setEditing("new")} className="team-primary-action"><Plus size={16} weight="bold" />Add a teammate</button>}
            {canAdmin(snapshot.role) && <button onClick={() => setOrganizing(true)} className="team-secondary-action">Organize</button>}
          </div>
        </div>
        {cast.length > 0 && <div className="td-hero-stage"><WorkspaceCast agents={cast} still={still} /></div>}
      </header>

      <div className="td-bar">
        <div className="td-bar-title">
          <h2>{view === "cards" ? "Team directory" : "Office"}</h2>
          <p className="td-meta"><span>{people} {people === 1 ? "teammate" : "teammates"}</span><span><i data-working={working.size > 0} />{working.size ? `${working.size} working now` : "No tasks in progress"}</span></p>
        </div>
        <div role="group" aria-label="View" className="team-view-switch td-view">
          <button aria-pressed={view === "cards"} onClick={() => choose("cards")}><SquaresFour size={16} aria-hidden="true" />Cards</button>
          <button aria-pressed={view === "office"} onClick={() => choose("office")}><Buildings size={16} aria-hidden="true" />Office</button>
        </div>
      </div>

      {view === "office" ? (
        <>
          <OfficeMap working={working} onOpen={(id) => router.push(`${base}/team/${id}`)} />
          <section className="office-roster" aria-label="Companions in the office">
            <div className="office-roster-heading"><h2>Around the office</h2><p>Pick a teammate to say hello.</p></div>
            <div className="office-roster-list">
              {groups.flatMap((group) => group.agents).map((a) => {
                const status = teamStatus(a, snapshot.connections, working);
                return <button key={a.id} onClick={() => router.push(`${base}/team/${a.id}`)} aria-label={`Chat with ${a.name}`} className="office-roster-person">
                  <span className="office-roster-avatar"><CompanionAvatar identity={a.id} look={a.appearance} agent={a} size={49} /></span>
                  <span className="office-roster-info"><strong>{a.name}</strong><span>{roleLabel(a)}</span><small data-status={status.kind}>{statusText(status)}</small></span>
                  <ChatCircle size={17} className="office-roster-chat" />
                </button>;
              })}
            </div>
            {people === 0 && <p className="office-empty">Your office is ready. Add your first teammate to bring it to life.</p>}
          </section>
        </>
      ) : (
        <div className="td-directory">
          {people > 0 && (
            <div className="td-filters">
              <div className="td-search">
                <MagnifyingGlass size={19} aria-hidden="true" />
                <input aria-label="Search teammates" placeholder="Search name, role, or department" value={query} onChange={(event) => setQuery(event.target.value)} />
                {query && <button type="button" aria-label="Clear search" onClick={() => setQuery("")}><X size={15} aria-hidden="true" /></button>}
              </div>
              <select aria-label="Filter by department" value={chosenGroup} onChange={(event) => setGroup(event.target.value)}>
                <option value="">All departments</option>
                {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
              <span role="status" className="td-result-count">{visiblePeople} shown</span>
            </div>
          )}
          {visibleGroups.map((g) => (
            <section key={g.id} aria-labelledby={`td-heading-${g.id}`} className="td-group" data-lead={g.id === "lead"}>
              <div className="td-group-title">
                <h3 id={`td-heading-${g.id}`}>{g.name}</h3>
                <span aria-hidden="true">{String(g.agents.length).padStart(2, "0")}</span>
              </div>
              <div className="td-card-grid">
                {g.agents.map((a) => (
                  <TeamCard key={a.id} agent={a} status={teamStatus(a, snapshot.connections, working)} base={base} role={snapshot.role} still={still} onSetUp={() => setEditing(a.id)} />
                ))}
              </div>
            </section>
          ))}
          {!visiblePeople && (
            <div className="td-empty">
              <p>{people ? "No teammates match those filters." : "No teammates yet."}</p>
              {people > 0 && <button className="team-secondary-action" onClick={() => { setQuery(""); setGroup(""); }}>Reset filters</button>}
            </div>
          )}
          {former.length > 0 && (
            <section aria-label="Former teammates" className="td-group">
              <button onClick={() => setShowFormer((s) => !s)} aria-expanded={showFormer} className="team-secondary-action">Former teammates ({former.length})</button>
              {showFormer && (
                <div className="td-card-grid td-former">
                  {former.map((a) => (
                    <TeamCard key={a.id} agent={a} status={{ kind: "former" }} base={base} role={snapshot.role} still={still} onSetUp={() => setEditing(a.id)} />
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {editing && (
        <CompanionForm
          agent={editing === "new" ? null : (snapshot.agents.find((a) => a.id === editing) ?? null)}
          preset={null}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null);
            await reload();
          }}
        />
      )}
      {organizing && <OrganizeDialog onClose={() => setOrganizing(false)} />}
    </section>
  );
}
