import Image from "next/image";
import { ClipboardText, SealCheck, ShieldCheck, UsersThree } from "@phosphor-icons/react/dist/ssr";
import { MotionToggle } from "./MotionToggle";
import { RobotModel } from "./RobotModel";
import { Corners, PrimaryButton, Label, LineButton } from "./ui";

const models = [
  { file: "openai", name: "OpenAI" },
  { file: "anthropic", name: "Anthropic" },
  { file: "googlegemini", name: "Google Gemini" },
  { file: "openrouter", name: "OpenRouter" },
  { file: "deepseek", name: "DeepSeek" },
  { file: "xai", name: "xAI" },
  { file: "ollama", name: "Ollama" },
  { file: "github", name: "GitHub Models" },
];

// A goal's journey as status chips riding an orbit around the robot: brief, team, review, your approval.
const chips = [
  { label: "Brief written", icon: <ClipboardText size={13} weight="bold" /> },
  { label: "Team assigned", icon: <UsersThree size={13} weight="bold" /> },
  { label: "Checked by Nova", icon: <ShieldCheck size={13} weight="bold" /> },
  { label: "Ready for your OK", icon: <SealCheck size={13} weight="bold" /> },
];

/** Staggered arrival on load: rises and sharpens from a blur, in order (see .step-in). */
const at = (i: number) => ({ "--i": i }) as React.CSSProperties;

/** The dusk hero: headline on the left, the 3D robot on the right, over the team network (see page.tsx). */
export function Hero() {
  return (
    <section className="relative flex flex-col" aria-labelledby="hero-title">
      {/* A soft dark floor so the words read over the field. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-night via-night/50 to-transparent" />

      <div className="relative grid flex-1 items-center gap-8 px-6 pb-5 pt-12 sm:px-10 md:grid-cols-[1.05fr_0.95fr] md:gap-4 md:px-12 md:py-14 xl:px-16">
        <div className="relative z-20">
          <span style={at(0)} className="step-in block">
            <Label>Your AI workforce, in one place</Label>
          </span>
          <h1 id="hero-title" className="mt-6 font-display text-[clamp(3.6rem,7.2vw,7.2rem)] font-medium leading-[0.96] tracking-[-0.065em] text-cream">
            <span style={at(1)} className="lift inline-block">Hire</span>{" "}
            <span style={at(2)} className="lift inline-block">an</span>
            <br />
            <span style={at(3)} className="lift inline-block font-serif text-[1.12em] font-normal italic tracking-[-0.025em] text-lime">
              AI team
            </span>
          </h1>
          <p style={at(4)} className="step-in mt-6 max-w-[46ch] text-base leading-[1.65] text-cream/75 md:text-xl">
            Give your team a goal. Watch specialized AI companions plan, collaborate, and deliver work you can review and use.
          </p>
          <div style={at(5)} className="step-in mt-8 flex flex-wrap items-center gap-3">
            <PrimaryButton href="/sign-up">Create your team</PrimaryButton>
            <LineButton href="#product">See it work</LineButton>
          </div>
          <div className="mt-9 flex max-w-lg flex-wrap items-center gap-x-5 gap-y-3 border-t border-cream/15 pt-5 text-xs font-medium text-cream/70 sm:text-sm">
            <span className="inline-flex items-center gap-2"><UsersThree size={17} className="text-lime" /> Specialized agents</span>
            <span className="inline-flex items-center gap-2"><ShieldCheck size={17} className="text-lime" /> You approve the work</span>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-[550px] overflow-hidden rounded-2xl border border-cream/15 bg-night/40">
          <div className="relative z-10 flex items-center justify-between gap-2 border-b border-cream/10 px-4 py-3 sm:px-5">
            <span className="flex items-center gap-2 text-xs font-medium text-cream"><span className="size-2 rounded-full bg-lime" aria-hidden="true" /> Nova · Team lead</span>
            <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-haze">Team workflow</span>
          </div>
          <div className="relative mx-auto aspect-square w-full max-w-[450px] sm:aspect-[1.1/1]">
            <div aria-hidden="true" className="absolute inset-x-[20%] bottom-[6%] h-1/4 rounded-full bg-lime/10 blur-3xl" />
            <RobotModel className="peer absolute inset-0" chips={chips} />
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 grid place-items-center transition-opacity duration-500 peer-data-[ready=true]:opacity-0 motion-reduce:transition-none">
              <Image src="/companions/nova.svg" alt="" width={240} height={240} className="size-[55%] max-h-[240px] max-w-[240px] object-contain" />
            </div>
          </div>
          <div className="grid grid-cols-3 divide-x divide-cream/10 border-t border-cream/10 bg-night/60 text-center">
            {["Plan", "Collaborate", "Review"].map((step, i) => (
              <div key={step} className="px-2 py-3 sm:px-4"><span className="mr-1.5 font-mono text-[10px] text-lime">0{i + 1}</span><span className="text-xs font-medium text-cream/80 sm:text-sm">{step}</span></div>
            ))}
          </div>
        </div>
      </div>

      {/* One control for every moving thing on the page (WCAG 2.2.2). */}
      <div className="relative z-20 flex justify-end px-6 pb-6 sm:px-10 md:px-12 xl:px-16">
        <MotionToggle />
      </div>
    </section>
  );
}

export function Models() {
  return (
    <section aria-label="Bring your own models" className="relative border-b border-cream/10">
      <div className="grid grid-cols-4 lg:grid-cols-[220px_repeat(8,minmax(0,1fr))]">
        <p className="col-span-full flex flex-col justify-center gap-1 border-b border-cream/10 px-6 py-5 md:px-12 lg:col-span-1 lg:border-b-0 lg:border-r lg:px-8">
          <span className="text-sm font-medium text-cream">Bring your own AI</span>
          <span className="text-xs leading-relaxed text-haze">Connect your preferred models and compatible endpoints.</span>
        </p>
        {models.map((m) => (
          <div key={m.file} className="flex min-h-20 flex-col items-center justify-center gap-2 border-b border-r border-cream/10 px-1 py-3 text-center lg:min-h-24 lg:border-b-0">
            <Image src={`/logos/${m.file}.svg`} alt="" width={44} height={44} className="h-6 w-auto opacity-80 invert sm:h-7" />
            <span className="text-[10px] leading-tight text-haze sm:text-xs">{m.name}</span>
          </div>
        ))}
      </div>
      <Corners />
    </section>
  );
}
