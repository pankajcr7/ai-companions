import { useId } from "react";
import type { SVGProps } from "react";
import type { missions } from "./experience-data";

type Project = (typeof missions)[number]["slug"];
type Paint = (id: string) => string;
type Gradient = SVGProps<SVGLinearGradientElement> & { colors: string };

function Finish({ colors, ...props }: Gradient) {
  const swatches = colors.split(" ");
  return (
    <linearGradient {...props}>
      {swatches.map((color, i) => <stop key={i} offset={i / (swatches.length - 1)} stopColor={`#${color}`} />)}
    </linearGradient>
  );
}

function Coffee({ paint }: { paint: Paint }) {
  return (
    <>
      {/* The reflected light under the lip, and the glaze on the cup, pick up the dark table. */}
      <ellipse cx="167" cy="201" rx="137" ry="59" fill={paint("shadow")} />
      <ellipse cx="156" cy="190" rx="121" ry="56" fill="#696764" />
      <ellipse cx="156" cy="187" rx="122" ry="56" fill={paint("glaze")} />
      <ellipse cx="156" cy="184" rx="121" ry="55" fill={paint("saucer")} stroke="#fff" strokeOpacity=".62" />
      <ellipse cx="158" cy="183" rx="107" ry="49" fill={paint("well")} />
      <ellipse cx="168" cy="185" rx="92" ry="44" fill={paint("shadow")} />
      <ellipse cx="148" cy="188" rx="58" ry="24" fill="#4d4945" />
      <path d="M222 118C297 64 291 158 218 165" stroke="#3d3936" strokeWidth="19" fill="none" />
      <path d="M222 115C297 61 291 155 218 162" stroke={paint("handle")} strokeWidth="17" fill="none" />
      <path d="M237 100Q273 82 274 110" stroke="#fff" strokeOpacity=".92" strokeWidth="2" fill="none" />
      <path d="M55 85C55 153 87 205 147 205S239 153 239 85Z" fill={paint("glaze")} />
      <path d="M55 85C55 153 87 205 147 205S239 153 239 85Z" fill={paint("bounce")} />
      <path d="M62 99C60 131 80 174 97 182Q75 154 75 111Z" fill="#fff" opacity=".26" />
      <ellipse cx="147" cy="85" rx="92" ry="46.5" fill={paint("rim")} stroke="#fffcf5" strokeWidth="1.3" />
      <ellipse cx="147" cy="85" rx="85.5" ry="41" fill={paint("well")} />
      <ellipse cx="147" cy="88" rx="84" ry="38.5" fill={paint("crema")} />
      <ellipse cx="147" cy="88" rx="80" ry="36" stroke="#ffdc9b" strokeWidth="1.1" fill="none" opacity=".65" />
      <path d="M72 87C72 59 147 45 198 63M95 108C126 125 189 122 211 102" fill="none" stroke="#f4c381" strokeWidth="2.5" opacity=".48" />
      <g transform="translate(147 88) scale(1 .47) rotate(-26)" fill="#fff0cd">
        {Array.from({ length: 6 }, (_, i) => (
          <path key={i} transform={`translate(0 ${i * -8}) scale(${1 - i * .115})`}
            d="M0 42C-54 52-79 1-54-24C-60 3-39 22-13 29L0 37L13 29C39 22 60 3 54-24C79 1 54 52 0 42Z" />
        ))}
        <path d="M0 -51C-25-72-51-43-16-23Q-1-14 0 64Q5-11 17-23C50-44 27-72 0-51" />
      </g>
      <path d="M82 57Q113 39 155 42" stroke="#fff" strokeLinecap="round" strokeWidth="3" fill="none" />
      {[[53, 214, 25], [40, 195, -39], [241, 216, -25]].map(([x, y, r]) => (
        <g key={x} transform={`translate(${x} ${y}) rotate(${r})`}>
          <ellipse cx="3" cy="4" rx="12" ry="8" fill="#160c06" opacity=".55" />
          <ellipse rx="12" ry="8" fill={paint("bean")} />
          <path d="M-11 1Q-6-3 0 0T11-1" stroke="#261208" strokeWidth="2" fill="none" />
        </g>
      ))}
    </>
  );
}

function Weights({ paint }: { paint: Paint }) {
  return (
    <g transform="translate(160 131) rotate(-25)">
      <rect x="-95" y="-19" width="190" height="38" rx="8" fill={paint("chrome")} />
      {Array.from({ length: 25 }, (_, i) => (
        <path key={i} d={`M${(i - 12) * 3} -18l6 35m-7 0 6-35`} stroke="#18181a" opacity=".5" />
      ))}
      {[-100, 56].map((x) => (
        <g key={x}>
          <path d="M0-78H43V78H0A36 78 0 0 1 0-78" fill={paint("rubber")} />
          <ellipse cx="42" rx="36" ry="78" fill={paint("rim")} />
          <ellipse cx="42" rx="35" ry="76" fill={paint("steel")} />
          <ellipse cx="42" rx="30" ry="67" fill="none" stroke="#ff9a64" strokeWidth="3" />
          <ellipse cx="42" rx="24" ry="53" fill={paint("rubber")} />
          <ellipse cx="42" rx="21" ry="48" fill={paint("steel")} />
        </g>
      ))}
      <rect x="-66" y="-19" width="22" height="38" fill={paint("chrome")} />
      <ellipse cx="98" rx="12" ry="25" fill={paint("chrome")} />
      <ellipse cx="100" rx="7" ry="17" fill={paint("steel")} />
    </g>
  );
}

function Pastry({ paint }: { paint: Paint }) {
  return (
    <g transform="rotate(-13 160 150)">
      <ellipse cx="160" cy="172" rx="136" ry="68" fill={paint("glaze")} />
      <ellipse cx="160" cy="169" rx="136" ry="68" fill={paint("saucer")} stroke="white" />
      <ellipse cx="160" cy="167" rx="125" ry="60" fill={paint("well")} />
      <ellipse cx="161" cy="159" rx="118" ry="63" fill={paint("shadow")} />
      {[-1, 1].map((side) => (
        <g key={side} transform={`translate(160 0) scale(${side} 1)`}>
          <path d="M63 150Q114 211 121 188L108 124Z" fill={paint("crust")} />
          <path d="M51 137Q95 189 105 173Q127 150 101 105Z" fill={paint("crust")} />
          <path d="M28 138Q77 153 112 127Q104 87 78 77Z" fill={paint("crust")} />
          <path d="M-4 128Q67 138 92 91Q71 53 33 48Z" fill={paint("crust")} />
          <path d="M25 122Q67 114 83 87M57 140Q88 137 104 118M84 161L103 151" fill="none" stroke="#ffe3ac" strokeWidth="3" opacity=".72" />
        </g>
      ))}
      <path d="M126 129Q100 87 106 55Q146 25 214 56Q219 90 188 131Q152 151 126 129Z" fill={paint("crust")} />
      <path d="M116 63Q150 40 206 64M126 119Q150 130 190 117M124 111L131 116" stroke="#ffd299" strokeWidth="3" fill="none" />
    </g>
  );
}

function Checkout({ paint }: { paint: Paint }) {
  return (
    <>
      <path d="M105 86V61C105-11 191 6 191 67V90" fill="none" stroke={paint("handle")} strokeWidth="9" />
      <path d="M62 64L201 83L250 68L123 51Z" fill={paint("steel")} />
      <path d="M201 83L250 68L263 202L204 231Z" fill={paint("rubber")} />
      <path d="M226 81L230 185L262 202L230 190L205 228Z" fill="#fff" opacity=".14" />
      <path d="M62 64L201 83L204 231L49 201Z" fill={paint("saucer")} />
      <path d="M86 101V76C86 7 172 20 172 88V114" fill="none" stroke="#2e2a2a" strokeWidth="10" strokeLinecap="round" />
      <path d="M85 101V76C85 7 171 20 171 88V114" fill="none" stroke={paint("chrome")} strokeWidth="6" />
      <g transform="translate(190 176) skewY(-10)">
        <rect x="-35" y="-15" width="124" height="80" rx="10" fill={paint("steel")} stroke="#bcbabd" />
        <path d="M-34 6H88" stroke="#141516" strokeWidth="12" />
        <rect x="-22" y="25" width="22" height="16" rx="4" fill="#ffb27a" />
        <path d="M-22 52h74" stroke="#eee" strokeWidth="3" strokeDasharray="4 3" />
      </g>
    </>
  );
}

function Growth({ paint }: { paint: Paint }) {
  return (
    <>
      {[56, 104, 160].map((h, i) => (
        <g key={h} transform={`translate(${51 + 68 * i} ${218 - 12 * i})`}>
          <path d={`M0 0V-${h}l40 14V14Z`} fill={paint(i === 2 ? "handle" : "steel")} />
          <path d={`M40 14v-${h}l35-15V-1Z`} fill={paint(i === 2 ? "glaze" : "rubber")} />
          <path d={`M0 -${h}l40 14 35-15-40-14Z`} fill={i === 2 ? "#fff" : "#c5c8cc"} />
          <path d={`M0 -${h}l40 14 35-15M40 14v-${h}`} fill="none" stroke="white" opacity=".62" />
        </g>
      ))}
      <path d="M44 133L116 58L152 71L182 23M149 31L182 23L190 56" stroke="#ff9457" strokeWidth="10" fill="none" strokeLinejoin="round" />
    </>
  );
}

/** The same studio object appears on the brief and in its finished design. */
export function MissionObject({ project }: { project: Project }) {
  const prefix = useId();
  const paint = (name: string) => `url(#${prefix}-${name})`;
  const ObjectArt = { website: Coffee, mobile: Weights, campaign: Pastry, fix: Checkout, deck: Growth }[project];
  return (
    <svg viewBox="0 0 320 260" aria-hidden="true" className="mr-object">
      <defs>
        <Finish id={prefix + "-glaze"} colors="aba8a3 fffffd ece9e3 d0cdc6 8a8784 565450 8b8984" x2="100%" y2="18%" />
        <Finish id={prefix + "-handle"} colors="c6c2ba fffefa d4d2ce 77746f d9d8d5" x2="15%" y2="100%" />
        <Finish id={prefix + "-saucer"} colors="ffffff f6f5f1 bbb8b3 85827d f3f2ef" x2="92%" y2="62%" />
        <Finish id={prefix + "-rim"} colors="ffffff f9f8ef d3cfc5 eeeae2 fffffd" x2="66%" y2="100%" />
        <Finish id={prefix + "-well"} colors="a09b94 61605d c8c5bd fffefa" x2="4%" y2="100%" />
        <Finish id={prefix + "-chrome"} colors="343335 949495 fffefa 939293 18191b 515154 d6d6d5 5f5e60" x2="0" y2="100%" />
        <Finish id={prefix + "-rubber"} colors="99999a 27282a 121315 363739 17181a 08090a 37393a" x2="0" y2="100%" />
        <Finish id={prefix + "-steel"} colors="9f9fa1 48494c 252628 0d0e10" x2="80%" y2="80%" />
        <linearGradient id={prefix + "-bounce"} x2="0" y2="1">
          <stop offset=".4" stopColor="#251f18" stopOpacity="0" />
          <stop offset=".93" stopColor="#251f18" stopOpacity=".4" />
          <stop offset="1" stopColor="#fff9ef" stopOpacity=".4" />
        </linearGradient>
        <radialGradient id={prefix + "-crema"}>
          <stop stopColor="#e6aa65" /><stop offset=".7" stopColor="#b46937" />
          <stop offset=".89" stopColor="#884320" /><stop offset=".96" stopColor="#cc853e" />
          <stop offset="1" stopColor="#52240f" />
        </radialGradient>
        <radialGradient id={prefix + "-bean"} cx=".32" cy=".18" r=".78">
          <stop stopColor="#aa795a" /><stop offset=".34" stopColor="#633b24" /><stop offset="1" stopColor="#1c100c" />
        </radialGradient>
        <radialGradient id={prefix + "-crust"} cx=".38" cy=".26" r=".77">
          <stop stopColor="#fff1c9" /><stop offset=".23" stopColor="#e69f4d" /><stop offset=".62" stopColor="#9b4315" />
          <stop offset=".84" stopColor="#e28b36" /><stop offset="1" stopColor="#5a230a" />
        </radialGradient>
        <radialGradient id={prefix + "-shadow"}>
          <stop offset=".45" stopColor="#130d08" stopOpacity=".97" /><stop offset="1" stopColor="#0d0806" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ObjectArt paint={paint} />
    </svg>
  );
}
