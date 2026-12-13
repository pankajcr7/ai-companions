import { RobotModel } from "./RobotModel";

/** The optical stage is rendered on the server, independently of WebGL. */
function Aperture() {
  return (
    <svg className="ac-aperture" viewBox="0 0 720 650" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="ac-premiere-glass" x1=".1" y1="0" x2=".8" y2="1" gradientUnits="objectBoundingBox">
          <stop stopColor="#7b95ff" /><stop offset="1" stopColor="#222f7e" />
        </linearGradient>
        <radialGradient id="ac-premiere-bloom">
          <stop stopColor="#a2c2ff" stopOpacity=".82" /><stop offset="1" stopColor="#2849de" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="360" cy="310" rx="344" ry="282" fill="url(#ac-premiere-bloom)" opacity=".44" />
      <circle cx="360" cy="303" r="247" stroke="#a3bdfa" strokeOpacity=".28" strokeDasharray="2 9" />
      <circle cx="360" cy="303" r="221" stroke="#a3bdfa" strokeOpacity=".18" />
      <path d="M360 42v26m0 474v28M99 303h24m474 0h24" stroke="#bad0ff" strokeOpacity=".52" />
      <path d="M239 506h242v23c0 18-54 33-121 33s-121-15-121-33z" fill="url(#ac-premiere-glass)" stroke="#9cb9ff" strokeOpacity=".68" />
      <ellipse cx="360" cy="506" rx="121" ry="31" fill="#9ab8ff" stroke="#dce8ff" strokeOpacity=".8" />
      <ellipse cx="360" cy="505" rx="94" ry="19" stroke="#d3e4ff" strokeOpacity=".65" />
      <ellipse cx="360" cy="507" rx="64" ry="11" fill="#3b51af" opacity=".38" />
      <circle cx="539" cy="118" r="5" fill="#d8fa92" />
      <circle cx="177" cy="488" r="3" fill="#afc6ff" />
    </svg>
  );
}

/** The server-rendered pose stays in place until the first successful WebGL frame. */
function NovaStill() {
  return (
    <svg className="ac-still" viewBox="0 0 400 460" fill="none" aria-hidden="true">
      <defs>
        <radialGradient id="ac-porcelain" cx="32%" cy="18%" r="84%">
          <stop stopColor="#fff" /><stop offset=".37" stopColor="#f2f3f0" /><stop offset=".73" stopColor="#c8cdc9" />
          <stop offset=".94" stopColor="#858c8c" /><stop offset="1" stopColor="#d2dacf" />
        </radialGradient>
        <linearGradient id="ac-glass" x1=".2" x2=".7" y2="1">
          <stop stopColor="#0a0c0c" /><stop offset=".24" stopColor="#424746" />
          <stop offset=".39" stopColor="#191e20" /><stop offset=".85" stopColor="#090c0e" /><stop offset="1" stopColor="#222627" />
        </linearGradient>
      </defs>
      <g transform="rotate(-5 200 230)">
        <rect x="176" y="201" width="48" height="64" rx="14" fill="url(#ac-glass)" />
        <path d="M200 217c47 0 82 26 78 85-3 52-33 100-78 100s-75-48-78-100c-4-59 31-85 78-85Z" fill="url(#ac-porcelain)" />
        <rect x="174" y="267" width="43" height="10" rx="5" fill="#282b28" />
        <rect x="177" y="270" width="37" height="4" rx="2" fill="#c8ff65" />
        <ellipse cx="200" cy="399" rx="20" ry="4" fill="#dbff82" />
        <rect x="86" y="236" width="32" height="96" rx="16" fill="url(#ac-porcelain)" transform="rotate(13 102 280)" />
        <rect x="284" y="234" width="32" height="96" rx="16" fill="url(#ac-porcelain)" transform="rotate(-16 300 280)" />
        <g transform="rotate(7 200 147)">
          <path d="M200 80V43" stroke="#434843" strokeWidth="5" />
          <circle cx="200" cy="42" r="8" fill="#d4ff78" />
          <rect x="93" y="122" width="214" height="43" rx="17" fill="url(#ac-glass)" stroke="#d0fb76" strokeWidth="2" />
          <ellipse cx="200" cy="145" rx="98" ry="78" fill="url(#ac-porcelain)" />
          <ellipse cx="190" cy="148" rx="83" ry="58" fill="url(#ac-glass)" stroke="#737c7a" strokeWidth="2" />
          <path d="M129 124q24-33 91-24" stroke="#fcfffd" strokeOpacity=".28" strokeLinecap="round" strokeWidth="3" />
          <g stroke="#d0ff73" strokeLinecap="round">
            <path d="M158 135v13m58-13v13" strokeWidth="14" />
            <path d="M176 164q10 16 22 0" strokeWidth="4" />
          </g>
        </g>
      </g>
    </svg>
  );
}

export function NovaStudio() {
  return (
    <figure className="ac-studio">
      <Aperture />
      <RobotModel studio className="ac-robot" />
      <NovaStill />
      <figcaption>
        <svg viewBox="0 0 98 44" fill="none" aria-hidden="true">
          <path d="M4 4 43 39H98" stroke="currentColor" />
          <circle cx="5" cy="5" r="4" fill="#cbff64" stroke="#33412a" />
        </svg>
        <strong>Nova</strong><span>Team lead</span>
      </figcaption>
    </figure>
  );
}

export function PlanDrawing() {
  return (
    <svg className="ac-drawing" viewBox="0 0 490 302" fill="none" aria-hidden="true">
      <defs>
        <pattern id="ac-dot-grid" width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".85" fill="#c5cac1" /></pattern>
        <linearGradient id="ac-sheet" x2=".25" y2="1"><stop stopColor="#fff" /><stop offset="1" stopColor="#ecede6" /></linearGradient>
      </defs>
      <rect width="490" height="302" fill="url(#ac-dot-grid)" />
      <path d="M69 97v119m173-196v121m175-44v119M242 178v116" stroke="#979b91" strokeDasharray="3 4" />
      {[120, 60, 0].map((y, i) => (
        <g key={y} transform={`translate(0 ${y})`}>
          <g className="ac-sheet">
            <path d="m69 96 173-77 175 77v4l-175 77-173-77Z" fill="#b2b7ac" stroke="#83877f" />
            <path d="m69 96 173-77 175 77-175 77Z" fill={i === 1 ? "#d3ff76" : "url(#ac-sheet)"} stroke="#83877f" />
            {i === 0 ? <path d="m120 94 122 55 124-55" stroke="#757b72" strokeDasharray="3 3" /> : i === 1 ? (
              <path d="m135 95 107 47 108-47m-108 47v-36" stroke="#384332" strokeWidth="2" />
            ) : (
              <g transform="matrix(1 .44 -1 .44 242 43)">
                <rect width="122" height="121" rx="4" stroke="#a3aaa0" />
                <path d="M15 22h61M15 44h89M15 56h72M15 68h83" stroke="#535a50" strokeWidth="4" />
                <rect x="65" y="84" width="41" height="21" rx="10" fill="#1a2019" />
                <path d="m80 94 4 4 8-9" stroke="#d3ff76" strokeWidth="3" />
              </g>
            )}
          </g>
        </g>
      ))}
    </svg>
  );
}
