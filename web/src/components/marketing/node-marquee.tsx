import { Bot, Search, Code2, Globe, Mail, GitBranch, UserCheck } from "lucide-react";

const NODES = [
  { icon: Search, label: "Search" },
  { icon: Bot, label: "LLM" },
  { icon: Code2, label: "Code" },
  { icon: Globe, label: "HTTP" },
  { icon: Mail, label: "Email" },
  { icon: GitBranch, label: "Condition" },
  { icon: UserCheck, label: "Human approve" },
];

export function NodeMarquee() {
  const row = [...NODES, ...NODES];
  return (
    <div className="relative overflow-hidden border-y border-border py-5">
      <div
        className="flex w-max gap-3 animate-[marquee_28s_linear_infinite]"
        style={{ willChange: "transform" }}
      >
        {row.map(({ icon: Icon, label }, i) => (
          <div
            key={`${label}-${i}`}
            className="flex shrink-0 items-center gap-2 rounded-md border border-border bg-surface px-4 py-2 text-sm"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded bg-accent-tint text-accent">
              <Icon size={14} />
            </span>
            {label}
          </div>
        ))}
      </div>
      <div className="pointer-events-none absolute inset-y-0 left-0 w-24 bg-linear-to-r from-bg to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 w-24 bg-linear-to-l from-bg to-transparent" />
    </div>
  );
}
