---
name: Worktree Isolation
categories:
- ai-assisted-development
tags:
- agentic-ai
- git
- workflow
related:
- agent-handoff
- ai-coding-agent
- git-stashing-and-worktrees
code_lang: bash
---

**Worktree isolation** gives a coding agent a separate Git working directory, usually on its own branch. The agent can edit and stage files there while a developer keeps a different branch checked out in the original directory.

Linked worktrees share a repository’s object database and refs, while each has its own files and index. They can still share external resources such as a database, network port, or global cache. Filesystem and network restrictions come from the runtime’s sandbox.

**Study cue.** Before editing, verify the worktree path and branch. Before integrating, review the diff against the intended base.

```bash
# From the main checkout, give the agent a separate branch and directory.
git worktree add -b feat/empty-search ../concept-empty-search HEAD

# Inspect the branch from that checkout.
git -C ../concept-empty-search status --short --branch
```
