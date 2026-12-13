"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, Clock, Eye, FolderOpen, FolderSimple, MagnifyingGlass, Plus, UploadSimple, X } from "@phosphor-icons/react";
import { api } from "@/lib/api";
import { formatBytes, type ProjectSummary } from "@/lib/projects";
import { friendlyDate, projectState } from "@/lib/studio";
import { canEdit, type Agent } from "@/lib/types";
import { useWorkspace } from "@/lib/workspace";
import { CompanionAvatar } from "@/components/app/CompanionAvatar";
import { createEmptyProject, UploadDialog } from "@/components/app/files/UploadDialog";
import { ProjectCover } from "@/components/app/files/ProjectCover";
import { useOpenFolder } from "@/components/app/files/OpenFolder";
import { OutputDialog, type PreviewSelection } from "@/components/app/files/ProjectPreview";
import "./projects-workspace.css";

const filters = [["all", "All projects"], ["working", "Working"], ["review", "Needs review"], ["done", "Finished"]] as const;
type Filter = typeof filters[number][0];

function ProjectTile({ project, team, featured, projectHref, reviewHref, onPreview }: {
  project: ProjectSummary; team: Agent[]; featured: boolean; projectHref: string; reviewHref?: string; onPreview: () => void;
}) {
  const state = projectState(project.overview);
  const hasFiles = project.fileCount > 0;
  return <article className="pj-tile" data-featured={featured} aria-label={project.name}>
    <div className="pj-media">
      <ProjectCover projectId={project.id} title={project.name} cover={project.overview?.cover} />
      {hasFiles && <button type="button" className="pj-preview" aria-label={`Preview ${project.name}`} onClick={onPreview}><Eye size={15} aria-hidden="true" />Preview</button>}
    </div>
    <div className="pj-card-copy">
      <div className="pj-card-label">
        <span className="studio-status pj-status" data-status={state.kind}><i aria-hidden="true" />{state.label}</span>
        {featured && <span className="pj-highlight"><Clock size={13} aria-hidden="true" />Most recently updated</span>}
      </div>
      <h3 className="pj-card-title"><Link href={projectHref}>{project.name} <ArrowUpRight size={19} aria-hidden="true" /></Link></h3>
      <p className="pj-file-meta">{project.fileCount} {project.fileCount === 1 ? "file" : "files"} <span aria-hidden="true">·</span> {formatBytes(project.totalBytes)}</p>
      <div className="pj-card-bottom">
        <time dateTime={project.updatedAt}>{friendlyDate(project.updatedAt)}</time>
        {team.length > 0 && <span className="studio-avatar-stack" aria-label={`Team: ${team.map((a) => a.name).join(", ")}`}>{team.slice(0,3).map((a) => <span key={a.id} title={a.name}><CompanionAvatar identity={a.id} look={a.appearance} agent={a} size={28} /></span>)}{team.length > 3 && <small>+{team.length - 3}</small>}</span>}
      </div>
      {state.kind === "review" && reviewHref && <Link href={reviewHref} className="pj-review">Review your team’s work <ArrowUpRight size={15} aria-hidden="true" /></Link>}
    </div>
  </article>;
}


export default function ProjectsPage() {
  const { snapshot, wsPath } = useWorkspace();
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<"recent" | "name">("recent");
  const [preview, setPreview] = useState<PreviewSelection | null>(null);
  const editable = canEdit(snapshot.role);
  const { desk, open: openAsProject } = useOpenFolder();
  const base = `/w/${snapshot.workspace.slug}/projects`;
  const listPath = wsPath("/projects?overview=1");
  const load = useCallback(() => api<{ projects: ProjectSummary[] }>(listPath).then((r) => setProjects(r.projects)), [listPath]);
  useEffect(() => { load().catch((e) => setError((e as Error).message)); }, [load]);
  useEffect(() => {
    const timer = setInterval(() => { if (document.visibilityState === "visible") load().catch(() => {}); }, 15000);
    return () => clearInterval(timer);
  }, [load]);
  async function newProject() {
    if (!name.trim() || busy) return;
    setBusy(true); setError("");
    try { const { id } = await createEmptyProject(snapshot.workspace.id, name.trim()); router.push(`${base}/${id}`); }
    catch (e) { setError((e as Error).message); setBusy(false); }
  }
  async function openFolder() {
    if (!desk || busy) return;
    setError("");
    const folder = await desk.pickFolder();
    if (!folder) return;
    setBusy(true);
    try {
      await openAsProject(folder);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const shown = [...(projects ?? [])].filter((p) => p.name.toLocaleLowerCase().includes(normalizedQuery) && (filter === "all" || projectState(p.overview).kind === filter))
    .sort((a, b) => sort === "name" ? a.name.localeCompare(b.name) : (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0));
  const featured = !normalizedQuery && filter === "all" && sort === "recent" ? shown[0] : undefined;
  const rest = featured ? shown.slice(1) : shown;
  function tile(project: ProjectSummary, isFeatured = false) {
    return <ProjectTile key={project.id} project={project} featured={isFeatured}
      projectHref={`${base}/${project.id}`}
      reviewHref={project.overview?.goal ? `/w/${snapshot.workspace.slug}/goals/${project.overview.goal.id}` : undefined}
      team={snapshot.agents.filter((agent) => project.overview?.goal?.agentIds.includes(agent.id))}
      onPreview={() => setPreview({ projectId: project.id, title: project.name, path: project.overview?.cover?.path })} />;
  }
  return <section className="pj-library" aria-labelledby="projects-title">
    <header className="pj-library-hero">
      <div><p className="pj-kicker"><FolderSimple size={15} aria-hidden="true" /> Project library</p><h1 id="projects-title">Ideas, brought to life.</h1><p>Pick up your work, check what’s ready for review, or start something new.</p></div>
      {editable && <div className="pj-hero-actions">
        <button onClick={() => setCreating((v) => !v)} aria-expanded={creating} className="studio-primary"><Plus size={17} aria-hidden="true" />New project</button>
        {desk ? <button onClick={openFolder} disabled={busy} className="studio-secondary"><FolderOpen size={17} aria-hidden="true" />Open folder</button>
          : <button onClick={() => setUploading(true)} className="studio-secondary"><UploadSimple size={17} aria-hidden="true" />Open project</button>}
      </div>}
    </header>
    {creating && <form aria-label="New project" className="pj-new-project" onSubmit={(e) => { e.preventDefault(); void newProject(); }}>
      <label>Project name<input autoFocus value={name} maxLength={60} required placeholder="What are we making?" onChange={(e) => setName(e.target.value)} /></label>
      <button disabled={busy || !name.trim()} className="studio-primary">{busy ? "Creating…" : "Create project"}</button>
      <button type="button" onClick={() => setCreating(false)} aria-label="Cancel new project" className="studio-icon-button"><X size={18} /></button>
    </form>}
    {error && <p role="alert" className="studio-error">{error}<button onClick={() => load().then(() => setError("")).catch((e) => setError((e as Error).message))}>Try again</button></p>}
    <div className="pj-library-bar">
      <div><h2>Your projects</h2>{projects && <p role="status">{shown.length} of {projects.length} {projects.length === 1 ? "project" : "projects"}</p>}</div>
      <div className="pj-library-tools">
        <div className="pj-search"><MagnifyingGlass size={18} aria-hidden="true" /><input aria-label="Search projects" placeholder="Search projects" value={query} onChange={(e) => setQuery(e.target.value)} />{query && <button type="button" onClick={() => setQuery("")} aria-label="Clear project search"><X size={15} aria-hidden="true" /></button>}</div>
        <label className="pj-sort"><span className="sr-only">Sort projects</span><select value={sort} onChange={(e) => setSort(e.target.value === "name" ? "name" : "recent")}><option value="recent">Last updated</option><option value="name">Name A–Z</option></select></label>
      </div>
    </div>
    <div role="group" aria-label="Filter projects" className="pj-filters">{filters.map(([value,label]) => <button key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}</button>)}</div>
    {!projects && !error && <div className="pj-grid" aria-label="Loading projects" aria-busy="true">{[0,1,2].map((i) => <div key={i} className="studio-project-skeleton" />)}</div>}
    {projects?.length === 0 && <div className="pj-empty"><FolderSimple size={38} weight="duotone" aria-hidden="true" /><h3>Good work starts with an idea.</h3><p>{editable ? "Start a project, bring in your files, or ask your team to make something new." : "Your team’s projects will appear here."}</p><Link href={`/w/${snapshot.workspace.slug}`} className="studio-primary">Talk to your team<ArrowUpRight size={16} aria-hidden="true" /></Link></div>}
    {!!projects?.length && !shown.length && <div className="pj-empty"><h3>No projects match these filters.</h3><button className="studio-secondary" onClick={() => { setQuery(""); setFilter("all"); }}>Show all projects</button></div>}
    {featured && tile(featured,true)}
    {rest.length > 0 && <div className="pj-grid">{rest.map((p) => tile(p))}</div>}
    {uploading && <UploadDialog onClose={() => setUploading(false)} onDone={(id) => router.push(`${base}/${id}`)} />}
    {preview && <OutputDialog selection={preview} onClose={() => setPreview(null)} />}
  </section>;
}
