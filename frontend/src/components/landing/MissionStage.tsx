import { memo } from "react";
import type { PointerEvent } from "react";
import { Check, FileText, FolderOpen } from "@phosphor-icons/react";
import { missions } from "./experience-data";
import { MissionObject } from "./MissionObjects";

type Mission = (typeof missions)[number];
type StageProps = {
  index: number;
  phase: number;
  file: number;
  onReview: (index: number) => void;
};

const samples = {
  website: {
    subject: "coffee shop", brief: "Put the menu, hours and directions on one page.",
    tasks: ["Design", "Build", "Test"],
    plan: "Style guide", notes: ["Warm ivory on espresso brown", "Large serif headlines", "Keep hours above the fold"],
    checks: ["Menu opens with the keyboard", "Hours fit a phone screen", "Directions link checked"],
  },
  mobile: {
    subject: "my gym", brief: "Let members book classes and track their training.",
    tasks: ["Identity", "Screens", "Usability"],
    plan: "Visual identity", notes: ["High contrast in bright rooms", "Bold, tabular session times", "One action per screen"],
    checks: ["Text fits small screens", "Booking confirms the time", "Full classes show a waitlist"],
  },
  campaign: {
    subject: "my bakery", brief: "Plan seven daily posts around the morning bake.",
    tasks: ["Planning", "Copy", "Proofread"],
    plan: "Posting calendar", notes: ["Mon – Wed    Meet the bakers", "Thu – Fri    Behind the counter", "Sat – Sun    Weekend specials"],
    checks: ["Seven captions ready", "Opening times match", "Each photo has alt text"],
  },
  fix: {
    subject: "my online store", brief: "Trace the checkout delay and propose a small fix.",
    tasks: ["Diagnosis", "Patch", "Regression"],
    plan: "Checkout trace", notes: ["Cart updates trigger two requests", "The second waits for the first", "The requests can run together"],
    checks: ["Cart totals match", "Discounts still apply", "Slow connections show progress"],
  },
  deck: {
    subject: "my startup", brief: "Tell the story of a new workspace in six slides.",
    tasks: ["Research", "Slides", "Review"],
    plan: "Pitch outline", notes: ["01 – 02    The problem", "03 – 04    Shared workspaces", "05 – 06    Traction and funding"],
    checks: ["Sources included", "All six slides fit the screen", "Funding ask matches the plan"],
  },
} as const;

function FinishedDesign({ project }: { project: Mission["slug"] }) {
  switch (project) {
    case "website":
      return (
        <div className="mr-site">
          <div>Neighbourhood café <span>Menu　 Visit　 About</span></div>
          <strong>First light.<br /><i>First cup.</i></strong>
          <small>Open daily　 7 am – 4 pm</small>
          <span>Explore the menu　↗</span>
          <MissionObject project={project} />
        </div>
      );
    case "mobile":
      return (
        <div className="mr-app">
          <MissionObject project={project} />
          <div><small>Today　 /　 7:30</small><strong>Strength<br />training</strong><span>45 min　 ·　 Studio 2</span><b>Book class　 +</b></div>
        </div>
      );
    case "campaign":
      return (
        <div className="mr-post">
          <small>MON　 TUE　 WED　 THU　 FRI　 SAT　 SUN</small>
          <MissionObject project={project} />
          <strong>Fresh from<br />the oven.</strong>
          <span>Monday, 7 am<br />The first tray of butter croissants is out. See you at the counter!</span>
        </div>
      );
    case "fix":
      return (
        <div className="mr-patch">
          <strong>cart.tsx　 <span>−2　 +1</span></strong>
          <code>− const cart = await loadCart();<br />− const rates = await shipping();</code>
          <code>+ const [cart, rates] = await<br />　 Promise.all([loadCart(), shipping()]);</code>
          <small>✓　 Checkout tests passed</small>
        </div>
      );
    case "deck":
      return (
        <div className="mr-pitch">
          <small>Investor presentation　 /　 01 of 06</small>
          <strong>Room<br />to grow.</strong>
          <MissionObject project={project} />
          <span>Flexible offices for small teams</span>
        </div>
      );
  }
}

function FilePreview({ mission, file }: { mission: Mission; file: number }) {
  const sample = samples[mission.slug];
  return (
    <div className="mr-display" id="mr-preview" role="group" aria-label={`Preview of ${mission.files[file]}`}>
      {file === 1 ? <FinishedDesign project={mission.slug} /> : (
        <div className="mr-document">
          <small>{mission.files[file]}　 /　 {mission.crew[file]}</small>
          <strong>{file === 0 ? sample.plan : "Review notes"}</strong>
          {(file === 0 ? sample.notes : sample.checks).map(line => (
            <p key={line}>{file === 0 ? "—" : "✓"}　{line}</p>
          ))}
        </div>
      )}
    </div>
  );
}

// Each brushed edge is a short extrusion, with bright bevels at the top and bottom.
function Plate({ layer, children }: { layer: string; children?: React.ReactNode }) {
  return (
    <div className={`mr-plate mr-${layer}`}>
      {Array.from({ length: 10 }, (_, i) => (
        <span className="mr-rim" key={i} style={{ transform: `translateZ(${(i - 10) * .22}em)` }} />
      ))}
      <div className="mr-face">{children}</div>
    </div>
  );
}

function WorkSurface({ project }: { project: Mission["slug"] }) {
  return (
    <svg className="mr-print" viewBox="0 0 330 250" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <path d="M20 39V20H39M291 20H310V39M20 211V230H39M291 230H310V211" />
      <g className="mr-imprint">
        <circle cx="165" cy="125" r="101" strokeDasharray="1 5" strokeWidth="6" />
        <circle cx="165" cy="125" r="93" strokeWidth=".8" />
        <path d="M34 125H86M244 125H296M165 11V38M165 212V239" />
      </g>
      <g className="mr-wireframe">
        <rect x="46" y="39" width="238" height="172" rx="8" />
        <path d="M46 64H284M61 51H65M73 51H77M85 51H89" />
        {project === "mobile" || project === "campaign" ? [0, 1, 2].map(i => (
          <g key={i} transform={`translate(${65 + i * 72} 80)`}>
            <rect width="56" height="113" rx="7" />
            <path d="M6 13H30M6 80H50M6 90H33M6 101H44" />
            <circle cx="28" cy="46" r={12 + i * 3} />
          </g>
        )) : (
          <>
            <path d="M64 93H154M64 105H131M64 132H144M64 140H119M64 148H137" />
            <rect x="64" y="170" width="54" height="14" rx="7" />
            <rect x="170" y="81" width="96" height="113" rx="3" />
            <path d="M170 81L266 194M266 81L170 194" />
          </>
        )}
      </g>
    </svg>
  );
}

function Assembly({ mission, phase, file }: { mission: Mission; phase: number; file: number }) {
  return (
    <div className="mr-camera">
      <div className="mr-assembly">
        <Plate layer="foundation">
          <svg className="mr-print" viewBox="0 0 330 250" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
            {[0, 1, 2].map(i => (
              <g key={i} transform={`translate(${45 + i * 92} 193)`}>
                <circle r="11" /><path d="M-5 0L-1 4 6-4M17-3H55M17 4H42" />
              </g>
            ))}
            <path d="M22 219H308M22 156H308" />
          </svg>
        </Plate>
        <Plate layer="circuit">
          <svg className="mr-print" viewBox="0 0 330 250" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
            {[0, 1, 2, 3, 4].map(i => (
              <path key={i} d={`M${49 + i * 15} 222v-${24 + i * 6}l35-35H${202 + i * 12}l22 22v${24 + i * 6}`} />
            ))}
            <path d="M24 100H73L101 128H190M26 86H82L106 110H169M290 143H253L220 110V43" />
            <path d="M151 181L132 197 151 213M179 181L198 197 179 213M171 175L159 218" strokeWidth="4" />
          </svg>
        </Plate>
        <Plate layer="surface">
          <WorkSurface project={mission.slug} />
          {phase === 2 && <FilePreview mission={mission} file={file} />}
        </Plate>
      </div>
      <div className="mr-subject" key={mission.slug} aria-hidden="true">
        <MissionObject project={mission.slug} />
      </div>
    </div>
  );
}

function Table() {
  return (
    <div className="mr-table" aria-hidden="true">
      <div className="mr-floor" />
      <svg className="mr-dial" viewBox="0 0 800 800" fill="none" stroke="currentColor">
        <circle cx="400" cy="400" r="353" strokeDasharray="1 6" strokeWidth="10" />
        <circle cx="400" cy="400" r="340" />
        <circle cx="400" cy="400" r="290" strokeDasharray="33 8 4 8" />
        <circle cx="400" cy="400" r="254" strokeWidth="2" />
        {[0, 45, 90, 135].map(a => <path key={a} transform={`rotate(${a} 400 400)`} d="M28 400H71M729 400H772" strokeWidth="3" />)}
      </svg>
      <div className="mr-contact" />
    </div>
  );
}

function Annotations({ index, phase, file, onReview }: StageProps) {
  const mission = missions[index];
  const sample = samples[mission.slug];
  if (phase === 1) return (
    <ol className="mr-tasks" aria-label="Assigned tasks">
      {mission.files.map((name, i) => (
        <li key={name} className={`mr-callout ${i === 1 ? "mr-right" : "mr-left"}`}>
          <span>{mission.crew[i]}　/　{sample.tasks[i]}</span>
          <strong>{name}</strong>
        </li>
      ))}
    </ol>
  );
  if (phase === 2) return (
    <>
      <div className="mr-callout mr-left">
        <span><Check weight="bold" /> Checked by Mei</span>
        <strong>{mission.output}</strong>
      </div>
      <div className="mr-callout mr-right" role="group" aria-label="Example deliverables">
        <span>Review files</span>
        {mission.files.map((name, i) => (
          <button type="button" key={name} aria-controls="mr-preview" aria-pressed={file === i} onClick={() => onReview(i)}>
            <FileText aria-hidden="true" />{name}
          </button>
        ))}
      </div>
    </>
  );
  return (
    <>
      <div className="mr-callout mr-left">
        <span><FileText /> Nova’s brief</span>
        <p>{sample.brief}</p>
      </div>
      <div className="mr-callout mr-right">
        <span><FolderOpen /> Expected output</span>
        <strong>{mission.output}</strong>
      </div>
    </>
  );
}

// The camera moves only in response to a pointer. Touch keeps native page scrolling.
function aim(event: PointerEvent<HTMLDivElement>) {
  if (event.pointerType !== "mouse") return;
  const surface = event.currentTarget;
  const { left, width } = surface.getBoundingClientRect();
  surface.style.setProperty("--turn", `${((event.clientX - left) / width - .5) * 24}deg`);
}

export const MissionStage = memo(function MissionStage(props: StageProps) {
  const { index, phase, file } = props;
  const mission = missions[index];
  const { subject } = samples[mission.slug];
  const goal = mission.brief.replace("Instagram ", "");
  return (
    <div className="mr-studio">
      <h3>{goal.slice(0, -subject.length)}<em>{subject}</em></h3>
      <div className="mr-bench" onPointerMove={aim} onPointerLeave={e => e.currentTarget.style.removeProperty("--turn")}>
        <Table />
        <Assembly mission={mission} phase={phase} file={file} />
        <div className="mr-annotations">
          <Annotations {...props} />
        </div>
      </div>
    </div>
  );
});
