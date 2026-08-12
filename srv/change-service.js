import cds from '@sap/cds'

const { v4: uuidv4 } = await import('uuid')

/**
 * SAP ChangePilot AI — Change Service Handler
 *
 * Implements the core business logic for Change Requests:
 * - Lifecycle management (status transitions)
 * - Analysis pipeline orchestration (placeholder for Week 2)
 * - Human-in-the-loop approval workflow
 * - Audit trail recording
 */
export default class ChangeServiceHandler extends cds.ApplicationService {

  async init() {
    const {
      ChangeRequests,
      Approvals,
      Recommendations,
      AuditEvents
    } = this.entities

    // ── Change Request Lifecycle ──────────────────

    this.before('CREATE', 'ChangeRequests', async (req) => {
      // Ensure status starts as NEW
      req.data.status = 'NEW'
      if (!req.data.priority) req.data.priority = 'MEDIUM'
      req.data.requestedBy = req.user?.id || 'anonymous'
    })

    this.after('CREATE', 'ChangeRequests', async (data, req) => {
      // Record audit event
      await this._createAuditEvent(req, data.ID, 'CR_CREATED', {
        title: data.title,
        priority: data.priority
      })
    })

    // ── Start Analysis Pipeline ──────────────────

    this.on('startAnalysis', async (req) => {
      const { changeRequestId } = req.data

      // Fetch the Change Request
      const cr = await SELECT.one.from(ChangeRequests)
        .where({ ID: changeRequestId })

      if (!cr) {
        return req.reject(404, `Change Request ${changeRequestId} not found`)
      }

      if (cr.status !== 'NEW' && cr.status !== 'FAILED') {
        return req.reject(
          409,
          `Change Request is in status '${cr.status}' — can only start analysis from NEW or FAILED`
        )
      }

      // Transition to SCANNING
      await UPDATE(ChangeRequests)
        .set({ status: 'SCANNING' })
        .where({ ID: changeRequestId })

      await this._createAuditEvent(req, changeRequestId, 'SCAN_STARTED', {
        previousStatus: cr.status
      })

      // TODO (Week 2–3): Emit event to trigger the Orchestrator Agent
      // await this.emit('ChangeRequest.AnalysisRequested', { changeRequestId })

      return SELECT.one.from(ChangeRequests)
        .where({ ID: changeRequestId })
    })

    // ── Approve Recommendation ───────────────────

    this.on('approveRecommendation', async (req) => {
      const { recommendationId, comment } = req.data
      return this._handleApprovalDecision(
        req, recommendationId, 'APPROVED', comment
      )
    })

    // ── Reject Recommendation ────────────────────

    this.on('rejectRecommendation', async (req) => {
      const { recommendationId, comment } = req.data
      return this._handleApprovalDecision(
        req, recommendationId, 'REJECTED', comment
      )
    })

    // ── Request Revision ─────────────────────────

    this.on('requestRevision', async (req) => {
      const { recommendationId, comment } = req.data
      return this._handleApprovalDecision(
        req, recommendationId, 'REVISION_REQUESTED', comment
      )
    })

    await super.init()
  }

  // ═══════════════════════════════════════════════
  // Private helpers
  // ═══════════════════════════════════════════════

  /**
   * Handle any approval decision (approve/reject/revision).
   * Enforces the human-in-the-loop gate: no write automation
   * runs without explicit approval.
   */
  async _handleApprovalDecision(req, recommendationId, decision, comment) {
    const { Recommendations, Approvals, ChangeRequests, AuditEvents } = this.entities

    // Validate recommendation exists
    const rec = await SELECT.one.from(Recommendations)
      .where({ ID: recommendationId })

    if (!rec) {
      return req.reject(404, `Recommendation ${recommendationId} not found`)
    }

    // Create approval record
    const approvalId = uuidv4()
    const now = new Date().toISOString()

    await INSERT.into(Approvals).entries({
      ID: approvalId,
      changeRequest_ID: rec.changeRequest_ID,
      recommendation_ID: recommendationId,
      decision,
      approvedBy: req.user?.id || 'anonymous',
      comment: comment || '',
      timestamp: now
    })

    // Update recommendation approved flag
    if (decision === 'APPROVED') {
      await UPDATE(Recommendations)
        .set({ approved: true })
        .where({ ID: recommendationId })

      // Transition CR to APPROVED status
      await UPDATE(ChangeRequests)
        .set({ status: 'APPROVED' })
        .where({ ID: rec.changeRequest_ID })

      // TODO (Week 3): Trigger automation workflow
      // await this.emit('Recommendation.Approved', { recommendationId })
    }

    // Map decision to audit event type
    const auditMap = {
      APPROVED: 'APPROVAL_GRANTED',
      REJECTED: 'APPROVAL_REJECTED',
      REVISION_REQUESTED: 'REVISION_REQUESTED'
    }

    await this._createAuditEvent(req, rec.changeRequest_ID, auditMap[decision], {
      recommendationId,
      decision,
      comment
    })

    return SELECT.one.from(Approvals).where({ ID: approvalId })
  }

  /**
   * Create an immutable audit trail event.
   */
  async _createAuditEvent(req, changeRequestId, eventType, details = {}) {
    const { AuditEvents } = this.entities
    await INSERT.into(AuditEvents).entries({
      ID: uuidv4(),
      changeRequest_ID: changeRequestId,
      eventType,
      actor: req.user?.id || 'system',
      details: JSON.stringify(details),
      timestamp: new Date().toISOString()
    })
  }
}
