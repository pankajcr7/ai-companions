import { useId } from "react";

function Residence({ variant = false }: { variant?: boolean }) {
  const id = useId().replace(/[^a-zA-Z0-9-]/g, "");
  const paint = (name: string) => `url(#${id}-${name})`;
  return (
    <svg className="mr-studio-render" viewBox="0 0 600 410" fill="none" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id={id+"-sky"} x1="0" y1="0" x2="0" y2="410" gradientUnits="userSpaceOnUse"><stop stopColor={variant ? "#9f9f8d" : "#9aa79e"}/><stop offset=".6" stopColor="#dfd5bd"/><stop offset="1" stopColor="#f3deb5"/></linearGradient>
        <linearGradient id={id+"-stone"} x1="40" y1="110" x2="520" y2="275" gradientUnits="userSpaceOnUse"><stop stopColor="#d0c1a6"/><stop offset=".68" stopColor="#968770"/><stop offset="1" stopColor="#c5b092"/></linearGradient>
        <linearGradient id={id+"-glass"} x1="100" y1="175" x2="350" y2="344" gradientUnits="userSpaceOnUse"><stop stopColor="#303e37"/><stop offset=".42" stopColor="#536454"/><stop offset=".66" stopColor="#24312b"/><stop offset="1" stopColor="#77795c"/></linearGradient>
        <linearGradient id={id+"-earth"} x1="300" y1="257" x2="300" y2="410" gradientUnits="userSpaceOnUse"><stop stopColor="#726c51"/><stop offset="1" stopColor="#3a4031"/></linearGradient>
        <pattern id={id+"-strata"} width="29" height="6" patternUnits="userSpaceOnUse"><path d="M0 1H29M4 4H26" stroke="#322820" strokeOpacity=".14" strokeWidth=".5"/></pattern>
      </defs>
      <path fill={paint("sky")} d="M0 0h600v410H0z"/>
      <circle cx="461" cy="78" r="43" fill="#fcdf9d" opacity=".79"/>
      <path d="M0 150 65 122 101 134 171 109 221 147 279 139 367 120 430 143 504 116 600 137V316H0Z" fill="#a7a58b"/>
      <path d="M0 175 83 147 151 168 221 141 269 173 356 139 426 164 476 146 523 160 600 138V310H0Z" fill="#8a8a70"/>
      <path d="M0 223 76 191 148 207 304 174 468 213 600 174V410H0Z" fill={paint("earth")}/>
      <path d="m0 331 251-51 349 37v93H0Z" fill="#706a51"/>
      <path d="m13 381 236-84 266 8 85 24v81H84Z" fill="#aea088"/>
      <path d="m63 381 184-72 273 4 80 26v15l-89-29-260 3-167 80H28Z" fill="#877c62"/>
      {variant ? (
        <g>
          <path d="m68 237 140-73h301l57 47-140 85H67Z" fill="#323330"/>
          <path d="m67 197 141-69h292l67 41-145 63H67Z" fill="#d4c2a6"/>
          <path d="M67 197h355v33H67Z" fill={paint("stone")}/>
          <path d="m422 197 145-28v35l-145 36Z" fill="#80715b"/>
          <path d="M94 228h310v66H94Z" fill={paint("glass")}/>
          <path d="M126 230v62m58-62v62m65-62v62m61-62v62m64-62v62" stroke="#2b3028" strokeWidth="4"/>
          <path d="m72 281 354 2 121-50v19l-117 52H73Z" fill="#6f654e"/>
        </g>
      ) : (
        <g>
          <path d="m77 267 96-97 350-4 60 84-119 68H76Z" fill="#3f4537"/>
          <path d="m37 158 113-68 347 57 42 52-105 64-397-60Z" fill="#c5b699"/>
          <path d="m36 158 397 55v50l-397-59Z" fill={paint("stone")}/>
          <path d="m36 158 397 55v50l-397-59Z" fill={paint("strata")}/>
          <path d="m433 213 106-42v27l-106 65Z" fill="#8f8069"/>
          <path d="M135 84 421 128 421 219 135 179Z" fill={paint("stone")}/>
          <path d="m135 84 66-32 299 40-79 36Z" fill="#e0d1b5"/>
          <path d="m421 128 79-36v96l-79 31Z" fill="#796a56"/>
          <path d="m135 84 286 44v91l-286-40Z" fill={paint("strata")}/>
          <path d="m161 102 205 33v49l-205-31Z" fill="#413c30"/>
          <path d="m168 108 192 31v37l-192-28Z" fill={paint("glass")}/>
          <path d="m58 206 362 55v60L58 266Z" fill={paint("glass")}/>
          <path d="m93 212 2 58m63-48 1 56m65-45 1 56m63-47v57m63-47v56" stroke="#2e342c" strokeWidth="4"/>
          <path d="m64 233 349 55" stroke="#c0ba9a" strokeOpacity=".32"/>
          <path d="m433 263 85-45v65l-86 37Z" fill="#3b4034"/>
          <path d="m46 265 376 56 96-38-5 13-91 42-376-58Z" fill="#91846b"/>
          <path d="m76 256 74 11v9l-75-10Zm156 24 65 9v8l-65-9Z" fill="#baab85" opacity=".63"/>
        </g>
      )}
      <path d="M0 337 59 318l-17 92H0Zm600-47-51 32 4 88h47Z" fill="#514f39"/>
      {Array.from({length:43},(_,i) => {
        const x=(i*79+19)%600, spread=x<77 || x>516 || i%6===0;
        const y=(i*31)%59+(spread?344:383), h=spread?19+(i*13)%45:7+(i%5);
        return <path key={i} d={`M${x} ${y}q-5 -${h*.44} -15 -${h}Q${x-3} ${y-h*.7} ${x} ${y-4}q4 -${h*.57} 13 -${h*.85}q-8 ${h*.65} -11 ${h*.85}Z`} fill={i%3===0?"#97946b":i%3===1?"#5f6449":"#7a805a"} opacity=".85"/>;
      })}
    </svg>
  );
}

export function StudioArtwork({ projects }: { projects: boolean }) {
  return (
    <span className="mr-art mr-stillform" data-projects={projects}>
      <Residence variant={projects}/>
      <span className="mr-studio-shade" aria-hidden="true"/>
      <span className="mr-studio-brand"><span aria-hidden="true">▞</span> STILLFORM <small>ARCHITECTURE</small></span>
      {!projects ? (
        <span className="mr-studio-copy"><small>INDEPENDENT ARCHITECTURE STUDIO</small><strong>Built for<br/><em>belonging.</em></strong><span>Homes shaped by the places around them.</span></span>
      ) : (
        <span className="mr-studio-copy"><small>SELECTED WORK / 01–02</small><strong>Spaces to<br/><em>slow down.</em></strong><span className="mr-studio-projects"><span>01 &nbsp; Ridge House</span><span>02 &nbsp; Courtyard House</span></span></span>
      )}
      <span className="mr-studio-index" aria-hidden="true">{projects ? "02" : "01"} / 02</span>
    </span>
  );
}

function TrailMap() {
  const contour = "M-88 127C-43 76 37 88 63 51S129-15 169 1c41 16 31 53 76 83 29 20 82 16 102 39 34 39-9 84-38 98-45 23-54 11-67 45-16 39-50 65-115 68-59 3-98-28-117-78C-4 222-101 197-88 127Z";
  return (
    <svg className="mr-trail-map" viewBox="0 0 330 290" fill="none" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="330" height="290" fill="#212c25"/>
      <path d="M0 169C53 140 49 189 101 200c48 10 44-55 88-51 46 3 32 42 78 49l63 2v90H0Z" fill="#293b35"/>
      <path d="M0 182c46-37 55 14 99 25 44 11 52-52 90-53 36-1 40 35 73 51 23 11 42 6 68 15" stroke="#799d8f" strokeOpacity=".48" strokeWidth="3"/>
      <g stroke="#819376" strokeWidth="1" opacity=".54">
        {Array.from({length:12},(_,i)=><path key={i} d={contour} transform={`translate(${i*10-30} ${i*6-35}) scale(${1.16-i*.069})`}/>)}
      </g>
      <path d="M62 245 71 220 95 219 114 193 105 172 141 158 157 119 181 116 197 86 227 74 244 47" stroke="#101c16" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M62 245 71 220 95 219 114 193 105 172 141 158 157 119 181 116 197 86 227 74 244 47" stroke="#e3f59a" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="62" cy="245" r="8" fill="#e3f59a" stroke="#17251a" strokeWidth="3"/>
      <circle cx="244" cy="47" r="8" fill="#1c2c22" stroke="#e3f59a" strokeWidth="3"/>
      <path d="M240 252h27m-27-4v8m27-8v8" stroke="#e4e8d8" strokeWidth="1.5"/>
      <path d="m255 37 8-17 8 17-8-3Z" fill="#e4e8d8"/>
      <g fill="#ccdac3" fontSize="9" fontFamily="system-ui" letterSpacing="1"><text x="167" y="31">PINE RIDGE</text><text x="65" y="266">TRAILHEAD</text><text x="239" y="271">500 M</text></g>
    </svg>
  );
}

export function TrailArtwork({ elevation }: { elevation: boolean }) {
  return (
    <span className="mr-art mr-strata">
      <span className="mr-trail-copy">
        <span className="mr-trail-wordmark"><span aria-hidden="true">▲</span> STRATA</span>
        <span className="mr-trail-label">{elevation ? "ELEVATION PROFILE" : "TRAIL GUIDE / 01"}</span>
        <strong>Pine Ridge<br/>Traverse</strong>
        <span className="mr-trail-metrics"><span><b>8.4 km</b>Distance</span><span><b>+410 m</b>Ascent</span></span>
      </span>
      <span className="mr-trail-viewport">
        {elevation ? (
          <svg viewBox="0 0 330 290" className="mr-trail-map" fill="none" aria-hidden="true">
            <rect width="330" height="290" fill="#212c25"/>
            <path d="M37 55h267M37 110h267M37 165h267M37 220h267" stroke="#526556"/>
            <path d="m37 209 21-12 18-29 24 7 28-40 22 4 21-42 28 6 19-48 22 40 20-15 24 11 20 18v111H37Z" fill="#364d36"/>
            <path d="m37 209 21-12 18-29 24 7 28-40 22 4 21-42 28 6 19-48 22 40 20-15 24 11 20 18" stroke="#e3f59a" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round"/>
            <circle cx="218" cy="55" r="6" fill="#e3f59a"/>
            <g fill="#dbe4cf" fontSize="11" fontFamily="system-ui"><text x="14" y="27">HIGHEST POINT · 1,240 m</text><text x="37" y="245">0 km</text><text x="164" y="245">4 km</text><text x="270" y="245">8.4 km</text></g>
          </svg>
        ) : <TrailMap />}
      </span>
    </span>
  );
}
