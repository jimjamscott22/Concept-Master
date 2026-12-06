---
name: Repository Instructions
categories:
- ai-assisted-development
tags:
- agentic-ai
- configuration
- workflow
related:
- agent-harness
- ai-coding-agent
- context-engineering
code_lang: markdown
---

**Repository instructions** are versioned guidance a coding agent reads while working in a project. They can describe how to build the app, where to put tests, and which conventions to follow. Examples include `AGENTS.md` and `CLAUDE.md`. Discovery, file names, and scoping depend on the tool.

Some tools support directory-level guidance for a specific part of a repository. A project-wide file might list the standard build commands, while frontend guidance describes how to check interactive changes. Keep instructions short and specific enough for someone to follow from a fresh checkout.

**Study cue.** Repository instructions describe recurring project practices. The current task supplies the requested outcome.

```markdown
# AGENTS.md

## Frontend checks
- Run npm run lint from the frontend directory.
- Run npm run build after changing components.
- Use the existing terms API for glossary data.
```
