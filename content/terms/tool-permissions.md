---
name: Tool Permissions
categories:
- ai-assisted-development
tags:
- agentic-ai
- permissions
- tooling
related:
- agent-harness
- ai-coding-agent
- human-in-the-loop
- tool-use
code_lang: text
---

**Tool permissions** govern the actions a coding agent may take. The agent requests an operation, and the surrounding runtime checks the tool, its arguments, and the current policy. A request may run, require human approval, or be denied.

Permissions and sandboxing address different questions. The permission policy decides whether a call may proceed. The sandbox restricts what a running command can access, such as writable directories or network destinations. Approval can authorize a request while other restrictions still apply.

**Study cue.** Identify the requested operation and its scope before deciding what an approval would cover.

```text
Illustrative policy
Read a repository file: allow.
Publish a commit to a shared branch: ask for approval.
Write outside the approved workspace: deny.
```
