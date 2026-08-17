/**
 * Orchestrator Agent
 *
 * The "brain" of ChangePilot AI. Coordinates the full analysis
 * pipeline by invoking specialist agents in order and collecting
 * their results. Records each agent run to AgentRuns table.
 *
 * Pipeline:
 *   1. Landscape Agent → scan & inventory
 *   2. Dependency Agent → graph & impact
 *   3. Clean Core Agent → risk scoring + AI assessment
 *   4. Architect Agent → strategy recommendation
 *   5. Specification Agent → document generation
 */

import { LandscapeAgent } from './landscape-agent.js'
import { DependencyAgent } from './dependency-agent.js'
import { CleanCoreAgent } from './clean-core-agent.js'
import { ArchitectAgent } from './architect-agent.js'
import { SpecificationAgent } from './specification-agent.js'

export class OrchestratorAgent {

  constructor(options = {}) {
    this.aiProvider = options.aiProvider || null

    this.landscapeAgent = new LandscapeAgent({ aiProvider: this.aiProvider })
    this.dependencyAgent = new DependencyAgent({ aiProvider: this.aiProvider })
    this.cleanCoreAgent = new CleanCoreAgent({ aiProvider: this.aiProvider })
    this.architectAgent = new ArchitectAgent({ aiProvider: this.aiProvider })
    this.specificationAgent = new SpecificationAgent({ aiProvider: this.aiProvider })
  }

  /**
   * Execute the full analysis pipeline for a Change Request.
   * @param {object} changeRequest - The CR data
   * @param {string} packagePath - Path to SAP package directory
   * @param {function} onAgentComplete - Callback after each agent finishes
   * @returns {object} Aggregated analysis results
   */
  async analyze(changeRequest, packagePath, onAgentComplete = null) {
    const results = {
      agentRuns: [],
      landscape: null,
      dependency: null,
      cleanCore: null,
      architecture: null,
      specifications: null,
    }

    // ── 1. Landscape Agent ──────────────────────
    const landscapeRun = await this._runAgent('LANDSCAPE_ANALYST', async () => {
      return this.landscapeAgent.scan(packagePath)
    })
    results.landscape = landscapeRun.output
    results.agentRuns.push(landscapeRun)
    if (onAgentComplete) await onAgentComplete('LANDSCAPE_ANALYST', landscapeRun)

    // ── 2. Dependency Agent ─────────────────────
    const dependencyRun = await this._runAgent('DEPENDENCY_ANALYST', async () => {
      return this.dependencyAgent.analyze(results.landscape.objects)
    })
    results.dependency = dependencyRun.output
    results.agentRuns.push(dependencyRun)
    if (onAgentComplete) await onAgentComplete('DEPENDENCY_ANALYST', dependencyRun)

    // ── 3. Clean Core Agent ─────────────────────
    const cleanCoreRun = await this._runAgent('CLEAN_CORE_ANALYST', async () => {
      return this.cleanCoreAgent.assess(
        results.landscape.objects,
        results.dependency.impactScores
      )
    })
    results.cleanCore = cleanCoreRun.output
    results.agentRuns.push(cleanCoreRun)
    if (onAgentComplete) await onAgentComplete('CLEAN_CORE_ANALYST', cleanCoreRun)

    // ── 4. Architect Agent ──────────────────────
    const architectRun = await this._runAgent('SOLUTION_ARCHITECT', async () => {
      return this.architectAgent.recommend(
        results.landscape,
        results.dependency,
        results.cleanCore
      )
    })
    results.architecture = architectRun.output
    results.agentRuns.push(architectRun)
    if (onAgentComplete) await onAgentComplete('SOLUTION_ARCHITECT', architectRun)

    // ── 5. Specification Agent ──────────────────
    const specRun = await this._runAgent('SPECIFICATION_WRITER', async () => {
      return this.specificationAgent.generate(
        changeRequest,
        results.landscape,
        results.dependency,
        results.cleanCore,
        results.architecture
      )
    })
    results.specifications = specRun.output
    results.agentRuns.push(specRun)
    if (onAgentComplete) await onAgentComplete('SPECIFICATION_WRITER', specRun)

    return results
  }

  /**
   * Run a single agent with timing and error handling.
   * @private
   */
  async _runAgent(agentName, fn) {
    const startedAt = new Date()
    const run = {
      agentName,
      status: 'RUNNING',
      startedAt: startedAt.toISOString(),
      completedAt: null,
      durationMs: null,
      output: null,
      error: null,
    }

    try {
      console.log(`[Orchestrator] Starting ${agentName}...`)
      run.output = await fn()
      run.status = 'COMPLETED'
      console.log(`[Orchestrator] ${agentName} completed.`)
    } catch (error) {
      run.status = 'FAILED'
      run.error = error.message
      console.error(`[Orchestrator] ${agentName} failed:`, error.message)
    }

    const completedAt = new Date()
    run.completedAt = completedAt.toISOString()
    run.durationMs = completedAt - startedAt

    return run
  }

  /**
   * Determine which agents are needed based on CR scope.
   */
  determineWorkflow(changeRequest) {
    return [
      'LANDSCAPE_ANALYST',
      'DEPENDENCY_ANALYST',
      'CLEAN_CORE_ANALYST',
      'SOLUTION_ARCHITECT',
      'SPECIFICATION_WRITER'
    ]
  }
}

export default OrchestratorAgent
