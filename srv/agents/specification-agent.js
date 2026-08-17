/**
 * Specification Writer Agent
 *
 * Takes outputs from all previous agents and uses AI to generate
 * structured Functional and Technical Specification documents.
 *
 * Generated Artifacts:
 *   - FUNCTIONAL_SPEC — Business perspective document
 *   - TECHNICAL_SPEC — Implementation details and code guidance
 */

import { ArtifactGenerator } from '../tools/artifact-generator.js'

export class SpecificationAgent {

  constructor(options = {}) {
    this.aiProvider = options.aiProvider || null
    this.artifactGenerator = options.artifactGenerator || new ArtifactGenerator()
  }

  /**
   * Generate specification documents using AI.
   * @param {object} changeRequest - The CR data
   * @param {object} landscapeData - From Landscape Agent
   * @param {object} dependencyData - From Dependency Agent
   * @param {object} cleanCoreData - From Clean Core Agent
   * @param {object} architectureData - From Architect Agent
   * @returns {object[]} Array of generated artifacts
   */
  async generate(changeRequest, landscapeData, dependencyData, cleanCoreData, architectureData) {
    const artifacts = []

    if (!this.aiProvider) {
      // Fallback: use deterministic artifact generator
      const riskReport = await this.artifactGenerator.generate('RISK_REPORT', {
        changeRequest,
        packageRisk: cleanCoreData.packageRisk,
        objectScores: cleanCoreData.objectScores
      })
      artifacts.push(riskReport)
      return { artifacts, agentName: 'SPECIFICATION_WRITER' }
    }

    // 1. Generate Functional Spec via AI
    const funcResult = await this.aiProvider.complete({
      systemPrompt: `Sen bir SAP Teknik Yazar'sın. SAP dönüşüm projesi için Fonksiyonel Spesifikasyon (Functional Specification) dokümanı üretiyorsun.
Dokümanı Markdown formatında yaz. Profesyonel bir yapıda olsun.`,
      userPrompt: `Aşağıdaki analiz sonuçlarına göre Fonksiyonel Spesifikasyon dokümanı hazırla:

Proje: ${changeRequest.title}
Açıklama: ${changeRequest.description || 'N/A'}

Strateji: ${architectureData.strategy}
Güven: ${architectureData.confidence}
Gerekçe: ${architectureData.reasoning || 'N/A'}
Tahmini Efor: ${architectureData.estimatedEffort || 'N/A'} adam-gün
Kompleksite: ${architectureData.migrationComplexity || 'N/A'}

Paket Risk: ${cleanCoreData.packageRisk?.riskLevel} (${cleanCoreData.packageRisk?.score}/100)
Toplam Nesne: ${landscapeData.statistics?.totalObjects}

Kritik Nesneler:
${(cleanCoreData.objectScores || [])
  .filter(s => s.riskLevel === 'HIGH' || s.riskLevel === 'CRITICAL')
  .map(s => `- ${s.objectName}: ${s.riskLevel} (${s.score}/100) — ${s.aiComment || ''}`)
  .join('\n') || 'Yok'}

Fazlar:
${JSON.stringify(architectureData.phases || [], null, 2)}`,
      temperature: 0.4
    })

    artifacts.push({
      title: 'Fonksiyonel Spesifikasyon',
      content: funcResult.content,
      format: 'MARKDOWN',
      artifactType: 'FUNCTIONAL_SPEC'
    })

    // 2. Generate Technical Spec via AI
    const techResult = await this.aiProvider.complete({
      systemPrompt: `Sen bir SAP Teknik Mimar'sın. SAP dönüşüm projesi için Teknik Spesifikasyon (Technical Specification) dokümanı üretiyorsun.
Dokümanı Markdown formatında yaz. Kod örnekleri ve mimari diyagramlar ekle.`,
      userPrompt: `Aşağıdaki analiz sonuçlarına göre Teknik Spesifikasyon dokümanı hazırla:

Strateji: ${architectureData.strategy}
Hedef Mimari: ${architectureData.targetArchitecture || 'N/A'}
Teknolojiler: ${JSON.stringify(architectureData.technologies || [])}

Nesneler ve Risk Kırılımı:
${(cleanCoreData.objectScores || []).map(s =>
  `- ${s.objectName} (${s.objectType}): Skor ${s.score}, Risk ${s.riskLevel}, Breakdown: ATC=${s.breakdown?.atcScore}, API=${s.breakdown?.apiRiskScore}, Dep=${s.breakdown?.dependencyScore}`
).join('\n')}

Bağımlılık Zinciri:
${dependencyData.migrationOrder?.slice(0, 15).map((n, i) => `${i + 1}. ${n}`).join('\n')}

Döngüsel Bağımlılık: ${dependencyData.circularDependencies?.length || 0} adet`,
      temperature: 0.4
    })

    artifacts.push({
      title: 'Teknik Spesifikasyon',
      content: techResult.content,
      format: 'MARKDOWN',
      artifactType: 'TECHNICAL_SPEC'
    })

    return {
      artifacts,
      agentName: 'SPECIFICATION_WRITER'
    }
  }
}

export default SpecificationAgent
