import "./landing.css";
import "./landing-simple.css";
import "./landing-slate-inspired.css";
import "./landing-capabilities.css";
import "./landing-companion-hero.css";
import "./landing-companion-handoff.css";
import "./landing-companion-benefits.css";
import "./landing-companion-faq.css";
import "./landing-companion-footer.css";
import Image from "next/image";
import { ArrowUp, ArrowUpRight, User } from "@phosphor-icons/react/dist/ssr";
import { CapabilityGallery } from "@/components/landing/CapabilityGallery";
import { CompanionHero } from "@/components/landing/CompanionHero";
import { CompanionBenefits } from "@/components/landing/CompanionBenefits";
import { CompanionHandoff } from "@/components/landing/CompanionHandoff";
import { Logo } from "@/components/landing/ui";
import { WakeServer } from "@/components/landing/WakeServer";

export const metadata = {
  title: "Agent Company | An AI team for your projects",
  description: "Create motion graphics, edit footage, generate images, update an existing project, and build full-stack websites with your AI team.",
};

const questions = [
  ["Can I try it without an account?", "Yes. You can explore the examples on this page without signing in. These previews don’t run live AI agents."],
  ["How is it different from a single AI assistant?", "Nova splits the work between AI teammates. You can see who did each task and open the files they produced."],
  ["Can I start with my own files?", "Yes. Upload a project folder or ZIP. The team reads it before suggesting changes."],
  ["Who decides which changes to keep?", "You do. Review the proposed edits and choose which ones to apply or skip."],
  ["Can teammates use different AI models?", "Yes. You can choose a model for each AI teammate from the providers you’ve connected."],
] as const;
const faqCompanions = ["rhea", "nova", "sana", "lina", "kofi"] as const;

function Signup({ secondary = false }: { secondary?: boolean }) {
  return (
    <a href="/sign-up" className={secondary ? "sl-btn sl-btn-outline" : "sl-btn"}>
      Create your team <ArrowUpRight size={16} aria-hidden="true" />
    </a>
  );
}

function Header() {
  const nav = [["#product", "Capabilities"], ["#faq", "FAQ"]] as const;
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

function FAQ() {
  return (
    <section className="aq-section" id="faq" aria-labelledby="aq-title">
      <header className="aq-intro">
        <h2 id="aq-title">Have<br className="aq-break" /> questions?</h2>
        <p>What to know before you start a project with Agent Company.</p>
      </header>
      <Image className="aq-garden" src="/hero-companions/faq-moss.webp" width={1100} height={619} alt="" unoptimized />
      <div className="aq-window">
        <div className="aq-window-bar" aria-hidden="true"><span /><span /><span /></div>
        <dl className="aq-chat" aria-label="Questions and answers">
          {questions.map(([q, a], index) => (
            <div className="aq-turn" key={q} id={index === 4 ? "about" : undefined}>
              <dt className="aq-question">
                <span>{q}</span>
                <i aria-hidden="true"><User size={17} /></i>
              </dt>
              <dd className="aq-answer">
                <Image src={`/hero-companions/${faqCompanions[index]}.webp`} width={50} height={50} alt="" unoptimized />
                <p>{a}</p>
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

const footerCrew = ["rhea", "sana", "nova", "lina", "kofi"] as const;
const footerLinks = [
  { label: "Product", links: [["#product", "Capabilities"], ["#benefits", "Benefits"], ["#faq", "FAQ"]] },
  { label: "Account", links: [["/sign-in", "Sign in"], ["/sign-up", "Create account"]] },
  { label: "Legal", links: [["/privacy", "Privacy"], ["/terms", "Terms"]] },
] as const;

function Closing() {
  return (
    <section className="cf-close" id="early-access" aria-labelledby="cf-title">
      <h2 id="cf-title">
        <span>Build your</span>{" "}
        <span>AI team.</span>
      </h2>
    </section>
  );
}

function LandingFooter() {
  return (
    <footer className="cf-footer">
      <div className="cf-main">
        <div className="cf-callout">
          <div className="cf-cast" aria-hidden="true">
            {footerCrew.map((slug) => (
              <span key={slug} className={"cf-companion cf-" + slug}>
                <Image src={`/hero-companions/${slug}.webp`} width={720} height={720} alt="" unoptimized />
              </span>
            ))}
          </div>
          <p>Bring an idea or a project you’ve already started.</p>
          <Signup />
        </div>
        {footerLinks.map(({ label, links }) => (
          <nav key={label} className="cf-group" aria-label={label}>
            <h3>{label}</h3>
            <ul>{links.map(([href, name]) => <li key={href}><a href={href}>{name}</a></li>)}</ul>
          </nav>
        ))}
        <div className="cf-moss" aria-hidden="true">
          <Image src="/hero-companions/faq-moss.webp" width={1100} height={619} alt="" unoptimized />
        </div>
      </div>
      <div className="cf-strip">
        <small>© {new Date().getUTCFullYear()} Agent Company</small>
        <a href="#top" className="sl-brand" aria-label="Agent Company home"><Logo /></a>
        <a className="cf-top" href="#top">Back to top <ArrowUp size={14} aria-hidden="true" /></a>
      </div>
    </footer>
  );
}

export default function Home() {
  return (
    <div className="ac-landing sl-landing sf-landing" id="top">
      <WakeServer />
      <a className="sl-skip" href="#main-content">Skip to content</a>
      <Header />
      <main id="main-content" tabIndex={-1}>
        <Hero /><CapabilityGallery /><CompanionBenefits /><FAQ /><Closing />
      </main>
      <LandingFooter />
    </div>
  );
}
