"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Plus } from "lucide-react";
import { createWorkflow } from "@/lib/workflow/actions";
import { Button } from "@/components/ui/button";

export function CreateWorkflowButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function onClick() {
    startTransition(async () => {
      const id = await createWorkflow("Untitled workflow");
      router.push(`/app/${id}`);
    });
  }

  return (
    <Button size="sm" onClick={onClick} disabled={pending}>
      <Plus size={14} />
      New workflow
    </Button>
  );
}
