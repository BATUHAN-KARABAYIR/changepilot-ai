/**
 * SAP ChangePilot AI — Change Service
 *
 * Main OData V4 service exposing the Change Request
 * analysis pipeline to the Fiori Change Cockpit UI.
 */
using { changepilot } from '../db/schema';

service ChangeService @(path: '/api/changes') {

  // ── Core Entities ─────────────────────────────

  entity ChangeRequests   as projection on changepilot.ChangeRequests;
  entity SAPObjects       as projection on changepilot.SAPObjects;
  entity Dependencies     as projection on changepilot.Dependencies;
  entity Findings         as projection on changepilot.Findings;

  // ── Agent Observability ───────────────────────

  @readonly
  entity AgentRuns        as projection on changepilot.AgentRuns;
  @readonly
  entity AgentMessages    as projection on changepilot.AgentMessages;

  // ── Recommendations & Approvals ───────────────

  entity Recommendations  as projection on changepilot.Recommendations;
  entity GeneratedArtifacts as projection on changepilot.GeneratedArtifacts;
  entity Approvals        as projection on changepilot.Approvals;

  // ── Audit Trail ───────────────────────────────

  @readonly
  entity AuditEvents      as projection on changepilot.AuditEvents;

  // ── Actions ───────────────────────────────────

  /**
   * Start the full analysis pipeline for a Change Request.
   * Triggers: Landscape Scan → Dependency Analysis →
   *           Clean Core Check → Solution Architecture →
   *           Specification Generation
   */
  action startAnalysis(changeRequestId : UUID)      returns ChangeRequests;

  /**
   * Approve a recommendation — enables automation workflow.
   * This is the human-in-the-loop gate.
   */
  action approveRecommendation(
    recommendationId : UUID,
    comment          : String
  ) returns Approvals;

  /**
   * Reject a recommendation with a reason.
   */
  action rejectRecommendation(
    recommendationId : UUID,
    comment          : String
  ) returns Approvals;

  /**
   * Request revision of a recommendation with feedback.
   */
  action requestRevision(
    recommendationId : UUID,
    comment          : String
  ) returns Approvals;
}
