"use client";

import { useEffect, useState } from "react";
import { Check, X } from "lucide-react";

const DISMISS_KEY = "flowagent_onboarding_dismissed";

interface Props {
  hasNode: boolean;
  hasEdge: boolean;
  hasRun: boolean;
}

export function OnboardingChecklist({ hasNode, hasEdge, hasRun }: Props) {
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    setDismissed(localStorage.getItem(DISMISS_KEY) === "1");
  }, []);

  function dismiss() {
    localStorage.setItem(DISMISS_KEY, "1");
    setDismissed(true);
  }

  const steps = [
    { label: "Add a node", done: hasNode },
    { label: "Connect two nodes", done: hasEdge },
    { label: "Run the workflow", done: hasRun },
    { label: "Publish to use it anywhere", done: false },
  ];

  if (dismissed || (hasNode && hasEdge && hasRun)) return null;

  return (
    <div className="absolute bottom-4 left-4 z-10 w-64 rounded-lg border border-border bg-surface p-4 shadow-[0_12px_40px_-12px_rgba(0,0,0,0.4)]">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-fg">Get started</span>
        <button onClick={dismiss} className="text-fg-muted hover:text-fg" aria-label="Dismiss">
          <X size={14} />
        </button>
      </div>
      <ul className="mt-3 space-y-2">
        {steps.map((step) => (
          <li key={step.label} className="flex items-center gap-2 text-xs">
            <span
              className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                step.done ? "border-ok bg-ok/20 text-ok" : "border-border text-transparent"
              }`}
            >
              <Check size={10} />
            </span>
            <span className={step.done ? "text-fg-muted line-through" : "text-fg"}>
              {step.label}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
