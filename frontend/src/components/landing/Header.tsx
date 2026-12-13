import { List } from "@phosphor-icons/react/dist/ssr";
import { Logo, PrimaryButton } from "./ui";

const links = [
  { href: "#product", label: "See it work" },
  { href: "#process", label: "How it works" },
  { href: "#use-cases", label: "Use cases" },
  { href: "#team", label: "Team" },
  { href: "#faq", label: "FAQ" },
];

export function Header() {
  return (
    <header>
      {/* Sits on the night sky with the hero (see page.tsx). */}
      <div className="relative flex min-h-[72px] items-center justify-between gap-4 border-b border-cream/10 px-6 sm:px-10 md:px-12 xl:px-16">
        <a href="#top" aria-label="Agent Company home" className="relative flex shrink-0 items-center py-3">
          <Logo className="!text-cream" />
        </a>
        <nav aria-label="Main" className="hidden items-center gap-5 xl:flex xl:gap-7">
          {links.map((l) => (
            <a key={l.href} href={l.href} className="whitespace-nowrap py-3 text-sm font-medium text-cream/65 transition-colors hover:text-cream">
              {l.label}
            </a>
          ))}
        </nav>
        <div className="relative flex shrink-0 items-center gap-3 sm:gap-5">
          <a href="/sign-in" className="hidden text-sm font-medium text-cream hover:text-cream/80 sm:block">
            Sign in
          </a>
          <div className="hidden md:block">
            <PrimaryButton href="/sign-up" icon={false}>
              Create your team
            </PrimaryButton>
          </div>
          {/* Mobile menu: native disclosure, no JS. */}
          <details className="relative xl:hidden">
            <summary aria-label="Open menu" className="grid size-11 cursor-pointer place-items-center rounded-[10px] border border-cream/30 text-cream">
              <List size={20} />
            </summary>
            <nav aria-label="Mobile" className="absolute right-0 top-14 z-30 w-60 rounded-[14px] border border-cream/15 bg-deep p-2 text-cream shadow-2xl">
              {[...links, { href: "/sign-in", label: "Sign in" }].map((l) => (
                <a key={l.href} href={l.href} className="block rounded-[8px] px-3 py-2.5 text-sm font-medium hover:bg-cream/10">
                  {l.label}
                </a>
              ))}
              <a href="/sign-up" className="mt-1 block rounded-[8px] bg-lime px-3 py-2.5 text-center text-sm font-semibold text-night">
                Create your team
              </a>
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
