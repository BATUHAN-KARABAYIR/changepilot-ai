/**
 * Solution Architect Agent
 *
 * Takes outputs from Landscape, Dependency, and Clean Core agents
 * and uses AI to recommend a migration strategy and target architecture.
 *
 * Possible Strategies:
 *   - KEEP_ON_STACK — minor adjustments, no migration needed
 *   - SIDE_BY_SIDE_EXTENSION — SAP BTP CAP extension
 *   - IN_APP_EXTENSION — Key User Extensibility / RAP
 *   - REBUILD — complete rewrite needed
 *   - RETIRE — object should be decommissioned
 */

export class ArchitectAgent {

  constructor(options = {}) {
    this.aiProvider = options.aiProvider || null
  }

  /**
   * Generate architecture recommendation.
   * @param {object} landscapeData - From Landscape Agent
   * @param {object} dependencyData - From Dependency Agent
   * @param {object} cleanCoreData - From Clean Core Agent
   * @returns {object} Architecture recommendation
   */
  async recommend(landscapeData, dependencyData, cleanCoreData) {
    if (!this.aiProvider) {
      return {
        strategy: 'SIDE_BY_SIDE_EXTENSION',
        confidence: 0.5,
        reasoning: 'AI provider not available — default recommendation.',
        agentName: 'SOLUTION_ARCHITECT'
      }
    }

    const result = await this.aiProvider.complete({
      systemPrompt: `Sen deneyimli bir SAP Solution Architect'sin. SAP projelerinin S/4HANA ve Clean Core'a dönüşüm stratejisini belirliyorsun.

Yanıtını kesinlikle JSON formatında ver:
{
  "strategy": "KEEP_ON_STACK | SIDE_BY_SIDE_EXTENSION | IN_APP_EXTENSION | REBUILD | RETIRE",
  "confidence": 0.0-1.0 arası güven skoru,
  "technologies": ["Önerilen teknolojiler listesi"],
  "targetArchitecture": "Hedef mimarinin açıklaması",
  "migrationComplexity": "LOW | MEDIUM | HIGH | VERY_HIGH",
  "estimatedEffort": adam-gün olarak tahmini efor (sayı),
  "reasoning": "Strateji seçim gerekçesi (3-5 cümle)",
  "phases": [
    {"phase": "Faz adı", "description": "Açıklama", "effortDays": sayı}
  ],
  "risks": ["Dikkate alınması gereken riskler"]
}`,
      userPrompt: `Aşağıdaki SAP paketini değerlendir ve uygun dönüşüm stratejisini öner:

=== LANDSCAPE ANALİZİ ===
Paket: ${landscapeData.packageName}
Toplam Nesne: ${landscapeData.statistics?.totalObjects}
Toplam Satır: ${landscapeData.statistics?.totalLinesOfCode}
AI Özet: ${JSON.stringify(landscapeData.aiAnalysis?.summary || 'N/A')}

=== BAĞIMLILIK ANALİZİ ===
Döngüsel Bağımlılık: ${dependencyData.circularDependencies?.length || 0} adet
En Yüksek Etkili Nesneler: ${JSON.stringify(dependencyData.topImpactObjects || [])}
AI Yorum: ${JSON.stringify(dependencyData.aiAnalysis?.summary || 'N/A')}

=== CLEAN CORE DEĞERLENDİRMESİ ===
Paket Risk: ${cleanCoreData.packageRisk?.riskLevel} (Skor: ${cleanCoreData.packageRisk?.score}/100)
Nesne Skorları:
${(cleanCoreData.objectScores || []).map(s => `- ${s.objectName} (${s.objectType}): ${s.riskLevel} ${s.score}/100`).join('\n')}
AI Değerlendirme: ${JSON.stringify(cleanCoreData.aiAnalysis?.overallAssessment || 'N/A')}`,
      temperature: 0.4
    })

    let recommendation
    try {
      recommendation = this.aiProvider.parseJSON
        ? this.aiProvider.parseJSON(result.content)
        : JSON.parse(result.content)
    } catch {
      recommendation = {
        strategy: 'SIDE_BY_SIDE_EXTENSION',
        confidence: 0.5,
        reasoning: result.content
      }
    }

    return {
      ...recommendation,
      agentName: 'SOLUTION_ARCHITECT'
    }
  }
}

export default ArchitectAgent
