import "./landing.css";
import "./landing-simple.css";
import "./landing-slate-inspired.css";
import "./landing-capabilities.css";
import "./landing-companion-hero.css";
import "./landing-companion-handoff.css";
import { ArrowUpRight, Plus } from "@phosphor-icons/react/dist/ssr";
import { CapabilityGallery } from "@/components/landing/CapabilityGallery";
import { CompanionHero } from "@/components/landing/CompanionHero";
import { CompanionHandoff } from "@/components/landing/CompanionHandoff";
import { NovaStudio } from "@/components/landing/Studio";
import { Logo } from "@/components/landing/ui";
import { WakeServer } from "@/components/landing/WakeServer";

export const metadata = {
  title: "Agent Company | An AI team for your projects",
  description: "Create motion graphics, edit footage, generate images, update an existing project, and build full-stack websites with your AI team.",
};

const roles = [
  ["Nova", "Team lead", "Makes the plan and assigns tasks."],
  ["Lina", "Designer", "Designs the website layout."],
  ["Sana", "Developer", "Builds the pages."],
  ["Mei", "Tester", "Checks the result and writes review notes."],
] as const;

const questions = [
  ["Can I try it without an account?", "Yes. You can explore the examples on this page without signing in. These previews don’t run live AI agents."],
  ["How is it different from a single AI assistant?", "Nova splits the work between AI teammates. You can see who did each task and open the files they produced."],
  ["Can I start with my own files?", "Yes. Upload a project folder or ZIP. The team reads it before suggesting changes."],
  ["Who decides which changes to keep?", "You do. Review the proposed edits and choose which ones to apply or skip."],
  ["Can teammates use different AI models?", "Yes. You can choose a model for each AI teammate from the providers you’ve connected."],
] as const;

function Signup({ secondary = false }: { secondary?: boolean }) {
  return (
    <a href="/sign-up" className={secondary ? "sl-btn sl-btn-outline" : "sl-btn"}>
      Create your team <ArrowUpRight size={16} aria-hidden="true" />
    </a>
  );
}

function Header() {
  const nav = [["#product", "Capabilities"], ["#team", "Team"], ["#faq", "FAQ"]] as const;
  return (
    <header className="sl-top">
      <div className="sl-wrap sl-header">
        <a href="#top" className="sl-brand" aria-label="Agent Company home"><Logo /></a>
        <nav aria-label="Main">{nav.map(([href, title]) => <a key={href} href={href}>{title}</a>)}</nav>
        <div className="sl-account"><a href="/sign-in">Sign in</a><Signup /></div>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <>
      <CompanionHero />
      <CompanionHandoff />
    </>
  );
}

function Team() {
  return (
    <section className="sl-wrap sl-section sl-team" id="team" aria-labelledby="sl-team-title">
      <div>
        <div className="sl-sec-head">
          <h2 id="sl-team-title">Who does the work?</h2>
          <p>Nova leads the AI team. Specialists design, build, and check the work.</p>
        </div>
        <ul className="sl-roles">
          {roles.map(([name, role, task]) => <li key={name}><strong>{name}</strong><span>{role}</span><p>{task}</p></li>)}
        </ul>
      </div>
      <figure className="sl-nova">
        <div className="sl-nova-image"><NovaStudio /></div>
        <figcaption><strong>Nova</strong><span>AI team lead</span></figcaption>
      </figure>
    </section>
  );
}

function FAQ() {
  return (
    <section className="sl-faq sl-section" id="faq" aria-labelledby="sl-faq-title">
      <div className="sl-wrap sl-faq-grid">
        <div className="sl-sec-head"><h2 id="sl-faq-title">Common questions</h2></div>
        <div className="sl-questions">
          {questions.map(([q, a], index) => (
            <details key={q} id={index === 4 ? "about" : undefined}>
              <summary>{q}<Plus size={18} aria-hidden="true" /></summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

function Closing() {
  return (
    <section className="sl-join" id="early-access" aria-labelledby="sl-join-title">
      <div className="sl-wrap">
        <h2 id="sl-join-title">What would you give your AI team?</h2>
        <p>Start with a new request or bring an existing project.</p>
        <Signup />
      </div>
    </section>
  );
}

export default function Home() {
  return (
    <div className="ac-landing sl-landing sf-landing" id="top">
      <WakeServer />
      <a className="sl-skip" href="#main-content">Skip to content</a>
      <Header />
      <main id="main-content" tabIndex={-1}>
        <Hero /><CapabilityGallery /><Team /><FAQ /><Closing />
      </main>
      <footer className="sl-footer">
        <div className="sl-wrap">
          <a href="#top" className="sl-brand" aria-label="Agent Company home"><Logo /></a>
          <nav aria-label="Product"><a href="#product">Capabilities</a><a href="#team">Team</a><a href="#faq">FAQ</a></nav>
          <nav aria-label="Legal"><a href="/privacy">Privacy</a><a href="/terms">Terms</a></nav>
        </div>
      </footer>
    </div>
  );
}
