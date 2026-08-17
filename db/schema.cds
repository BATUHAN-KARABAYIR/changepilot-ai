/**
 * SAP ChangePilot AI — Domain Schema
 *
 * Core domain model for the multi-agent SAP transformation assistant.
 * Models: Change Requests, SAP Objects, Dependencies, Findings,
 *         Agent Runs, Recommendations, Approvals, and Audit Trail.
 */
namespace changepilot;

using { cuid, managed } from '@sap/cds/common';
using {
  changepilot.types.ChangeStatus,
  changepilot.types.Priority,
  changepilot.types.RiskLevel,
  changepilot.types.ObjectType,
  changepilot.types.DependencyType,
  changepilot.types.DependencyStrength,
  changepilot.types.FindingSeverity,
  changepilot.types.FindingSource,
  changepilot.types.FindingCategory,
  changepilot.types.AgentStatus,
  changepilot.types.AgentName,
  changepilot.types.MessageRole,
  changepilot.types.MigrationStrategy,
  changepilot.types.MigrationComplexity,
  changepilot.types.ApprovalDecision,
  changepilot.types.ArtifactType,
  changepilot.types.ArtifactFormat,
  changepilot.types.AuditEventType
} from './types';


// ═══════════════════════════════════════════════
// CHANGE REQUESTS — Core business entity
// ═══════════════════════════════════════════════

/**
 * A Change Request represents a request to analyze and potentially
 * transform SAP custom code for Clean Core compliance.
 * This is the root aggregate that owns all analysis artifacts.
 */
entity ChangeRequests : cuid, managed {
  title           : String(200)   @mandatory;
  description     : String(5000);
  status          : ChangeStatus  default 'NEW';
  priority        : Priority      default 'MEDIUM';
  requestedBy     : String(100);
  overallRisk     : RiskLevel;
  packagePath     : String(500);

  /** Total counts — denormalized for dashboard performance */
  totalObjects    : Integer       default 0;
  criticalObjects : Integer       default 0;
  totalFindings   : Integer       default 0;

  // Compositions — owned by this Change Request
  objects         : Composition of many SAPObjects
                      on objects.changeRequest = $self;
  findings        : Composition of many Findings
                      on findings.changeRequest = $self;
  agentRuns       : Composition of many AgentRuns
                      on agentRuns.changeRequest = $self;
  recommendations : Composition of many Recommendations
                      on recommendations.changeRequest = $self;
  approvals       : Composition of many Approvals
                      on approvals.changeRequest = $self;
  auditEvents     : Composition of many AuditEvents
                      on auditEvents.changeRequest = $self;
}


// ═══════════════════════════════════════════════
// SAP OBJECTS — Scanned custom development objects
// ═══════════════════════════════════════════════

/**
 * Represents a single SAP custom development object
 * (ABAP class, CDS view, function module, table, etc.)
 * discovered during landscape scanning.
 */
entity SAPObjects : cuid, managed {
  changeRequest   : Association to ChangeRequests;
  objectName      : String(100)   @mandatory;
  objectType      : ObjectType    @mandatory;
  packageName     : String(100);
  sourcePath      : String(500);
  sourceCode      : LargeString;
  linesOfCode     : Integer       default 0;
  criticality     : RiskLevel;
  cleanCoreScore  : Integer;        // 0–100

  // Outgoing dependencies from this object
  outgoingDeps    : Composition of many Dependencies
                      on outgoingDeps.sourceObject = $self;
  // Incoming dependencies to this object
  incomingDeps    : Association to many Dependencies
                      on incomingDeps.targetObject = $self;
  // Findings for this object
  findings        : Association to many Findings
                      on findings.object = $self;
}


// ═══════════════════════════════════════════════
// DEPENDENCIES — Object relationship graph
// ═══════════════════════════════════════════════

/**
 * Represents a dependency relationship between two SAP objects.
 * Forms the edges of the dependency graph.
 */
entity Dependencies : cuid {
  sourceObject    : Association to SAPObjects   @mandatory;
  targetObject    : Association to SAPObjects   @mandatory;
  dependencyType  : DependencyType              @mandatory;
  strength        : DependencyStrength          default 'MODERATE';
  /** The specific reference in source code that creates this dependency */
  reference       : String(500);
  lineNumber      : Integer;
}


// ═══════════════════════════════════════════════
// FINDINGS — Static analysis results
// ═══════════════════════════════════════════════

/**
 * A finding from static analysis, Clean Core checks,
 * or AI assessment. Linked to a specific SAP object.
 */
entity Findings : cuid, managed {
  changeRequest   : Association to ChangeRequests;
  object          : Association to SAPObjects   @mandatory;
  source          : FindingSource               @mandatory;
  severity        : FindingSeverity             @mandatory;
  category        : FindingCategory;
  title           : String(200)                 @mandatory;
  description     : String(2000);
  /** Suggested remediation action */
  remediation     : String(2000);
  /** Line number in source where finding applies */
  lineNumber      : Integer;
  /** Whether this finding has been addressed */
  resolved        : Boolean                     default false;
}


// ═══════════════════════════════════════════════
// AGENT RUNS — AI agent execution records
// ═══════════════════════════════════════════════

/**
 * Records each execution of an AI agent.
 * Provides full observability: timing, token usage,
 * confidence, and status tracking.
 */
entity AgentRuns : cuid, managed {
  changeRequest   : Association to ChangeRequests;
  agentName       : AgentName                   @mandatory;
  status          : AgentStatus                 default 'PENDING';
  startedAt       : Timestamp;
  completedAt     : Timestamp;
  /** Duration in milliseconds */
  durationMs      : Integer;
  /** Hash of input data for idempotency checks */
  inputHash       : String(64);
  /** LLM model used */
  model           : String(100);
  /** Total tokens consumed */
  tokensUsed      : Integer                     default 0;
  promptTokens    : Integer                     default 0;
  completionTokens: Integer                     default 0;
  /** Agent's confidence in its output (0.0–1.0) */
  confidence      : Decimal(3,2);
  /** Structured JSON output from the agent */
  output          : LargeString;
  /** Error message if failed */
  errorMessage    : String(2000);
  /** Number of retry attempts */
  retryCount      : Integer                     default 0;

  // Messages exchanged during this run
  messages        : Composition of many AgentMessages
                      on messages.agentRun = $self;
}


// ═══════════════════════════════════════════════
// AGENT MESSAGES — Detailed agent conversation log
// ═══════════════════════════════════════════════

/**
 * Individual messages in an agent's conversation,
 * including tool calls and responses.
 */
entity AgentMessages : cuid {
  agentRun        : Association to AgentRuns;
  sequence        : Integer                     @mandatory;
  role            : MessageRole                 @mandatory;
  content         : LargeString;
  /** JSON representation of tool calls made */
  toolCalls       : LargeString;
  /** Tool call results */
  toolResults     : LargeString;
  timestamp       : Timestamp;
  /** Tokens used in this message */
  tokens          : Integer                     default 0;
}


// ═══════════════════════════════════════════════
// RECOMMENDATIONS — AI-generated solutions
// ═══════════════════════════════════════════════

/**
 * A recommendation generated by the Solution Architect Agent.
 * Contains the proposed migration strategy, target architecture,
 * and confidence score. Requires human approval before execution.
 */
entity Recommendations : cuid, managed {
  changeRequest     : Association to ChangeRequests;
  strategy          : MigrationStrategy         @mandatory;
  confidence        : Decimal(3,2);
  /** JSON structure describing the target architecture */
  targetArchitecture: LargeString;
  /** Recommended technologies */
  technologies      : LargeString;              // JSON array
  migrationComplexity: MigrationComplexity;
  reasoning         : LargeString;
  /** Estimated effort in person-days */
  estimatedEffort   : Integer;
  /** Current approval status */
  approved          : Boolean                   default false;

  // Generated documents from this recommendation
  artifacts         : Composition of many GeneratedArtifacts
                        on artifacts.recommendation = $self;
}


// ═══════════════════════════════════════════════
// GENERATED ARTIFACTS — Documents & specs
// ═══════════════════════════════════════════════

/**
 * Documents generated by the Specification Agent:
 * functional specs, technical specs, migration plans, etc.
 */
entity GeneratedArtifacts : cuid, managed {
  recommendation  : Association to Recommendations;
  artifactType    : ArtifactType                @mandatory;
  title           : String(200)                 @mandatory;
  content         : LargeString                 @mandatory;
  format          : ArtifactFormat              default 'MARKDOWN';
  /** Version number for iterative refinement */
  version         : Integer                     default 1;
}


// ═══════════════════════════════════════════════
// APPROVALS — Human-in-the-loop decisions
// ═══════════════════════════════════════════════

/**
 * Records human approval decisions.
 * No write automation runs without explicit approval.
 */
entity Approvals : cuid, managed {
  changeRequest   : Association to ChangeRequests;
  recommendation  : Association to Recommendations;
  decision        : ApprovalDecision            @mandatory;
  approvedBy      : String(100)                 @mandatory;
  comment         : String(2000);
  timestamp       : Timestamp;
}


// ═══════════════════════════════════════════════
// AUDIT EVENTS — Complete audit trail
// ═══════════════════════════════════════════════

/**
 * Immutable audit trail for every significant action
 * in the system. Supports compliance and debugging.
 */
entity AuditEvents : cuid {
  changeRequest   : Association to ChangeRequests;
  eventType       : AuditEventType              @mandatory;
  actor           : String(100);
  /** JSON payload with event-specific details */
  details         : LargeString;
  timestamp       : Timestamp;
}
