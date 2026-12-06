---
name: Agent Harness
categories:
- ai-assisted-development
tags:
- agentic-ai
- runtime
- tooling
related:
- agent-handoff
- ai-coding-agent
code_lang: text
---

An **agent harness** is the software that turns a model into a working agent. It prepares the model’s input, exposes tools, checks requests to use them, and records what happened so the next turn can continue the task.

A coding agent’s harness can track the active checkout, keep a running task state, and enforce a limit on tool calls or time. Tool results, including errors, become observations that the model can use on its next turn.

**Study cue.** If the model asks to run a test, look to the harness to explain why the call was allowed, what actually ran, and how the result reached the next turn.

```text
User goal: fix the empty-input behavior.
Harness sends: goal, repository instructions, and available tools.
Model requests: read the parser test.
Harness checks and runs the read, then records the result.
Next model turn: use the test to identify the expected behavior.
```
