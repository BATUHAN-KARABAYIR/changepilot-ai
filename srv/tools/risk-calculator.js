/**
 * Risk Calculator
 *
 * Deterministic tool — calculates Clean Core risk scores
 * based on the project's scoring model.
 *
 * Scoring Model:
 *   ATC / Static Findings        35%
 *   API / Extension Risk         25%
 *   Dependency Complexity        15%
 *   Modification Risk            10%
 *   AI Semantic Assessment       15%
 *                               ────
 *                               100%
 *
 * Score Ranges:
 *   0–29   LOW
 *   30–49  MEDIUM
 *   50–74  HIGH
 *   75–100 CRITICAL
 *
 * Status: STUB — Full implementation on Day 5
 */

export class RiskCalculator {

  /** Scoring weights */
  static WEIGHTS = {
    ATC_FINDINGS: 0.35,
    API_RISK: 0.25,
    DEPENDENCY_COMPLEXITY: 0.15,
    MODIFICATION_RISK: 0.10,
    AI_ASSESSMENT: 0.15
  }

  /** Risk level thresholds */
  static THRESHOLDS = {
    LOW: 29,
    MEDIUM: 49,
    HIGH: 74,
    CRITICAL: 100
  }

  /**
   * Calculate Clean Core score for a single object.
   * @param {object} params
   * @param {number} params.atcScore - ATC findings score (0-100)
   * @param {number} params.apiRiskScore - API risk score (0-100)
   * @param {number} params.dependencyScore - Dependency complexity score (0-100)
   * @param {number} params.modificationScore - Modification risk score (0-100)
   * @param {number} params.aiScore - AI semantic assessment score (0-100)
   * @returns {object} { score, riskLevel, breakdown }
   */
  calculateScore(params) {
    // TODO: Implement on Day 5
    throw new Error('RiskCalculator.calculateScore() not yet implemented')
  }

  /**
   * Determine risk level from a score.
   * @param {number} score - 0 to 100
   * @returns {string} RiskLevel enum value
   */
  getRiskLevel(score) {
    if (score <= RiskCalculator.THRESHOLDS.LOW) return 'LOW'
    if (score <= RiskCalculator.THRESHOLDS.MEDIUM) return 'MEDIUM'
    if (score <= RiskCalculator.THRESHOLDS.HIGH) return 'HIGH'
    return 'CRITICAL'
  }
}

export default RiskCalculator
