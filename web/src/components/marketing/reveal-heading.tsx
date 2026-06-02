import { cn } from "@/lib/utils";

export function RevealHeading({
  lines,
  className,
  centered = false,
}: {
  lines: string[];
  className?: string;
  centered?: boolean;
}) {
  let index = 0;
  return (
    <h1 className={cn("font-bold tracking-[-0.035em]", className)}>
      {lines.map((line, li) => (
        <span key={li} className="block overflow-hidden pb-[0.05em]">
          <span
            className={cn(
              "flex flex-wrap gap-x-[0.25em]",
              centered && "justify-center",
            )}
          >
            {line.split(" ").map((word) => {
              const delay = index++ * 0.06;
              return (
                <span
                  key={`${word}-${delay}`}
                  data-word
                  className="inline-block animate-[word-rise_0.7s_cubic-bezier(0.2,0.7,0.2,1)_both]"
                  style={{ animationDelay: `${delay}s` }}
                >
                  {word}
                </span>
              );
            })}
          </span>
        </span>
      ))}
    </h1>
  );
}
