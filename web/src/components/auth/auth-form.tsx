"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { signIn, signUp } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Kicker } from "@/components/brand/kicker";
import { Frame } from "@/components/brand/frame";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const isSignup = mode === "signup";
  const destination = params.get("from") ?? "/app";

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);

    const result = isSignup
      ? await signUp.email({ email, password, name })
      : await signIn.email({ email, password });

    setPending(false);
    if (result.error) {
      setError(result.error.message ?? "Something went wrong");
      return;
    }
    router.push(destination);
    router.refresh();
  }

  return (
    <main className="flex flex-1 items-center justify-center px-8 py-16">
      <Frame className="w-full max-w-sm p-8">
        <Kicker>{isSignup ? "Create account" : "Sign in"}</Kicker>
        <h1 className="mt-2 text-2xl font-medium">FlowAgent</h1>

        <form onSubmit={onSubmit} className="mt-6 space-y-3">
          {isSignup && (
            <Input
              placeholder="Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          )}
          <Input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <Input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={8}
            required
          />

          {error && <p className="text-sm text-err">{error}</p>}

          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? "…" : isSignup ? "Create account" : "Sign in"}
          </Button>
        </form>

        <p className="mt-5 text-sm text-fg-muted">
          {isSignup ? "Already have an account? " : "No account yet? "}
          <Link
            href={isSignup ? "/login" : "/signup"}
            className="text-accent hover:underline"
          >
            {isSignup ? "Sign in" : "Sign up"}
          </Link>
        </p>
      </Frame>
    </main>
  );
}
