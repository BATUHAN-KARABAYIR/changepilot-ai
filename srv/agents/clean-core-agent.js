/**
 * Clean Core Analyst Agent
 *
 * Uses the RiskCalculator tool for deterministic scoring,
 * then asks AI for semantic assessment of each object's
 * Clean Core compliance (the 15% AI component of the risk model).
 *
 * Scoring Model:
 *   ATC / Static Findings        35%  (deterministic)
 *   API / Extension Risk         25%  (deterministic)
 *   Dependency Complexity        15%  (deterministic)
 *   Modification Risk            10%  (deterministic)
 *   AI Semantic Assessment       15%  ← THIS AGENT FILLS THIS
 */

import { RiskCalculator } from '../tools/risk-calculator.js'

export class CleanCoreAgent {

  constructor(options = {}) {
    this.aiProvider = options.aiProvider || null
    this.riskCalculator = options.riskCalculator || new RiskCalculator()
  }

  /**
   * Assess Clean Core compliance for SAP objects.
   * @param {object[]} parsedObjects - SAP objects with source and findings
   * @param {object} impactScores - From DependencyAgent { objectName: score }
   * @returns {object} Clean Core assessment with per-object AI-enhanced scores
   */
  async assess(parsedObjects, impactScores = {}) {
    const objectScores = []

    for (const obj of parsedObjects) {
      const impact = impactScores[obj.objectName] || 0

      // 1. Get AI semantic score for this object (0-100)
      let aiScore = 50 // default neutral
      let aiComment = null

      if (this.aiProvider && obj.objectType !== 'TABLE') {
        const sourcePreview = (obj.raw || '').substring(0, 2000)

        try {
          const result = await this.aiProvider.complete({
            systemPrompt: `Sen bir SAP Clean Core uzmanısın. Verilen SAP kaynak kodunu inceleyip Clean Core uyumluluğunu değerlendiriyorsun.
Yanıtını kesinlikle JSON formatında ver:
{
  "aiScore": 0-100 arası puan (0=tamamen uyumlu, 100=kritik risk),
  "comment": "Kısa değerlendirme (2-3 cümle)",
  "migrationEffort": "Tahmini efor (adam-gün olarak sayı)"
}`,
            userPrompt: `Nesne: ${obj.objectName} (${obj.objectType})
Satır Sayısı: ${obj.linesOfCode}
Mevcut Bulgu Sayısı: ${obj.findings?.length || 0}

Kaynak Kod (ilk 2000 karakter):
${sourcePreview}`,
            temperature: 0.2
          })

          const parsed = this.aiProvider.parseJSON
            ? this.aiProvider.parseJSON(result.content)
            : JSON.parse(result.content)

          aiScore = Math.min(100, Math.max(0, parsed.aiScore || 50))
          aiComment = parsed.comment
        } catch (err) {
          console.warn(`[CleanCoreAgent] AI assessment failed for ${obj.objectName}:`, err.message)
        }
      }

      // 2. Calculate final score with AI component
      const findings = obj.findings || []
      const fanOut = obj.references?.length || 0

      // ATC Score
      let atcScore = 0
      atcScore += findings.filter(f => f.category === 'HARDCODED_LOGIC').length * 10
      atcScore += findings.filter(f => f.category === 'SECURITY').length * 20
      atcScore = Math.min(100, atcScore)

      // API Risk
      let apiScore = 0
      apiScore += findings.filter(f => f.category === 'API_COMPATIBILITY' || f.category === 'DEPRECATED_USAGE').length * 25
      apiScore += findings.filter(f => f.category === 'DIRECT_DB_ACCESS').length * 40
      apiScore = Math.min(100, apiScore)

      // Dependency complexity
      let depScore = (impact * 10) + (fanOut * 5)
      depScore = Math.min(100, depScore)

      // Modification risk
      let modScore = findings.filter(f => f.category === 'MODIFICATION').length * 50
      modScore = Math.min(100, modScore)

      const scoreResult = this.riskCalculator.calculateScore({
        atcScore,
        apiRiskScore: apiScore,
        dependencyScore: depScore,
        modificationScore: modScore,
        aiScore
      })

      objectScores.push({
        objectName: obj.objectName,
        objectType: obj.objectType,
        ...scoreResult,
        aiComment,
      })
    }

    // Package-level risk
    const packageRisk = this.riskCalculator.calculatePackageRisk(objectScores)

    // AI overall summary
    let overallSummary = null
    if (this.aiProvider) {
      try {
        const highRiskObjects = objectScores
          .filter(s => s.riskLevel === 'HIGH' || s.riskLevel === 'CRITICAL')
          .map(s => `${s.objectName} (${s.riskLevel}, skor: ${s.score})`)

        const result = await this.aiProvider.complete({
          systemPrompt: `Sen bir SAP Clean Core danışmanısın. Paket bazlı risk değerlendirmesini özetliyorsun.
Yanıtını kesinlikle JSON formatında ver:
{
  "overallAssessment": "Paketin genel Clean Core uyumluluk değerlendirmesi",
  "topRisks": ["En önemli riskler"],
  "quickWins": ["Hızlıca düzeltilebilecek konular"],
  "recommendation": "Genel öneri"
}`,
          userPrompt: `Paket Risk: ${packageRisk.riskLevel} (Skor: ${packageRisk.score}/100)
Toplam Nesne: ${objectScores.length}
Yüksek Riskli Nesneler: ${highRiskObjects.join(', ') || 'Yok'}

Nesne Skorları:
${objectScores.map(s => `- ${s.objectName}: ${s.riskLevel} (${s.score}) ${s.aiComment || ''}`).join('\n')}`,
          temperature: 0.3
        })

        overallSummary = this.aiProvider.parseJSON
          ? this.aiProvider.parseJSON(result.content)
          : JSON.parse(result.content)
      } catch {
        overallSummary = null
      }
    }

    return {
      objectScores,
      packageRisk,
      aiAnalysis: overallSummary,
      agentName: 'CLEAN_CORE_ANALYST'
    }
  }
}

export default CleanCoreAgent
