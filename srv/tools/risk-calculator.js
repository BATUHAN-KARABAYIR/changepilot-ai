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
   * Calculate Clean Core score for a single object based on parsed data and graph impact.
   * @param {object} parsedObject - Output from SAPParser
   * @param {number} impactScore - Impact score from DependencyGraph
   * @returns {object} { score, riskLevel, breakdown }
   */
  calculateObjectScore(parsedObject, impactScore = 0) {
    const findings = parsedObject.findings || []

    // 1. ATC / Static Findings Score (0-100)
    let atcScore = 0
    const hardcodedFindings = findings.filter(f => f.category === 'HARDCODED_LOGIC')
    atcScore += hardcodedFindings.length * 10
    // add security findings
    const secFindings = findings.filter(f => f.category === 'SECURITY')
    atcScore += secFindings.length * 20
    atcScore = Math.min(100, atcScore)

    // 2. API / Extension Risk (0-100)
    let apiScore = 0
    const apiFindings = findings.filter(f => f.category === 'API_COMPATIBILITY' || f.category === 'DEPRECATED_USAGE')
    apiScore += apiFindings.length * 25
    const dbFindings = findings.filter(f => f.category === 'DIRECT_DB_ACCESS')
    apiScore += dbFindings.length * 40
    apiScore = Math.min(100, apiScore)

    // 3. Dependency Complexity (0-100)
    // Uses impact score (fan-in) and fan-out (number of references)
    const fanOut = parsedObject.references?.length || 0
    let depScore = (impactScore * 10) + (fanOut * 5)
    depScore = Math.min(100, depScore)

    // 4. Modification Risk (0-100)
    let modScore = 0
    const modFindings = findings.filter(f => f.category === 'MODIFICATION')
    modScore += modFindings.length * 50
    modScore = Math.min(100, modScore)

    // 5. AI Semantic Assessment (0-100)
    // Default to 50 until AI runs
    const aiScore = 50

    return this.calculateScore({
      atcScore,
      apiRiskScore: apiScore,
      dependencyScore: depScore,
      modificationScore: modScore,
      aiScore
    })
  }

  /**
   * Calculate overall score from individual component scores.
   */
  calculateScore({ atcScore, apiRiskScore, dependencyScore, modificationScore, aiScore }) {
    const rawScore = 
      (atcScore * RiskCalculator.WEIGHTS.ATC_FINDINGS) +
      (apiRiskScore * RiskCalculator.WEIGHTS.API_RISK) +
      (dependencyScore * RiskCalculator.WEIGHTS.DEPENDENCY_COMPLEXITY) +
      (modificationScore * RiskCalculator.WEIGHTS.MODIFICATION_RISK) +
      (aiScore * RiskCalculator.WEIGHTS.AI_ASSESSMENT)

    const finalScore = Math.round(Math.min(100, Math.max(0, rawScore)))

    return {
      score: finalScore,
      riskLevel: this.getRiskLevel(finalScore),
      breakdown: {
        atcScore,
        apiRiskScore,
        dependencyScore,
        modificationScore,
        aiScore
      }
    }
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

  /**
   * Calculate overall package risk based on object scores.
   * @param {object[]} objectScores
   * @returns {object} { overallScore, riskLevel }
   */
  calculatePackageRisk(objectScores) {
    if (!objectScores || objectScores.length === 0) {
      return { score: 0, riskLevel: 'LOW' }
    }

    // Weighted average: high risk objects contribute more to the package score
    let totalWeight = 0
    let weightedSum = 0

    for (const os of objectScores) {
      // Base weight is 1. Critical objects get weight 4, High 3, Medium 2, Low 1.
      let weight = 1
      if (os.riskLevel === 'CRITICAL') weight = 4
      else if (os.riskLevel === 'HIGH') weight = 3
      else if (os.riskLevel === 'MEDIUM') weight = 2

      weightedSum += (os.score * weight)
      totalWeight += weight
    }

    const packageScore = Math.round(weightedSum / totalWeight)

    return {
      score: packageScore,
      riskLevel: this.getRiskLevel(packageScore)
    }
  }
}

export default RiskCalculator
