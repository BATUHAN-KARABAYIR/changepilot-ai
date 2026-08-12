# SAP ChangePilot AI

### Multi-Agent SAP Transformation & Clean Core Assistant

> **An agentic AI system that analyzes SAP custom code, identifies dependencies, assesses Clean Core risks, recommends migration strategies, and generates technical specifications — all with human-in-the-loop approval.**

---

## Architecture Overview

```
                    ┌─────────────────┐
                    │ Fiori UI        │
                    │ Change Cockpit  │
                    └────────┬────────┘
                             │ OData V4
                             ▼
                    ┌─────────────────┐
                    │ SAP CAP         │
                    │ Change Service  │
                    └───────┬─────────┘
                            │
             ┌──────────────┼──────────────┐
             ▼              ▼              ▼
       Domain DB       Event Queue      Agent Runtime
       (SQLite)     (local-messaging)        │
                                  ┌──────────┼──────────┐
                                  ▼          ▼          ▼
                             Landscape   Clean Core  Solution
                               Agent      Agent      Agent
                                  │          │          │
                                  └──────────┼──────────┘
                                             ▼
                                      Specification
                                          Agent
                                             │
                                             ▼
                                        GenAI Hub
```

## Key Design Principle

```
DETERMINISTIC TOOLS  +  AI AGENTS  +  AUTOMATION
```

- **Tools** extract real data (parse ABAP, build dependency graphs, calculate risk scores)
- **Agents** interpret tool outputs and make recommendations
- **Automation** executes approved actions after human approval

## Agents

| Agent | Responsibility |
|-------|---------------|
| **Orchestrator** | Coordinates the full analysis pipeline |
| **Landscape Analyst** | Scans SAP packages, produces object inventory |
| **Dependency Analyst** | Builds dependency graph, finds critical paths |
| **Clean Core Analyst** | Assesses S/4HANA compliance, calculates risk scores |
| **Solution Architect** | Recommends migration strategy and target architecture |
| **Specification Writer** | Generates functional and technical specifications |

## Quick Start

```bash
# Clone and install
git clone <repo-url>
cd changepilot-ai
npm install

# Copy environment template
cp .env.example .env

# Start development server
npm run watch

# Server runs at http://localhost:4004
```

## Project Structure

```
changepilot-ai/
├── app/                          # Fiori Change Cockpit (Week 4)
│   └── change-cockpit/
├── db/
│   ├── schema.cds                # Domain model (10 entities)
│   ├── types.cds                 # Enum/code types
│   └── data/                     # Seed data (CSV)
├── srv/
│   ├── change-service.cds        # OData V4 service definition
│   ├── change-service.js         # Service handlers
│   ├── agents/                   # AI Agents
│   │   ├── orchestrator.js
│   │   ├── landscape-agent.js
│   │   ├── dependency-agent.js
│   │   ├── clean-core-agent.js
│   │   ├── architect-agent.js
│   │   └── specification-agent.js
│   ├── tools/                    # Deterministic Tools
│   │   ├── sap-parser.js
│   │   ├── dependency-graph.js
│   │   ├── risk-calculator.js
│   │   └── artifact-generator.js
│   └── ai/                       # AI Provider Layer
│       ├── provider.js
│       └── mock-provider.js
├── sample-sap/                   # Synthetic SAP landscape
│   ├── ZLEGACY_PROCUREMENT/      # 11 objects
│   └── ZSALES/                   # 5 objects
├── test/
├── docs/
│   └── architecture.md
└── package.json
```

## 20-Day Roadmap

| Week | Focus | Key Deliverables |
|------|-------|-----------------|
| **1** | SAP Landscape Intelligence | Parser, dependency engine, risk calculator |
| **2** | Multi-Agent AI | 5 specialist agents + orchestrator |
| **3** | Automation | Event-driven workflow, human approval, n8n |
| **4** | Enterprise Quality | Fiori UI, observability, testing, CI/CD |

## Technology Stack

- **Backend:** SAP CAP (Node.js) + CDS
- **Database:** SQLite (dev) / SAP HANA (prod)
- **AI:** SAP GenAI Hub / Mock Provider
- **Messaging:** CAP local-messaging → Event Mesh
- **UI:** SAP Fiori Elements
- **Testing:** Vitest

## License

Private — Internship Project
