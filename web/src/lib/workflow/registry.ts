import {
  Bot,
  Search,
  Code2,
  Globe,
  Mail,
  GitBranch,
  UserCheck,
  type LucideIcon,
} from "lucide-react";
import { nodeConfigSchemas, type NodeType } from "./types";

type FieldKind = "text" | "textarea" | "number" | "select";

export interface FieldSpec {
  key: string;
  label: string;
  kind: FieldKind;
  options?: string[];
}

export interface NodeSpec {
  type: NodeType;
  label: string;
  icon: LucideIcon;
  description: string;
  fields: FieldSpec[];
  outputs: string[];
}

export const NODE_SPECS: Record<NodeType, NodeSpec> = {
  llm: {
    type: "llm",
    label: "LLM",
    icon: Bot,
    description: "Call Claude with a prompt",
    fields: [
      { key: "systemPrompt", label: "System prompt", kind: "textarea" },
      { key: "promptTemplate", label: "Prompt", kind: "textarea" },
      { key: "temperature", label: "Temperature", kind: "number" },
      { key: "maxTokens", label: "Max tokens", kind: "number" },
      { key: "outputVar", label: "Output variable", kind: "text" },
    ],
    outputs: ["out"],
  },
  search: {
    type: "search",
    label: "Search",
    icon: Search,
    description: "Web search via Tavily",
    fields: [
      { key: "queryTemplate", label: "Query", kind: "textarea" },
      { key: "maxResults", label: "Max results", kind: "number" },
      {
        key: "searchDepth",
        label: "Depth",
        kind: "select",
        options: ["basic", "advanced"],
      },
      { key: "outputVar", label: "Output variable", kind: "text" },
    ],
    outputs: ["out"],
  },
  code: {
    type: "code",
    label: "Code",
    icon: Code2,
    description: "Run sandboxed Python",
    fields: [
      { key: "code", label: "Python code", kind: "textarea" },
      { key: "timeoutSec", label: "Timeout (s)", kind: "number" },
      { key: "outputVar", label: "Output variable", kind: "text" },
    ],
    outputs: ["out"],
  },
  http: {
    type: "http",
    label: "HTTP",
    icon: Globe,
    description: "Make an HTTP request",
    fields: [
      {
        key: "method",
        label: "Method",
        kind: "select",
        options: ["GET", "POST", "PUT", "DELETE", "PATCH"],
      },
      { key: "urlTemplate", label: "URL", kind: "text" },
      { key: "headers", label: "Headers (JSON)", kind: "textarea" },
      { key: "bodyTemplate", label: "Body", kind: "textarea" },
      { key: "outputVar", label: "Output variable", kind: "text" },
    ],
    outputs: ["out"],
  },
  email: {
    type: "email",
    label: "Email",
    icon: Mail,
    description: "Send an email via Resend",
    fields: [
      { key: "to", label: "To", kind: "text" },
      { key: "subject", label: "Subject", kind: "text" },
      { key: "bodyTemplate", label: "Body", kind: "textarea" },
    ],
    outputs: ["out"],
  },
  condition: {
    type: "condition",
    label: "Condition",
    icon: GitBranch,
    description: "Branch on a Python expression",
    fields: [{ key: "expression", label: "Expression", kind: "text" }],
    outputs: ["true", "false"],
  },
  approve: {
    type: "approve",
    label: "Human approve",
    icon: UserCheck,
    description: "Pause for email approval",
    fields: [
      { key: "approverEmail", label: "Approver email", kind: "text" },
      { key: "message", label: "Message", kind: "textarea" },
      { key: "timeoutHours", label: "Timeout (hours)", kind: "number" },
    ],
    outputs: ["true", "false"],
  },
};

export function defaultConfig(type: NodeType): Record<string, unknown> {
  return nodeConfigSchemas[type].parse({});
}
