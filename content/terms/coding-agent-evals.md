---
name: Coding Agent Evals
categories:
- ai-assisted-development
tags:
- agentic-ai
- testing
- evaluation
related:
- agent-harness
- ai-coding-agent
code_lang: text
---

A **coding agent eval** measures how well an agent completes a repeatable programming task. An eval defines the starting repository revision, the task prompt, the available tools, and the checks used to judge the outcome.

For a bug-fix task, checks might include a regression test, the existing suite, and a review of whether the agent touched unrelated files. To compare two harness or model configurations, run the same tasks under comparable conditions and report how many passed, along with useful measures such as time or tool calls.

**Study cue.** One passing run demonstrates one outcome. A suite of representative tasks supports a stronger comparison.

```text
Task: fix a crash on an empty CSV file.
Fixture: start from the same pinned repository revision.
Pass: regression test passes and existing parser tests still pass.
Review: record unrelated changes and report the pass rate across tasks.
```
