import Link from "next/link";
import { ArrowRight, Globe } from "lucide-react";
import { Kicker } from "@/components/brand/kicker";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { HeroCanvas } from "@/components/marketing/hero-canvas";
import { Cursor } from "@/components/marketing/cursor";
import { RevealHeading } from "@/components/marketing/reveal-heading";
import { IsoCube } from "@/components/marketing/iso-cube";
import { NodeMarquee } from "@/components/marketing/node-marquee";
import { FeatureCell } from "@/components/marketing/feature-cell";
import { ApprovalVisual } from "@/components/marketing/approval-visual";
import { AppWindow } from "@/components/marketing/app-window";
import { Reveal } from "@/components/marketing/reveal";

const STEPS = [
  {
    n: "01",
    title: "Draw the graph",
    body: "Drop nodes on the canvas and connect them. What you draw is what executes. There is no DSL to learn.",
  },
  {
    n: "02",
    title: "Run it live",
    body: "Hit run and each node lights up as execution moves through it, streamed straight from the engine.",
    live: true,
  },
  {
    n: "03",
    title: "Call it from Claude",
    body: "Every workflow is registered as a tool, so your assistant can trigger it by name from a prompt.",
  },
];

export default function Home() {
  return (
    <main className="relative min-h-screen bg-bg">
      <Cursor />

      <div aria-hidden className="dot-bg pointer-events-none absolute inset-0 opacity-70" />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[600px]"
        style={{
          background:
            "radial-gradient(80% 60% at 30% 0%, var(--color-accent-tint) 0%, transparent 60%)",
          opacity: 0.5,
        }}
      />

      <header className="sticky top-4 z-50 px-4">
        <nav className="mx-auto flex w-full max-w-3xl items-center justify-between rounded-full border border-border/80 bg-bg/60 py-2 pl-4 pr-2 shadow-[0_8px_30px_-12px_rgba(0,0,0,0.25)] backdrop-blur-xl">
          <Link href="/" data-cursor className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-accent text-accent-fg">
              <span className="h-2 w-2 rounded-[2px] bg-accent-fg" />
            </span>
            <span className="text-sm font-bold tracking-tight">flowagent</span>
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link href="/app">
              <Button size="sm" data-cursor className="rounded-full">
                Open app
              </Button>
            </Link>
          </div>
        </nav>
      </header>

      <div className="relative">


        <section className="mx-auto flex w-full max-w-4xl flex-col items-center px-6 pt-24 text-center md:pt-32">
          <RevealHeading
            centered
            className="text-5xl leading-[0.98] md:text-[5.75rem]"
            lines={["Wire up an agent.", "Then watch it think."]}
          />
          <p className="mt-7 max-w-xl text-lg text-fg-muted">
            Draw a workflow on a canvas, run it as a live graph, and call it from
            Claude like any other tool. The drawing is the program.
          </p>
          <div className="mt-9">
            <Link href="/signup">
              <Button size="lg" data-cursor>
                Start building
                <ArrowRight size={16} />
              </Button>
            </Link>
          </div>
        </section>

        <section className="mx-auto w-full max-w-6xl px-6 pt-16 md:px-10">
          <div className="relative">
            <IsoCube className="absolute -right-4 -top-14 z-20 hidden md:block" />
            <AppWindow>
              <div className="h-115" data-cursor>
                <HeroCanvas />
              </div>
            </AppWindow>
          </div>
        </section>

        <div className="mx-auto mt-24 w-full max-w-6xl px-6 md:px-10">
          <NodeMarquee />
        </div>

        <section className="mx-auto mt-24 w-full max-w-6xl px-6 md:px-10">
          <Reveal>
            <div className="grid overflow-hidden rounded-xl border border-border md:grid-cols-3">
              {STEPS.map((s, i) => (
                <div
                  key={s.n}
                  className={i < STEPS.length - 1 ? "border-b border-border md:border-b-0 md:border-r" : ""}
                >
                  <FeatureCell n={s.n} title={s.title} body={s.body} live={s.live} />
                </div>
              ))}
            </div>
          </Reveal>
        </section>

        <section className="mx-auto w-full max-w-6xl px-6 py-28 md:px-10">
          <div className="relative overflow-hidden rounded-xl border border-border bg-surface p-10 md:p-16">
            <div
              aria-hidden
              className="absolute inset-0 opacity-50"
              style={{
                background:
                  "radial-gradient(60% 80% at 85% 50%, var(--color-accent-tint) 0%, transparent 60%)",
              }}
            />
            <div className="relative grid items-center gap-10 md:grid-cols-2">
              <div>
                <Kicker>Human in the loop</Kicker>
                <h2 className="mt-4 text-3xl font-bold tracking-tight md:text-4xl">
                  Pause for a human,
                  <br />
                  then pick up where it stopped.
                </h2>
                <p className="mt-5 max-w-md text-fg-muted">
                  Drop in an approval step and the run stops, emails whoever
                  needs to sign off, and resumes from the exact checkpoint when
                  they click. The state survives restarts.
                </p>
              </div>
              <ApprovalVisual />
            </div>
          </div>
        </section>

        <section className="mx-auto w-full max-w-6xl px-6 pb-32 md:px-10">
          <div className="flex flex-col items-center gap-7 text-center">
            <h2 className="max-w-2xl text-balance text-5xl font-bold leading-[1.0] tracking-[-0.03em] md:text-6xl">
              Open the canvas and build something.
            </h2>
            <Link href="/signup">
              <Button size="lg" data-cursor>
                Start building
                <ArrowRight size={16} />
              </Button>
            </Link>
          </div>
        </section>

        <footer className="border-t border-border">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-6 py-10 sm:flex-row sm:items-center sm:justify-between md:px-10">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-accent text-accent-fg">
                <span className="h-2 w-2 rounded-[2px] bg-accent-fg" />
              </span>
              <span className="text-sm font-bold tracking-tight">flowagent</span>
            </div>
            <div className="flex items-center gap-5 text-fg-muted">
              <Link
                href="https://achal.works"
                data-cursor
                aria-label="Portfolio"
                className="transition-colors hover:text-fg"
              >
                <Globe size={18} />
              </Link>
              <Link
                href="https://github.com/achalbajpai/flowagent"
                data-cursor
                aria-label="GitHub"
                className="transition-colors hover:text-fg"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                  <path d="M12 .5C5.37.5 0 5.78 0 12.29c0 5.2 3.44 9.6 8.21 11.16.6.11.82-.25.82-.56v-2.1c-3.34.71-4.04-1.58-4.04-1.58-.55-1.36-1.34-1.73-1.34-1.73-1.09-.73.08-.72.08-.72 1.2.08 1.83 1.22 1.83 1.22 1.07 1.8 2.81 1.28 3.5.98.11-.76.42-1.28.76-1.57-2.67-.3-5.47-1.31-5.47-5.84 0-1.29.47-2.34 1.23-3.17-.12-.3-.53-1.52.12-3.16 0 0 1-.32 3.3 1.21a11.5 11.5 0 0 1 6 0c2.29-1.53 3.29-1.21 3.29-1.21.65 1.64.24 2.86.12 3.16.77.83 1.23 1.88 1.23 3.17 0 4.54-2.81 5.53-5.49 5.83.43.37.81 1.1.81 2.22v3.29c0 .31.22.68.83.56A12.02 12.02 0 0 0 24 12.29C24 5.78 18.63.5 12 .5Z" />
                </svg>
              </Link>
            </div>
          </div>
        </footer>
      </div>
    </main>
  );
}
