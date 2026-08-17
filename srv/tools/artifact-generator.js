/**
 * Artifact Generator
 *
 * Generates formatted output documents from agent results.
 * Supports Markdown, JSON, and HTML output formats.
 *
 * Artifact Types:
 *   - FUNCTIONAL_SPEC — Business-facing specification
 *   - TECHNICAL_SPEC — Implementation details
 *   - MIGRATION_PLAN — Step-by-step migration guide
 *   - ARCHITECTURE_DIAGRAM — ASCII/Mermaid architecture diagram
 *   - RISK_REPORT — Consolidated risk assessment report
 */

export class ArtifactGenerator {

  /**
   * Generate an artifact from structured data.
   * @param {string} type - ArtifactType enum value
   * @param {object} data - Structured data for the artifact
   * @param {string} format - Output format (MARKDOWN, JSON, HTML)
   * @returns {object} { title, content, format }
   */
  async generate(type, data, format = 'MARKDOWN') {
    if (format === 'JSON') {
      return {
        title: `${type} - ${new Date().toISOString()}`,
        content: JSON.stringify(data, null, 2),
        format: 'JSON'
      }
    }

    switch (type) {
      case 'RISK_REPORT':
        return this._generateRiskReport(data)
      case 'ARCHITECTURE_DIAGRAM':
        return this._generateArchitectureDiagram(data)
      case 'MIGRATION_PLAN':
        return this._generateMigrationPlan(data)
      case 'FUNCTIONAL_SPEC':
        return this._generateFunctionalSpec(data)
      default:
        return {
          title: `Generated Artifact: ${type}`,
          content: `# ${type}\n\nData:\n\`\`\`json\n${JSON.stringify(data, null, 2)}\n\`\`\``,
          format: 'MARKDOWN'
        }
    }
  }

  // ═══════════════════════════════════════════════
  // Markdown Generators
  // ═══════════════════════════════════════════════

  /** @private */
  _generateRiskReport(data) {
    const { changeRequest, packageRisk, objectScores } = data

    let md = `# Clean Core Risk Assessment Report\n\n`
    md += `**Change Request:** ${changeRequest.title}\n`
    md += `**Date:** ${new Date().toLocaleDateString()}\n\n`

    md += `## Executive Summary\n`
    md += `Overall Package Risk: **${packageRisk.riskLevel}** (Score: ${packageRisk.score}/100)\n\n`

    md += `## Object Risk Details\n\n`
    md += `| Object | Type | Risk Level | Score | ATC | API | Dep | Mod |\n`
    md += `|--------|------|------------|-------|-----|-----|-----|-----|\n`

    // Sort by score descending
    const sorted = [...(objectScores || [])].sort((a, b) => b.score - a.score)

    for (const obj of sorted) {
      const b = obj.breakdown
      md += `| ${obj.objectName} | ${obj.objectType} | ${obj.riskLevel} | ${obj.score} | ${b.atcScore} | ${b.apiRiskScore} | ${b.dependencyScore} | ${b.modificationScore} |\n`
    }

    return {
      title: 'Clean Core Risk Assessment',
      content: md,
      format: 'MARKDOWN'
    }
  }

  /** @private */
  _generateArchitectureDiagram(data) {
    const { graphData } = data
    
    let md = `# Architecture Dependency Diagram\n\n`
    md += `This diagram shows the dependencies between the scanned SAP objects.\n\n`
    md += `\`\`\`mermaid\n`
    md += `graph TD\n`

    // Styles
    md += `  classDef default fill:#f9f9f9,stroke:#333,stroke-width:1px;\n`
    md += `  classDef EXTERNAL fill:#e1e1e1,stroke:#666,stroke-width:1px,stroke-dasharray: 5 5;\n`
    md += `  classDef CRITICAL fill:#ffcccc,stroke:#cc0000,stroke-width:2px;\n\n`

    // Nodes
    for (const node of graphData.nodes) {
      const safeId = node.id.replace(/[^a-zA-Z0-9_]/g, '_')
      let label = node.id
      
      if (node.type === 'TABLE') {
        md += `  ${safeId}[("${label}")]\n`
      } else {
        md += `  ${safeId}["${label}"]\n`
      }

      if (node.external) {
        md += `  class ${safeId} EXTERNAL;\n`
      }
    }

    md += `\n`

    // Edges
    for (const edge of graphData.edges) {
      const source = edge.source.replace(/[^a-zA-Z0-9_]/g, '_')
      const target = edge.target.replace(/[^a-zA-Z0-9_]/g, '_')
      
      let edgeText = edge.type || 'USES'
      if (edgeText === 'READS') md += `  ${source} -.->|${edgeText}| ${target}\n`
      else md += `  ${source} -->|${edgeText}| ${target}\n`
    }

    md += `\`\`\`\n`

    return {
      title: 'Architecture Dependency Diagram',
      content: md,
      format: 'MARKDOWN'
    }
  }

  /** @private */
  _generateMigrationPlan(data) {
    const { order, circularDependencies } = data

    let md = `# Clean Core Migration Plan\n\n`
    
    if (circularDependencies && circularDependencies.length > 0) {
      md += `> [!WARNING]\n`
      md += `> **Circular Dependencies Detected!**\n`
      md += `> The following cycles must be broken before a clean migration can occur:\n\n`
      for (const cycle of circularDependencies) {
        md += `- Cycle: ${cycle.join(' ⇄ ')}\n`
      }
      md += `\n`
    }

    md += `## Migration Sequence\n\n`
    md += `The objects should be migrated in the following topological order (least dependent to most dependent):\n\n`

    let step = 1
    for (const objectId of order) {
      md += `${step}. **${objectId}**\n`
      step++
    }

    return {
      title: 'Clean Core Migration Plan',
      content: md,
      format: 'MARKDOWN'
    }
  }

  /** @private */
  _generateFunctionalSpec(data) {
    const { parsedObjects } = data

    let md = `# Functional Specification\n\n`
    md += `## Object Inventory\n\n`

    for (const obj of parsedObjects) {
      md += `### ${obj.objectName} (${obj.objectType})\n\n`
      
      if (obj.findings && obj.findings.length > 0) {
        md += `**Clean Core Anti-Patterns:**\n`
        for (const finding of obj.findings) {
          md += `- [${finding.severity}] **${finding.title}**: ${finding.description} (Line: ${finding.lineNumber})\n`
          if (finding.remediation) {
            md += `  - *Remediation*: ${finding.remediation}\n`
          }
        }
        md += `\n`
      }
    }

    return {
      title: 'Functional Specification',
      content: md,
      format: 'MARKDOWN'
    }
  }
}

export default ArtifactGenerator
