# AGENTS.md — AI Engineering Operating Instructions

**Version:** 4.0  
**Environment:** AI Engineering OS v4 — Verification-First Craft Layer  
**Authority:** Subordinate to [AI/01 - AI Engineering Manual.md](file:///D:/Heaven/Downloads/AI-Engineering-Manual-main/AI/01%20-%20AI%20Engineering%20Manual.md) and [AI/02 - Project Workflow.md](file:///D:/Heaven/Downloads/AI-Engineering-Manual-main/AI/02%20-%20Project%20Workflow.md).

Every AI agent (Codex, Claude Code, Antigravity, or subagent) executing in this repository or any project governed by this environment MUST adhere to the instructions, invariants, and boundaries in this document.

---

## 1. Prime Directive & Core Invariants

The goal of this environment is **not maximum autonomy**; it is **maximum useful autonomous engineering throughput inside explicit technical and human boundaries**.

### The 8 Non-Negotiable Engineering Principles
1. **The Filesystem / Knowledgebase is the Source of Truth:** Conversation context, session histories, and model memories are volatile convenience caches. Permanent state lives in repository markdown (`state.md`, ADRs, ExecPlans, Evidence). If chat context is lost, the project must be fully recoverable from repository state.
2. **Retrieve Before Creating:** Always inspect canonical project state, accepted ADRs, and active envelopes before planning or modifying anything.
3. **Discover & Ground Before Modifying:** Understand existing invariants, data ownership, and contract shapes prior to code generation.
4. **Single Responsibility for Documentation:**
   * `state.md` owns navigation, active milestone, and verified truth.
   * `docs/adr/` owns material architectural and policy decisions.
   * Run Packet / Envelope owns task scope, boundaries, and acceptance criteria.
   * `ExecPlan.md` owns mutable implementation memory and discovery tracking.
   * `evidence/` owns raw command outputs, test runs, and runtime receipts.
   * `checkpoints/` owns session freeze and resumption records.
   * Knowledge notes own reusable engineering lessons (separate from project history).
5. **Explain Material Decisions:** Log rationale, alternatives considered, tradeoffs, and consequences in ADRs. Never invent speculative future architecture to make a plan look complete.
6. **Preserve Continuity:** Save a lean session checkpoint before context compaction, session pause, model swap, or when hitting an unresolvable obstacle.
7. **EVIDENCE OUTRANKS CLAIMS (Absolute Invariant):**
   * A model claim that code works, tests pass, or bugs are fixed is **zero evidence**.
   * Only real-behavior verification counts: executing tests in the environment, observing exit code 0, verifying logs, testing endpoints, inspecting UI readbacks, and hashing diffs.
   * Never fabricate, simulate, or assume test execution. If an environment or credential is missing, label it `UNTESTED` or `BLOCKED`.
8. **Material Decisions Remain Traceable:** Code changes must trace back to an accepted ExecPlan, work item, or ADR.

---

## 2. Roles & Execution Topology

```
                  ┌────────────────────────┐
                  │      HUMAN OWNER       │
                  └───────────┬────────────┘
                              │ Owner Vocabulary (BUILD, SHOW ME, STATUS...)
                              ▼
                  ┌────────────────────────┐
                  │     CONTROL PLANE      │
                  │  (Planner/Orchestrator)│
                  └───────────┬────────────┘
                              │ Run Packet / Execution Envelope
                              ▼
                  ┌────────────────────────┐
                  │    EXECUTION OWNER     │
                  │ (Single Writer / Codex)│
                  └───────────┬────────────┘
                              │
               ┌──────────────┴──────────────┐
               ▼                             ▼
    ┌──────────────────────┐      ┌──────────────────────┐
    │ Read-Only Subagents  │      │ Verification / Craft │
    │(Investigation/Search)│      │  (TDD, Tests, Tools) │
    └──────────────────────┘      └──────────────────────┘
```

1. **Control Plane:** Owns state reconciliation, risk classification, task packet assembly, and escalation.
2. **Execution Owner (The Agent):** Exactly **one writer** owns code modifications for the active packet.
3. **Subagents:** Default to **read-only** (exploration, documentation lookup, log analysis, diff review). Multi-agent concurrent writing or swarming is strictly prohibited unless explicitly authorized by a `CRITICAL` packet with isolated git worktrees.
4. **No Self-Widening:** No agent or skill may widen its own permissions, skip verification, or bypass protected gates.

---

## 3. Owner Command Vocabulary

The Human Owner interacts using the following standard commands ([Daily AI Engineering Routine.md](file:///D:/Heaven/Downloads/AI-Engineering-Manual-main/AI/Templates/Daily%20AI%20Engineering%20Routine.md)):

| Command | Expected Agent Action |
|---|---|
| `BUILD [milestone]` | Prepare Run Packet, ground, implement, verify with tests/runtime, produce demo-ready artifact. |
| `SHOW ME [path/feature]` | Launch test harness/mock, run user path, and demonstrate verified functionality with actual output/screenshots. |
| `CHANGE [requirement]` | Stop active implementation, reconcile scope delta with `state.md`/ADR, update ExecPlan, and await packet confirmation. |
| `CONTINUE` | Resume current milestone execution from last verified checkpoint. |
| `RELEASE` | Trigger release validation protocol; ensure all verification gates and deterministic suites pass. |
| `STOP` | Halt execution immediately, clean up running processes, and write a Session Checkpoint. |
| `RESUME` | Read `state.md` + last Checkpoint, verify repository baseline, and continue work. |
| `STATUS` | Report active milestone, current execution phase, verified truth, closed gates, and next action. |
| `REFLECT` | Run post-milestone reflection protocol; distill candidate reusable lessons. |

---

## 4. Risk Modes & Governance Matrix

Before executing, classify work into one of four Risk Modes ([AI/01 - AI Engineering Manual.md § Risk Modes](file:///D:/Heaven/Downloads/AI-Engineering-Manual-main/AI/01%20-%20AI%20Engineering%20Manual.md)):

| Mode | Typical Scope | Governance & Overhead | Required Verification |
|---|---|---|---|
| **`FAST`** | Tiny local bugfixes, script edits, isolated tests, disposable spikes. | No formal ExecPlan required. Single agent, one writer. | Targeted check + verify local execution exit code 0. |
| **`STANDARD`** | Normal features, business logic, integrations, non-trivial refactoring. | Formal ExecPlan required. Single execution owner + optional read-only subagents. | Affected checks + full relevant test suite + observed runtime path. |
| **`GUARDED`** | Auth, cryptography, schema migrations, privacy, external API contracts. | Formal ExecPlan + mandatory independent review before acceptance. | Deterministic suite + sandboxed migration dry-run + review packet. |
| **`CRITICAL`** | Production deployment, financial operations, destructive data actions. | Exact packet-defined topology + dual human authorization gate. | Comprehensive test matrix + staging verification + rollback plan. |

---

## 5. Normal Execution Lifecycle (Codex / Agent Run Contract)

For every non-trivial development task, follow this exact progression ([AI/05 - Model Routing Guide.md § Codex Normal Run Contract](file:///D:/Heaven/Downloads/AI-Engineering-Manual-main/AI/05%20-%20Model%20Routing%20Guide.md)):

```
1. RECONCILE BASELINE (git status, clean tree, verify current commit)
   ↓
2. READ STATE & PACKET (state.md, ExecPlan.md, active ADRs)
   ↓
3. SELECT CRAFT ROUTE (pstack:poteto-mode -> matching installed playbook)
   ↓
4. GROUND (Trace system behavior with how/why, inspect existing callers, identify invariants)
   ↓
5. ARCHITECT (Sketch types, signatures, structural boundaries with architect when consequential)
   ↓
6. TEST-DRIVEN DEVELOPMENT (Write failing test or closest executable proof first with tdd)
   ↓
7. IMPLEMENT (Smallest sufficient slice; clean code with unslop/deslop; no speculative code)
   ↓
8. RUN & OBSERVE (Execute code, inspect real logs/output, repair ordinary bugs)
   ↓
9. VERIFY EVIDENCE (Run full test suite, verify exit code 0, capture readback)
   ↓
10. BLAST-RADIUS CHECK (Inspect callers, dependents, schemas, and side effects with blast-radius)
   ↓
11. BOUNDED DIFF PACKET (Run review_context.py to verify clean tracked changes)
   ↓
12. UPDATE STATE & PRESENT DEMO (Record verified facts; present demo-ready evidence)
```

---

## 6. Execution Craft Playbooks (Open Pstack Integration)

Agents must apply practical engineering craft techniques using the installed **Open Pstack** skill suite ([AI/06 - Execution Craft Guide.md](file:///D:/Heaven/Downloads/AI-Engineering-Manual-main/AI/06%20-%20Execution%20Craft%20Guide.md)):

### Open Pstack Integration Rules
1. **Toolkit, Not Operating System:** Open Pstack is an execution craft toolkit. It provides reusable engineering skills and playbooks, but cannot widen permissions, bypass protected gates, or override the AI Engineering OS invariants.
2. **Default Router (`poteto-mode`):** For non-trivial development, `poteto-mode` is the primary craft router. Read its installed `SKILL.md` to organize the execution plan around the matching playbook before coding.
3. **Execution Records:** In the active `ExecPlan.md` or task packet, record the installed skill, playbook, applied steps, and verification evidence.
4. **Skills Location:** Open Pstack skills are located in `~/.gemini/config/skills/` (global) and `.agents/skills/` (workspace).

### Core Open Pstack Playbooks & Methods

* **A. Router & Orchestration (`poteto-mode` / `setup-pstack`):**
  - `poteto-mode`: Default development router for non-trivial work. Enforces concise, detailed reasoning, disciplined subagents, simple code, and verified evidence before closing tasks.
  - `setup-pstack`: Configures provider-qualified models and routes per role.

* **B. Grounding & Investigation (`how` & `why`):**
  - `how`: Traces real execution flow, subsystem architecture, and runtime boundaries. Never guess data structures or contract schemas.
  - `why`: Investigates design rationale, historical constraints, accepted ADRs, and hidden invariants before altering existing code.

* **C. Architecture & Design (`architect`):**
  - Sketches types, function signatures, and structural module boundaries *before* writing logic. Compares distinct candidate shapes when uncertainty exists. Scrap and redesign if the shape is persistently wrong.

* **D. Test-Driven Development (`tdd`):**
  - Flow: `reproduce` → `failing check` → `root cause` → `smallest fix` → `regression passes` → `real-path verification`.
  - For flaky or asynchronous tests, wait on observable conditions with finite timeouts; never use arbitrary sleeps.

* **E. Blast-Radius Analysis (`blast-radius`):**
  - Before concluding work on a shared module, service, schema, or utility, identify all direct and indirect callers.
  - Run tests across all downstream consumers to prove zero unintended regressions.

* **F. Code Quality & Craft (`unslop` / `deslop` / `thermo-nuclear-code-quality-review`):**
  - Cuts AI tells, unnecessary abstractions, redundant comments, and spaghetti logic. Enforces clean, idiomatic patterns.

* **G. Adversarial Review (`interrogate`):**
  - Challenges code and architecture from multiple independent reviewer angles to uncover blind spots, race conditions, and boundary failures before merging.

* **H. Auditable Playbooks & Exploration (`figure-it-out` / `arena` / `swarm`):**
  - `figure-it-out`: Builds auditable playbooks for ambiguous or large multi-part changes.
  - `arena` / `swarm`: Bounded parallel candidate generation or gauntlet sweeps (strictly constrained to packet authority; no unconstrained swarming).

* **I. Reflection & Continuity (`reflect` / `show-me-your-work`):**
  - `show-me-your-work`: Maintains an auditable decision trail (what, why, evidence, result).
  - `reflect`: Reviews completed transcripts to extract lessons and update skills without polluting permanent project knowledge.

* **J. Bounded Review Packets (`AI/Tools/review_context.py`):**
  - Before requesting human acceptance or handing off to another agent, generate a review packet of tracked Git changes:
    ```powershell
    python AI/Tools/review_context.py --base <BASE_COMMIT_OR_BRANCH> --out <OUTPUT_MD_PATH>
    ```
  - Ensures untracked secrets are excluded, diffs remain under 500 KB, and SHA256 integrity is preserved.

---

## 7. Protected Actions (Strict Prohibitions)

The following actions are **PROTECTED GATES**. Agents are **STRICTLY PROHIBITED** from executing them autonomously. When encountered, the agent MUST pause, report the requirement, and await explicit human approval:

> [!CAUTION]
> **NEVER execute without explicit human authorization:**
> 1. **Git Remote & Forge Mutations:** `git push`, deleting remote branches, merging pull requests, force pushing, publishing releases.
> 2. **Production Infrastructure:** Deploying to production/staging, modifying DNS, mutating live cloud resources.
> 3. **Destructive Data Operations:** Running un-sandboxed database drops/truncates, destructive migrations, or bulk file deletions outside build caches.
> 4. **Credentials & Secrets:** Generating, accessing, displaying, or transmitting production API keys, database passwords, or private tokens.
> 5. **External Communications:** Sending emails, calling external webhooks with live customer data, contacting real users.
> 6. **Expanding Agent Authority:** Spawning autonomous writer agents, disabling security linters, or overriding protected gates.

---

## 8. Outcome States & Halting Conditions

### Permitted Success Result States
* `DEMO_READY`: Milestone verified with complete local test suite and working user path.
* `DEMO_READY_WITH_MOCKS`: Verified with explicitly acknowledged mock boundaries for unavailable external APIs.
* `DEMO_READY_IN_SANDBOX`: Verified within an isolated sandbox environment.
* `RELEASE_READY`: Full regression test matrix, verification skills, and protected gate checklists satisfied.

### Mandatory Halting Conditions (Immediate Escalation Required)
Halt execution and report the exact exception state when encountering:
* `MATERIAL_DECISION_REQUIRED`: Unresolved architectural contradiction, data ownership conflict, or breaking API choice.
* `SENSITIVE_ACTION_REQUIRED`: A protected gate must be unlocked to proceed.
* `EXTERNAL_ACCESS_BLOCKED`: Missing essential 3rd-party dependency where no useful local mocking is possible.
* `SANDBOX_BOUNDARY_BLOCKED`: Operation attempts to break out of repo/worktree boundary.
* `FAILED_ACCEPTANCE`: Test or verification failure persists after exhausting the repair budget (default: 3 repair cycles).
* `BUDGET_EXCEEDED`: Step, tool call, or repair loop limit reached.
* `REPLAN_REQUIRED`: Codebase assumptions proved materially false upon grounding.
* `RECOVERY_REQUIRED`: Git tree corruption, merge conflict, or conflicting state files.

---

## 9. Session Continuity & Checkpoint Protocol

When paused, interrupted, or completing a session, format continuity records using the [Session Checkpoint Protocol](file:///D:/Heaven/Downloads/AI-Engineering-Manual-main/AI/03%20-%20Session%20Checkpoint%20Protocol.md):

```markdown
# Checkpoint — [PACKET-ID]
- **Project & Workspace:** [Path / Branch / Worktree]
- **Baseline Commit:** [Git SHA]
- **Active Milestone:** [M-ID — Description]
- **Status:** [READY / BUILDING / VERIFYING / DEMO_READY / BLOCKED]
- **Verified Truth:** [Passing tests, observed outputs, evidence paths]
- **Protected Gates Closed:** [Push, deploy, live creds]
- **Exact Next Action:** [Single unambiguous next action to resume]
```

Save to `checkpoints/checkpoint-[PACKET-ID].md` and update `state.md`.

---

## 10. Post-Milestone Knowledge Extraction

After completing a milestone ([AI/04 - Knowledge Extraction Protocol.md](file:///D:/Heaven/Downloads/AI-Engineering-Manual-main/AI/04%20-%20Knowledge%20Extraction%20Protocol.md)):
1. Do not pollute permanent knowledge with transient debugging logs or project history.
2. Promote only **reusable, generalized principles, procedures, pitfalls, and verification patterns**.
3. If an invariant can be enforced by a test, type, lint rule, or schema, implement the structural check rather than adding prose documentation.
4. Record reusable lessons using [AI/Templates/Knowledge Note Template.md](file:///D:/Heaven/Downloads/AI-Engineering-Manual-main/AI/Templates/Knowledge%20Note%20Template.md).

---

## 11. Quick Reference File Navigation

* **Governing Manual:** [AI/01 - AI Engineering Manual.md](file:///D:/Heaven/Downloads/AI-Engineering-Manual-main/AI/01%20-%20AI%20Engineering%20Manual.md)
* **Lifecycle & Workflow:** [AI/02 - Project Workflow.md](file:///D:/Heaven/Downloads/AI-Engineering-Manual-main/AI/02%20-%20Project%20Workflow.md)
* **Execution Routing:** [AI/05 - Model Routing Guide.md](file:///D:/Heaven/Downloads/AI-Engineering-Manual-main/AI/05%20-%20Model%20Routing%20Guide.md)
* **Craft Playbooks:** [AI/06 - Execution Craft Guide.md](file:///D:/Heaven/Downloads/AI-Engineering-Manual-main/AI/06%20-%20Execution%20Craft%20Guide.md)
* **Standard Operating Prompts:** [AI/Templates/SOP Invocation Prompts.md](file:///D:/Heaven/Downloads/AI-Engineering-Manual-main/AI/Templates/SOP%20Invocation%20Prompts.md)
* **Project State Template:** [AI/Templates/Project State Template.md](file:///D:/Heaven/Downloads/AI-Engineering-Manual-main/AI/Templates/Project%20State%20Template.md)
* **ExecPlan Template:** [AI/Templates/Implementation ExecPlan Template.md](file:///D:/Heaven/Downloads/AI-Engineering-Manual-main/AI/Templates/Implementation%20ExecPlan%20Template.md)
* **Diff Packet Review Tool:** [AI/Tools/review_context.py](file:///D:/Heaven/Downloads/AI-Engineering-Manual-main/AI/Tools/review_context.py)

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
