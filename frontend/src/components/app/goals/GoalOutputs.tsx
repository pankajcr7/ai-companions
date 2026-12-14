import { DELIVERABLE_LABEL, type GoalOutputsDTO } from "@/lib/goals";

export function GoalOutputs({ goal }: { goal: GoalOutputsDTO }) {
  if (!goal.deliverables?.length) return null;
  const label = goal.deliverableSource === "planned" ? "Planned outputs" : "Inferred outputs";
  const images = goal.referenceImages;
  return (
    <section aria-label={label} className="mt-3 text-xs">
      <h3 className="font-medium text-muted">{label}</h3>
      <ul className="mt-1.5 flex flex-wrap gap-1.5">
        {goal.deliverables.map(({ kind, title }) => (
          <li key={kind} className="max-w-full rounded-lg border border-line px-2.5 py-1.5 wrap-anywhere">
            <strong className="font-semibold">{DELIVERABLE_LABEL[kind]}</strong>
            {title !== DELIVERABLE_LABEL[kind] && <span> · {title}</span>}
          </li>
        ))}
      </ul>
      {images && (
        <p className="mt-2 text-muted">
          {images.sent > 0
            ? `Reference images: ${images.sent} of ${images.total} sent to Nova for planning.`
            : images.status === "text_only"
              ? "Text-only plan. Image support or upload permission could not be confirmed."
              : "Reference images unavailable. Nova planned from text only."}
        </p>
      )}
    </section>
  );
}
