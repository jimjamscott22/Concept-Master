---
name: Context Compaction
categories:
- ai-assisted-development
tags:
- agentic-ai
- context
- workflow
related:
- agent-handoff
- agent-harness
- context-engineering
- context-window
code_lang: text
---

**Context compaction** condenses earlier messages and tool outputs so a long-running coding agent can keep working within its token budget.

A useful summary preserves the goal, constraints, decisions, changed files, check results, and open questions. Large logs and already resolved exploration can be summarized with enough detail to find the original evidence. Since summarization can lose detail, the agent should reopen the relevant file or rerun a check when the next decision depends on specifics.

**Study cue.** The summary describes earlier work. The checkout still contains the files that the agent needs to inspect.

```text
Before: many messages, several file reads, and a long test log.
Keep the goal: handle empty input without changing the public API.
Keep the state: parser updated, focused tests passed.
Keep the next step: rerun the full suite after reviewing the diff.
```
