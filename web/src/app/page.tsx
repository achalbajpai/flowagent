import Link from "next/link";
import { Kicker } from "@/components/brand/kicker";
import { HatchDivider } from "@/components/brand/hatch-divider";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme/theme-toggle";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-8 py-16">
      <header className="flex items-center justify-between">
        <Kicker>FlowAgent</Kicker>
        <ThemeToggle />
      </header>

      <HatchDivider className="my-10" />

      <h1 className="max-w-2xl text-5xl font-medium leading-[1.05]">
        Build AI agents by dragging nodes onto a canvas.
      </h1>
      <p className="mt-5 max-w-xl text-fg-muted">
        Wire up LLM calls, web search, code, and approvals. Run them as a live
        graph and expose every workflow as a tool your assistant can call.
      </p>

      <div className="mt-8 flex gap-3">
        <Link href="/app">
          <Button variant="primary">Open builder</Button>
        </Link>
        <Link href="/styleguide">
          <Button variant="secondary">Design system</Button>
        </Link>
      </div>
    </main>
  );
}
