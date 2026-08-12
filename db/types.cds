/**
 * SAP ChangePilot AI — Domain Types
 *
 * Enum and code types used across the domain model.
 * Kept separate for reusability and clarity.
 */
namespace changepilot.types;

// ──────────────────────────────────────────────
// Change Request Lifecycle
// ──────────────────────────────────────────────

/** Status of a Change Request through the analysis pipeline */
type ChangeStatus : String(20) enum {
  NEW;
  SCANNING;
  ANALYZING;
  REVIEW_REQUIRED;
  APPROVED;
  EXECUTING;
  COMPLETED;
  FAILED;
}

/** Priority classification */
type Priority : String(10) enum {
  LOW;
  MEDIUM;
  HIGH;
  CRITICAL;
}

/** Risk level — used for objects and overall assessments */
type RiskLevel : String(10) enum {
  LOW;
  MEDIUM;
  HIGH;
  CRITICAL;
}

// ──────────────────────────────────────────────
// SAP Object Classification
// ──────────────────────────────────────────────

/** Types of SAP development objects */
type ObjectType : String(20) enum {
  ABAP_CLASS;
  ABAP_INTERFACE;
  FUNCTION_MODULE;
  CDS_VIEW;
  TABLE;
  SERVICE;
  WORKFLOW;
  PROGRAM;
  INCLUDE;
}

/** Dependency relationship types between SAP objects */
type DependencyType : String(15) enum {
  USES;
  IMPLEMENTS;
  INHERITS;
  CALLS;
  READS;
  MODIFIES;
}

/** Strength of a dependency relationship */
type DependencyStrength : String(10) enum {
  WEAK;
  MODERATE;
  STRONG;
  CRITICAL;
}

// ──────────────────────────────────────────────
// Analysis & Findings
// ──────────────────────────────────────────────

/** Severity of a static analysis finding */
type FindingSeverity : String(10) enum {
  INFO;
  WARNING;
  ERROR;
  CRITICAL;
}

/** Source of a finding — which engine produced it */
type FindingSource : String(20) enum {
  ATC_CHECK;
  DEPENDENCY_ANALYSIS;
  CLEAN_CORE_CHECK;
  AI_ASSESSMENT;
  MANUAL;
}

/** Categories of findings */
type FindingCategory : String(30) enum {
  API_COMPATIBILITY;
  DEPRECATED_USAGE;
  COUPLING;
  DIRECT_DB_ACCESS;
  HARDCODED_LOGIC;
  MISSING_INTERFACE;
  MODIFICATION;
  PERFORMANCE;
  SECURITY;
}

// ──────────────────────────────────────────────
// Agent Lifecycle
// ──────────────────────────────────────────────

/** Status of an individual agent run */
type AgentStatus : String(10) enum {
  PENDING;
  RUNNING;
  COMPLETED;
  FAILED;
  RETRYING;
}

/** Names of available agents */
type AgentName : String(30) enum {
  ORCHESTRATOR;
  LANDSCAPE_ANALYST;
  DEPENDENCY_ANALYST;
  CLEAN_CORE_ANALYST;
  SOLUTION_ARCHITECT;
  SPECIFICATION_WRITER;
}

/** Role in an agent message exchange */
type MessageRole : String(10) enum {
  SYSTEM;
  USER;
  ASSISTANT;
  TOOL;
}

// ──────────────────────────────────────────────
// Recommendations & Approvals
// ──────────────────────────────────────────────

/** Migration strategy recommended by the Architect Agent */
type MigrationStrategy : String(30) enum {
  KEEP_ON_STACK;
  SIDE_BY_SIDE_EXTENSION;
  IN_APP_EXTENSION;
  REBUILD;
  RETIRE;
}

/** Complexity level for migration */
type MigrationComplexity : String(10) enum {
  LOW;
  MEDIUM;
  HIGH;
  VERY_HIGH;
}

/** Human approval decision */
type ApprovalDecision : String(20) enum {
  APPROVED;
  REJECTED;
  REVISION_REQUESTED;
}

// ──────────────────────────────────────────────
// Generated Artifacts
// ──────────────────────────────────────────────

/** Types of documents/artifacts the system can produce */
type ArtifactType : String(20) enum {
  FUNCTIONAL_SPEC;
  TECHNICAL_SPEC;
  MIGRATION_PLAN;
  ARCHITECTURE_DIAGRAM;
  RISK_REPORT;
}

/** Output format */
type ArtifactFormat : String(10) enum {
  MARKDOWN;
  JSON;
  HTML;
  PDF;
}

// ──────────────────────────────────────────────
// Audit
// ──────────────────────────────────────────────

/** Types of audit events */
type AuditEventType : String(30) enum {
  CR_CREATED;
  CR_STATUS_CHANGED;
  SCAN_STARTED;
  SCAN_COMPLETED;
  AGENT_STARTED;
  AGENT_COMPLETED;
  AGENT_FAILED;
  RECOMMENDATION_CREATED;
  APPROVAL_GRANTED;
  APPROVAL_REJECTED;
  REVISION_REQUESTED;
  ARTIFACT_GENERATED;
  AUTOMATION_STARTED;
  AUTOMATION_COMPLETED;
}
