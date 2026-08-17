/**
 * Landscape Analyst Agent
 *
 * Scans the SAP landscape using the SAPParser tool,
 * then sends the results to AI for interpretation and summary.
 *
 * Input:  Package path
 * Output: Object inventory with AI-generated landscape summary
 */

import { SAPParser } from '../tools/sap-parser.js'

export class LandscapeAgent {

  constructor(options = {}) {
    this.aiProvider = options.aiProvider || null
    this.parser = options.parser || new SAPParser()
  }

  /**
   * Scan a package and return the object inventory with AI analysis.
   * @param {string} packagePath - Path to the SAP package directory
   * @returns {object} Landscape analysis result
   */
  async scan(packagePath) {
    // 1. Deterministic: Parse all files
    const scanResult = await this.parser.scanPackage(packagePath)

    // 2. AI: Interpret the scan results
    let aiSummary = null
    if (this.aiProvider) {
      const objectList = scanResult.objects.map(o => ({
        name: o.objectName,
        type: o.objectType,
        linesOfCode: o.linesOfCode,
        findingsCount: o.findings?.length || 0,
        referencesCount: o.references?.length || 0,
      }))

      const result = await this.aiProvider.complete({
        systemPrompt: `Sen bir SAP Landscape Analyst'sin. SAP paketi tarama sonuçlarını analiz edip Türkçe bir özet üretiyorsun.
Yanıtını kesinlikle JSON formatında ver. Aşağıdaki yapıya uy:
{
  "summary": "Paketin genel açıklaması",
  "primaryModule": "SAP modülü (MM, SD, FI vb.)",
  "estimatedComplexity": "LOW | MEDIUM | HIGH | VERY_HIGH",
  "criticalObjects": ["En kritik nesne adları"],
  "highlyCoupledObjects": ["En çok bağımlılığı olan nesneler"],
  "observations": ["Dikkat çeken gözlemler"]
}`,
        userPrompt: `Aşağıdaki SAP paketinin tarama sonuçlarını analiz et:

Paket: ${scanResult.packageName}
Toplam Nesne: ${scanResult.statistics.totalObjects}
Toplam Satır: ${scanResult.statistics.totalLinesOfCode}
Toplam Bulgu: ${scanResult.statistics.totalFindings}
Toplam Referans: ${scanResult.statistics.totalReferences}

Nesne Detayları:
${JSON.stringify(objectList, null, 2)}`,
        temperature: 0.3
      })

      try {
        aiSummary = this.aiProvider.parseJSON
          ? this.aiProvider.parseJSON(result.content)
          : JSON.parse(result.content)
      } catch {
        aiSummary = { summary: result.content }
      }
    }

    return {
      ...scanResult,
      aiAnalysis: aiSummary,
      agentName: 'LANDSCAPE_ANALYST'
    }
  }
}

export default LandscapeAgent
