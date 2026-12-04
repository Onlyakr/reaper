# Reaper

A small macOS tool (Tauri 2 + React + Rust) to Quit Apps, Kill the Process behind a Listening Port, and Kill any Process, from one window.

## Read only when the task needs it

- [CONTEXT.md](CONTEXT.md): domain words. Before naming anything.
- [docs/PRD.md](docs/PRD.md): what it does and does not do. Before deciding scope or behavior.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): stack, modules, commands, safety rules. Before Rust or IPC work.
- [DESIGN.md](DESIGN.md): mood, tokens, components, states. Before UI work.
- [docs/CONVENTIONS.md](docs/CONVENTIONS.md): git, code, tests. Before committing or writing tests.
- [docs/PLAN.md](docs/PLAN.md): what shipped and what is left. When picking work.
- [docs/adr/](docs/adr/): decisions expensive to reverse. Before changing Elevation or the stack.

## Always

- System calls live in Rust only. Never end a Protected Process.
- Run the `ready` check before calling work done.

## Agent skills

- Issue tracker: GitHub Issues on Onlyakr/reaper via `gh`. See `docs/agents/issue-tracker.md`.
- Triage labels: the five defaults. See `docs/agents/triage-labels.md`.
- Domain docs: single-context. See `docs/agents/domain.md`.
- UI work: use the `apple-design`, `emil-design-eng` and `shadcn` skills, and `animate` for motion.
