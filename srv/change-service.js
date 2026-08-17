import cds from '@sap/cds'
import { join } from 'node:path'

// AI & Agent imports
import { createAIProvider } from './ai/provider-factory.js'
import { OrchestratorAgent } from './agents/orchestrator.js'
import { ArtifactGenerator } from './tools/artifact-generator.js'

const { v4: uuidv4 } = await import('uuid')

/**
 * SAP ChangePilot AI — Change Service Handler
 *
 * Implements the core business logic for Change Requests:
 * - Lifecycle management (status transitions)
 * - Multi-Agent AI pipeline orchestration
 * - Human-in-the-loop approval workflow
 * - Audit trail recording
 */
export default class ChangeServiceHandler extends cds.ApplicationService {

  async init() {
    const {
      ChangeRequests,
      SAPObjects,
      Dependencies,
      Findings,
      AgentRuns,
      GeneratedArtifacts,
      Approvals,
      Recommendations,
      AuditEvents
    } = this.entities

    // Initialize AI provider
    const aiProvider = createAIProvider()
    console.log(`[ChangePilot] AI Provider: ${aiProvider.getInfo().name} (${aiProvider.getInfo().model})`)

    // ── Change Request Lifecycle ──────────────────

    this.before('CREATE', 'ChangeRequests', async (req) => {
      req.data.status = 'NEW'
      if (!req.data.priority) req.data.priority = 'MEDIUM'
      req.data.requestedBy = req.user?.id || 'anonymous'
    })

    this.after('CREATE', 'ChangeRequests', async (data, req) => {
      await this._createAuditEvent(req, data.ID, 'CR_CREATED', {
        title: data.title,
        priority: data.priority
      })
    })

    // ── Start Analysis Pipeline (Multi-Agent AI) ──

    this.on('startAnalysis', async (req) => {
      const { changeRequestId } = req.data

      const cr = await SELECT.one.from(ChangeRequests)
        .where({ ID: changeRequestId })

      if (!cr) return req.reject(404, `Change Request ${changeRequestId} not found`)

      if (cr.status !== 'NEW' && cr.status !== 'FAILED') {
        return req.reject(409,
          `Change Request is in status '${cr.status}' — can only start from NEW or FAILED`
        )
      }

      // 1. Transition to SCANNING
      await UPDATE(ChangeRequests)
        .set({ status: 'SCANNING' })
        .where({ ID: changeRequestId })

      await this._createAuditEvent(req, changeRequestId, 'SCAN_STARTED', {
        previousStatus: cr.status
      })

      try {
        const packagePath = cr.packagePath || join(process.cwd(), 'sample-sap', 'ZLEGACY_PROCUREMENT')

        // 2. Run the Orchestrator (Multi-Agent Pipeline)
        const orchestrator = new OrchestratorAgent({ aiProvider })

        await UPDATE(ChangeRequests)
          .set({ status: 'ANALYZING' })
          .where({ ID: changeRequestId })

        const pipelineResults = await orchestrator.analyze(cr, packagePath,
          // Callback: save each agent run to DB
          async (agentName, run) => {
            await INSERT.into(AgentRuns).entries({
              ID: uuidv4(),
              changeRequest_ID: changeRequestId,
              agentName,
              status: run.status,
              startedAt: run.startedAt,
              completedAt: run.completedAt,
              durationMs: run.durationMs,
              output: run.output ? JSON.stringify(run.output.aiAnalysis || {}) : null,
              errorMessage: run.error
            })

            await this._createAuditEvent(req, changeRequestId,
              run.status === 'COMPLETED' ? 'AGENT_COMPLETED' : 'AGENT_FAILED',
              { agentName, durationMs: run.durationMs }
            )
          }
        )

        // 3. Save SAP Objects
        const landscape = pipelineResults.landscape
        const cleanCore = pipelineResults.cleanCore
        let totalFindingsCount = 0

        for (let i = 0; i < landscape.objects.length; i++) {
          const obj = landscape.objects[i]
          const score = cleanCore?.objectScores?.[i]
          const objId = uuidv4()
          obj._dbId = objId

          await INSERT.into(SAPObjects).entries({
            ID: objId,
            changeRequest_ID: changeRequestId,
            objectName: obj.objectName,
            objectType: obj.objectType,
            packageName: landscape.packageName,
            sourcePath: obj.filePath,
            linesOfCode: obj.linesOfCode,
            criticality: score?.riskLevel || 'LOW',
            cleanCoreScore: score?.score || 0
          })

          // Save Findings
          if (obj.findings?.length > 0) {
            totalFindingsCount += obj.findings.length
            await INSERT.into(Findings).entries(obj.findings.map(f => ({
              ID: uuidv4(),
              changeRequest_ID: changeRequestId,
              object_ID: objId,
              source: f.source || 'ATC_CHECK',
              severity: f.severity,
              category: f.category,
              title: f.title,
              description: f.description,
              remediation: f.remediation,
              lineNumber: f.lineNumber
            })))
          }
        }

        // 4. Save Dependencies
        for (const obj of landscape.objects) {
          if (!obj.references) continue
          for (const ref of obj.references) {
            const targetObj = landscape.objects.find(o => o.objectName === ref.targetName)
            if (targetObj) {
              await INSERT.into(Dependencies).entries({
                ID: uuidv4(),
                sourceObject_ID: obj._dbId,
                targetObject_ID: targetObj._dbId,
                dependencyType: ref.referenceType,
                strength: 'MODERATE',
                lineNumber: ref.lineNumber
              })
            }
          }
        }

        // 5. Save Recommendation (from Architect Agent)
        const arch = pipelineResults.architecture
        const recId = uuidv4()
        await INSERT.into(Recommendations).entries({
          ID: recId,
          changeRequest_ID: changeRequestId,
          strategy: arch?.strategy || 'SIDE_BY_SIDE_EXTENSION',
          confidence: arch?.confidence || 0.5,
          targetArchitecture: arch?.targetArchitecture ? JSON.stringify(arch.targetArchitecture) : null,
          technologies: arch?.technologies ? JSON.stringify(arch.technologies) : null,
          migrationComplexity: arch?.migrationComplexity || 'MEDIUM',
          reasoning: arch?.reasoning || 'Analysis completed.',
          estimatedEffort: arch?.estimatedEffort || null
        })

        // 6. Save Generated Artifacts
        const artifactGen = new ArtifactGenerator()

        // Deterministic artifacts
        const riskReport = await artifactGen.generate('RISK_REPORT', {
          changeRequest: cr,
          packageRisk: cleanCore?.packageRisk,
          objectScores: landscape.objects.map((o, i) => ({
            ...o, ...(cleanCore?.objectScores?.[i] || {})
          }))
        })
        const archDiagram = await artifactGen.generate('ARCHITECTURE_DIAGRAM', {
          graphData: pipelineResults.dependency?.graphVisualization
        })
        const migrationPlan = await artifactGen.generate('MIGRATION_PLAN', {
          order: pipelineResults.dependency?.migrationOrder,
          circularDependencies: pipelineResults.dependency?.circularDependencies
        })

        const allArtifacts = [
          { type: 'RISK_REPORT', ...riskReport },
          { type: 'ARCHITECTURE_DIAGRAM', ...archDiagram },
          { type: 'MIGRATION_PLAN', ...migrationPlan },
        ]

        // AI-generated spec artifacts
        if (pipelineResults.specifications?.artifacts) {
          for (const art of pipelineResults.specifications.artifacts) {
            allArtifacts.push(art)
          }
        }

        await INSERT.into(GeneratedArtifacts).entries(allArtifacts.map(a => ({
          ID: uuidv4(),
          recommendation_ID: recId,
          artifactType: a.artifactType || a.type,
          title: a.title,
          content: a.content,
          format: a.format || 'MARKDOWN'
        })))

        // 7. Finalize CR
        const packageRisk = cleanCore?.packageRisk || { riskLevel: 'LOW', score: 0 }
        const criticalCount = (cleanCore?.objectScores || [])
          .filter(s => s.riskLevel === 'CRITICAL' || s.riskLevel === 'HIGH').length

        await UPDATE(ChangeRequests)
          .set({
            status: 'REVIEW_REQUIRED',
            overallRisk: packageRisk.riskLevel,
            totalObjects: landscape.statistics?.totalObjects || 0,
            criticalObjects: criticalCount,
            totalFindings: totalFindingsCount
          })
          .where({ ID: changeRequestId })

        await this._createAuditEvent(req, changeRequestId, 'SCAN_COMPLETED', {
          packageRisk,
          agentsRun: pipelineResults.agentRuns.length,
          strategy: arch?.strategy
        })

      } catch (error) {
        console.error('Analysis failed:', error)
        await UPDATE(ChangeRequests)
          .set({ status: 'FAILED' })
          .where({ ID: changeRequestId })
        throw error
      }

      return SELECT.one.from(ChangeRequests).where({ ID: changeRequestId })
    })

    // ── Approval Actions (unchanged) ────────────

    this.on('approveRecommendation', async (req) => {
      const { recommendationId, comment } = req.data
      return this._handleApprovalDecision(req, recommendationId, 'APPROVED', comment)
    })

    this.on('rejectRecommendation', async (req) => {
      const { recommendationId, comment } = req.data
      return this._handleApprovalDecision(req, recommendationId, 'REJECTED', comment)
    })

    this.on('requestRevision', async (req) => {
      const { recommendationId, comment } = req.data
      return this._handleApprovalDecision(req, recommendationId, 'REVISION_REQUESTED', comment)
    })

    await super.init()
  }

  // ═══════════════════════════════════════════════
  // Private helpers
  // ═══════════════════════════════════════════════

  async _handleApprovalDecision(req, recommendationId, decision, comment) {
    const { Recommendations, Approvals, ChangeRequests } = this.entities

    const rec = await SELECT.one.from(Recommendations).where({ ID: recommendationId })
    if (!rec) return req.reject(404, `Recommendation ${recommendationId} not found`)

    const approvalId = uuidv4()
    await INSERT.into(Approvals).entries({
      ID: approvalId,
      changeRequest_ID: rec.changeRequest_ID,
      recommendation_ID: recommendationId,
      decision,
      approvedBy: req.user?.id || 'anonymous',
      comment: comment || '',
      timestamp: new Date().toISOString()
    })

    if (decision === 'APPROVED') {
      await UPDATE(Recommendations).set({ approved: true }).where({ ID: recommendationId })
      await UPDATE(ChangeRequests).set({ status: 'APPROVED' }).where({ ID: rec.changeRequest_ID })
      
      // Trigger event-driven workflow (Automation / n8n integration)
      const messaging = await cds.connect.to('messaging')
      await messaging.emit('changepilot/automation/RecommendationApproved', {
        changeRequestId: rec.changeRequest_ID,
        recommendationId: recommendationId,
        approvedBy: req.user?.id,
        comment: comment
      })
      console.log(`[Automation] Event emitted: changepilot/automation/RecommendationApproved for CR ${rec.changeRequest_ID}`)
    }

    const auditMap = {
      APPROVED: 'APPROVAL_GRANTED',
      REJECTED: 'APPROVAL_REJECTED',
      REVISION_REQUESTED: 'REVISION_REQUESTED'
    }
    await this._createAuditEvent(req, rec.changeRequest_ID, auditMap[decision], {
      recommendationId, decision, comment
    })

    return SELECT.one.from(Approvals).where({ ID: approvalId })
  }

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
