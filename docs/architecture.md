# SAP ChangePilot AI — Architecture Document

## 1. System Overview

ChangePilot AI is a **multi-agent SAP transformation assistant** that analyzes custom SAP code, identifies dependencies, assesses Clean Core compliance risks, recommends migration strategies, and generates technical specifications.

### Core Principle: Three-Layer Separation

```
┌─────────────────────────────────────┐
│         DETERMINISTIC TOOLS         │
│  Parser  │  Graph  │  Risk Calc     │
│  Real data, no hallucination        │
├─────────────────────────────────────┤
│            AI AGENTS                │
│  Interpret tool output              │
│  Generate recommendations           │
│  Produce specifications             │
├─────────────────────────────────────┤
│           AUTOMATION                │
│  Event-driven execution             │
│  Only after human approval          │
└─────────────────────────────────────┘
```

## 2. Data Flow

```
Change Request
      │
      ▼
SAP Landscape Scanner ──→ SAPObjects + Dependencies
      │
      ▼
┌────────────────────────────┐
│ Multi-Agent Orchestrator   │
└──────────────┬─────────────┘
               │
      ┌────────┼───────────┐
      ▼        ▼           ▼
 Landscape   Clean Core   Dependency
  Agent        Agent        Agent
      │        │           │
      └────────┼───────────┘
               ▼
       Solution Architect
             Agent
               │
               ▼
      Specification Agent
               │
               ▼
        HUMAN APPROVAL
               │
        ┌──────┴───────┐
        ▼              ▼
     Approve          Reject
        │
        ▼
 Automation Workflow
```

## 3. Domain Model (Entity Relationship)

```
ChangeRequests ─┬── SAPObjects ──── Dependencies
                ├── Findings
                ├── AgentRuns ───── AgentMessages
                ├── Recommendations ── GeneratedArtifacts
                ├── Approvals
                └── AuditEvents
```

### Key Entities

| Entity | Purpose |
|--------|---------|
| **ChangeRequests** | Root aggregate — analysis request with lifecycle status |
| **SAPObjects** | Individual ABAP/CDS/table objects discovered during scanning |
| **Dependencies** | Directed edges in the dependency graph between objects |
| **Findings** | Static analysis findings (ATC-like) with severity and category |
| **AgentRuns** | Execution records for each AI agent invocation |
| **AgentMessages** | Detailed conversation log within an agent run |
| **Recommendations** | AI-generated migration strategies requiring human approval |
| **GeneratedArtifacts** | Specification documents produced by the Specification Agent |
| **Approvals** | Human decisions (approve/reject/revision) on recommendations |
| **AuditEvents** | Immutable audit trail for compliance and debugging |

## 4. Agent Architecture

### Agent-Tool Pattern

Every agent follows the same pattern:

```
Agent receives task from Orchestrator
      │
      ▼
Agent calls DETERMINISTIC TOOL (parser, graph, calculator)
      │
      ▼
Agent receives REAL DATA from tool
      │
      ▼
Agent sends data + context to LLM for INTERPRETATION
      │
      ▼
Agent returns STRUCTURED JSON output
```

**The LLM never directly accesses SAP data.** It only sees pre-processed, sanitized outputs from deterministic tools.

### Clean Core Scoring Model

```
┌─────────────────────────┬────────┐
│ Component               │ Weight │
├─────────────────────────┼────────┤
│ ATC / Static Findings   │  35%   │
│ API / Extension Risk    │  25%   │
│ Dependency Complexity   │  15%   │
│ Modification Risk       │  10%   │
│ AI Semantic Assessment  │  15%   │
├─────────────────────────┼────────┤
│ TOTAL                   │ 100%   │
└─────────────────────────┴────────┘

Score → Risk Level:
  0–29   LOW
  30–49  MEDIUM
  50–74  HIGH
  75–100 CRITICAL
```

## 5. Security Principles

1. **No API secrets in code** — `.env` / destinations only
2. **Role-based access** — Consultant, Architect, Manager, Admin
3. **Agent cannot write** — No write operations without human approval
4. **LLM data sanitization** — No sensitive business data sent to LLM
5. **Audit everything** — Every action recorded in AuditEvents

## 6. Event-Driven Architecture

```
ChangeRequest.Created  →  Start Landscape Scan
Scan.Completed         →  Run Dependency Agent
Analysis.Completed     →  Generate Recommendation
Recommendation.Created →  WAIT FOR APPROVAL
Approval.Granted       →  Run Automation Workflow
```

Using CAP `local-messaging` in development, upgradeable to Event Mesh in production.

## 7. Technology Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Runtime | Node.js (ESM) | CAP 10 default, modern JS |
| Database | SQLite → HANA | Fast dev, production-ready |
| AI Provider | Mock → GenAI Hub | Test without API keys |
| Messaging | local-messaging | Event-driven without broker |
| Testing | Vitest | Modern, fast, ESM-native |
| UI | Fiori Elements | SAP standard, annotation-driven |
