/**
 * Dependency Analyst Agent
 *
 * Builds the dependency graph from parsed objects using the
 * DependencyGraph tool, then asks AI to interpret the results
 * and provide insights on circular dependencies, impact, and coupling.
 *
 * Input:  Parsed objects from LandscapeAgent
 * Output: Dependency analysis with AI insights
 */

import { DependencyGraph } from '../tools/dependency-graph.js'

export class DependencyAgent {

  constructor(options = {}) {
    this.aiProvider = options.aiProvider || null
  }

  /**
   * Analyze dependencies between SAP objects.
   * @param {object[]} parsedObjects - From LandscapeAgent scan result
   * @returns {object} Dependency analysis with AI insights
   */
  async analyze(parsedObjects) {
    // 1. Deterministic: Build graph
    const graph = new DependencyGraph()
    graph.buildFromParsedObjects(parsedObjects)

    const circularDeps = graph.findCircularDependencies()
    const impactScores = graph.calculateImpactScores()
    const migrationOrder = graph.getMigrationOrder()
    const vizData = graph.toVisualizationData()

    // Prepare summary for AI
    const topImpact = [...impactScores.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name, score]) => ({ name, impactScore: score }))

    // 2. AI: Interpret dependency analysis
    let aiInsights = null
    if (this.aiProvider) {
      const result = await this.aiProvider.complete({
        systemPrompt: `Sen bir SAP Dependency Analyst'sin. SAP nesneleri arasındaki bağımlılık analiz sonuçlarını yorumluyorsun.
Yanıtını kesinlikle JSON formatında ver:
{
  "summary": "Bağımlılık yapısının genel değerlendirmesi",
  "riskAssessment": "Bağımlılık açısından risk değerlendirmesi",
  "circularDependencyAdvice": "Döngüsel bağımlılıklar hakkında yorum ve çözüm önerisi",
  "couplingAnalysis": "Nesne çiftleşmesi (coupling) hakkında değerlendirme",
  "migrationAdvice": "Göç sıralaması hakkında öneriler",
  "criticalPaths": ["En riskli bağımlılık zincirleri"]
}`,
        userPrompt: `Aşağıdaki bağımlılık analiz sonuçlarını değerlendir:

Toplam Düğüm: ${vizData.nodes.length}
Toplam Bağlantı: ${vizData.edges.length}

En Yüksek Etki Skorlu Nesneler:
${JSON.stringify(topImpact, null, 2)}

Döngüsel Bağımlılıklar: ${circularDeps.length > 0 ? JSON.stringify(circularDeps) : 'Yok'}

Göç Sırası (ilk 10):
${migrationOrder.slice(0, 10).map((n, i) => `${i + 1}. ${n}`).join('\n')}

Bağlantı Detayları:
${vizData.edges.map(e => `${e.source} --(${e.type})--> ${e.target}`).join('\n')}`,
        temperature: 0.3
      })

      try {
        aiInsights = this.aiProvider.parseJSON
          ? this.aiProvider.parseJSON(result.content)
          : JSON.parse(result.content)
      } catch {
        aiInsights = { summary: result.content }
      }
    }

    return {
      graph,
      circularDependencies: circularDeps,
      impactScores: Object.fromEntries(impactScores),
      migrationOrder,
      graphVisualization: vizData,
      topImpactObjects: topImpact,
      aiAnalysis: aiInsights,
      agentName: 'DEPENDENCY_ANALYST'
    }
  }
}

export default DependencyAgent
