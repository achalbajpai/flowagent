from __future__ import annotations

from typing import Any

NODES: dict[str, dict[str, Any]] = {
    "trigger": {
        "does": "Optional start marker. Does nothing when the workflow runs.",
        "config": {"kind": "manual", "cron": ""},
    },
    "llm": {
        "does": "Calls the language model with promptTemplate as the user message. "
        "Writes the reply text to outputVar.",
        "config": {
            "systemPrompt": "You are a helpful assistant.",
            "promptTemplate": "{{input}}",
            "temperature": 0.7,
            "maxTokens": 1024,
            "outputVar": "llm",
        },
    },
    "search": {
        "does": "Searches the web. Writes {text, results} to outputVar, "
        "so {{search.text}} is a readable list of the results.",
        "config": {
            "queryTemplate": "{{input}}",
            "maxResults": 5,
            "searchDepth": "basic",
            "outputVar": "search",
        },
    },
    "code": {
        "does": "Runs Python in a sandbox with no network. Writes what it prints to outputVar. "
        "A {{var}} inside the code is escaped to sit inside a quoted string.",
        "config": {"code": "print('hello')", "timeoutSec": 10, "outputVar": "code"},
    },
    "http": {
        "does": "Sends an HTTP request. headers is a fixed JSON object written as a string, "
        "without templates. Writes the response body, up to 4000 characters, to outputVar.",
        "config": {
            "method": "GET",
            "urlTemplate": "https://api.example.com",
            "headers": "{}",
            "bodyTemplate": "",
            "outputVar": "http",
        },
    },
    "email": {
        "does": "Sends an email. Writes the send status to the var email.",
        "config": {"to": "", "subject": "Message from FlowAgent", "bodyTemplate": "{{input}}"},
    },
    "condition": {
        "does": "Evaluates a Python expression over input and the vars, "
        "like len(llm) > 200 or 'urgent' in llm. "
        "Needs one outgoing edge with sourceHandle true and one with sourceHandle false.",
        "config": {"expression": "True"},
    },
    "approve": {
        "does": "Pauses the run and emails approverEmail for a decision. Continues on the edge "
        "with sourceHandle true when approved and sourceHandle false when rejected.",
        "config": {
            "approverEmail": "",
            "message": "A workflow is waiting for your approval.",
            "timeoutHours": 24,
        },
    },
    "subworkflow": {
        "does": "Runs another of your workflows, found by its slug, with inputTemplate as its "
        "input. Writes that workflow's vars to outputVar.",
        "config": {"workflowSlug": "", "inputTemplate": "{{input}}", "outputVar": "subworkflow"},
    },
    "loop": {
        "does": "Runs the workflow workflowSlug once for each item of the list in the var "
        "itemsVar, up to 100 items. Writes the list of each run's vars to outputVar.",
        "config": {"itemsVar": "input", "workflowSlug": "", "outputVar": "loop"},
    },
    "merge": {
        "does": "Combines the vars named in sources, separated by commas. strategy object "
        "gives {name: value}, concat gives one list, first gives the first non-empty value.",
        "config": {"sources": "", "strategy": "object", "outputVar": "merge"},
    },
    "delay": {
        "does": "Waits the given number of seconds, from 1 to 3600.",
        "config": {"seconds": 5},
    },
    "transform": {
        "does": "Renders template with Jinja2, so filters and for loops work. "
        "Writes the text to outputVar.",
        "config": {"template": "{{ input }}", "outputVar": "transform"},
    },
    "rag": {
        "does": "mode store saves the text of textTemplate under namespace. mode retrieve "
        "writes {matches}, the topK stored texts closest to textTemplate, to outputVar.",
        "config": {
            "mode": "retrieve",
            "namespace": "default",
            "textTemplate": "{{input}}",
            "topK": 3,
            "outputVar": "rag",
        },
    },
}

RULES = [
    'A graph is {"nodes": [...], "edges": [...]}. A node is {"id", "type", '
    '"position": {"x", "y"}, "data": {"label", "config"}}. An edge is {"id", "source", '
    '"target"}, plus "sourceHandle" when it leaves a condition or approve node.',
    "A run starts at every node with no incoming edge and follows the edges. "
    "Cycles are not allowed.",
    "Text fields are templates. {{input}} is the run input. {{name}} is what a node wrote to "
    "outputVar name, and dots and [0] reach inside it, like {{search.results[0].url}}. "
    "Objects and lists render as JSON. {{credentials.slug}} is a secret saved in FlowAgent.",
    "config may only use the keys listed for its type. A key left out takes its default.",
]
