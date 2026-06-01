export const dynamic = "force-dynamic";

import { requireUser } from "@/lib/session";
import { Kicker } from "@/components/brand/kicker";
import { HatchDivider } from "@/components/brand/hatch-divider";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { SignOutButton } from "@/components/auth/sign-out-button";

export default async function AppPage() {
  const user = await requireUser();

  return (
    <main className="mx-auto w-full max-w-4xl px-8 py-16">
      <header className="flex items-center justify-between">
        <Kicker>Workflows</Kicker>
        <div className="flex items-center gap-2">
          <span className="text-sm text-fg-muted">{user.email}</span>
          <ThemeToggle />
          <SignOutButton />
        </div>
      </header>

      <HatchDivider className="my-10" />

      <p className="text-fg-muted">No workflows yet.</p>
    </main>
  );
}
