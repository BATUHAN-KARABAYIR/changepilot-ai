/**
 * SAP Artifact Parser
 *
 * Deterministic tool — reads ABAP, CDS, and table definition files
 * and extracts structured metadata without AI.
 *
 * Capabilities:
 *   - Detect object type from file extension and content
 *   - Extract object name, class/interface/FM definitions
 *   - Find references to other objects (dependencies)
 *   - Count lines of code
 *   - Identify Clean Core anti-patterns (direct DB, hardcoded values, RFC calls)
 *
 * Supported File Types:
 *   .abap → ABAP Class, Interface, Function Module, Program
 *   .cds  → CDS View (ABAP CDS, not CAP CDS)
 *   .tabl → Table metadata (JSON format)
 */

import { readFile, readdir, stat } from 'node:fs/promises'
import { join, extname, basename } from 'node:path'

// ═══════════════════════════════════════════════
// Regex Patterns for ABAP Parsing
// ═══════════════════════════════════════════════

const PATTERNS = {
  // Object identification
  CLASS_DEF:        /^\s*CLASS\s+(\w+)\s+DEFINITION/im,
  CLASS_IMPL:       /^\s*CLASS\s+(\w+)\s+IMPLEMENTATION/im,
  INTERFACE_DEF:    /^\s*INTERFACE\s+(\w+)/im,
  FUNCTION_DEF:     /^\s*FUNCTION\s+(\w+)/im,
  REPORT_DEF:       /^\s*REPORT\s+(\w+)/im,

  // Reference extraction
  INTERFACES:       /^\s*INTERFACES\s+(\w+)/gim,
  INHERITING:       /INHERITING\s+FROM\s+(\w+)/gim,
  TYPE_REF_TO:      /TYPE\s+REF\s+TO\s+(\w+)/gim,
  CREATE_OBJECT:    /CREATE\s+OBJECT\s+\w+.*?(?:TYPE\s+(\w+))?/gim,
  CALL_FUNCTION:    /CALL\s+FUNCTION\s+'(\w+)'/gim,
  SELECT_FROM:      /SELECT\s+.*?\s+FROM\s+(\w+)/gim,
  DATA_TYPE:        /DATA.*?TYPE\s+(\w+)/gim,
  RETURNING_TYPE:   /RETURNING\s+VALUE\(\w+\)\s+TYPE\s+(\w+)/gim,
  IMPORTING_TYPE:   /IMPORTING\s+\w+\s+TYPE\s+(\w+)/gim,
  EXPORTING_TYPE:   /EXPORTING\s+\w+\s+TYPE\s+(\w+)/gim,

  // CDS patterns
  CDS_VIEW_DEF:     /define\s+view\s+(\w+)/im,
  CDS_SELECT_FROM:  /as\s+select\s+from\s+(\w+)/gim,
  CDS_ASSOCIATION:  /association\s+\[.*?\]\s+to\s+(\w+)/gim,

  // Clean Core anti-patterns
  DIRECT_DB_SELECT: /^\s*SELECT\s+.*?\s+FROM\s+(\w+)\s+INTO/gim,
  HARDCODED_VALUES: /(?:iv_threshold|iv_amount|config_id)\s*=\s*(?:'[^']+'|\d+)/gim,
  SY_SUBRC:         /sy-subrc/gim,
  MODIFY_DB:        /(?:INSERT|UPDATE|DELETE|MODIFY)\s+(?:INTO\s+)?(\w+)/gim,
  CALL_BAPI:        /CALL\s+FUNCTION\s+'(BAPI_\w+)'/gim,
}

// SAP built-in types to exclude from reference extraction
const SAP_BUILTIN_TYPES = new Set([
  'string', 'abap_bool', 'abap_true', 'abap_false', 'i', 'c', 'n', 'p', 'd', 't',
  'x', 'xstring', 'f', 'decfloat16', 'decfloat34', 'int1', 'int2', 'int4', 'int8',
  'char10', 'char20', 'char30', 'char40', 'char50',
  'ebeln', 'ebelp', 'netpr', 'waers', 'bukrs', 'lifnr', 'matnr', 'werks', 'lgort',
  'sy', 'syst', 'data', 'table', 'standard', 'sorted', 'hashed',
  'clnt', 'curr', 'cuky',
])

// SAP standard tables to flag as external dependencies
const SAP_STANDARD_TABLES = new Set([
  'ekko', 'ekpo', 'eban', 'ebkn', 'eket', 'lfa1', 'lfb1', 'mara', 'marc', 'mard',
  'vbak', 'vbap', 'bseg', 'bkpf', 'usr02', 'adrc', 't001', 't001w',
])


export class SAPParser {

  /**
   * Parse a single SAP artifact file.
   * @param {string} filePath - Absolute path to the file
   * @returns {object} Parsed object metadata
   */
  async parseFile(filePath) {
    const ext = extname(filePath).toLowerCase()
    const content = await readFile(filePath, 'utf-8')

    switch (ext) {
      case '.abap':
        return this._parseABAP(filePath, content)
      case '.cds':
        return this._parseCDS(filePath, content)
      case '.tabl':
        return this._parseTable(filePath, content)
      default:
        return {
          objectName: basename(filePath, ext),
          objectType: 'UNKNOWN',
          filePath,
          linesOfCode: content.split('\n').length,
          references: [],
          findings: [],
          raw: content,
        }
    }
  }

  /**
   * Scan an entire package directory.
   * @param {string} packagePath - Path to the package directory
   * @returns {object} { packageName, objects[], metadata }
   */
  async scanPackage(packagePath) {
    const entries = await readdir(packagePath)
    const supportedExts = new Set(['.abap', '.cds', '.tabl'])

    // Read package metadata if available
    let metadata = null
    if (entries.includes('metadata.json')) {
      const raw = await readFile(join(packagePath, 'metadata.json'), 'utf-8')
      metadata = JSON.parse(raw)
    }

    // Parse all supported files
    const objects = []
    for (const entry of entries) {
      const ext = extname(entry).toLowerCase()
      if (!supportedExts.has(ext)) continue

      const fullPath = join(packagePath, entry)
      const info = await stat(fullPath)
      if (!info.isFile()) continue

      const parsed = await this.parseFile(fullPath)
      objects.push(parsed)
    }

    const packageName = metadata?.package || basename(packagePath)

    return {
      packageName,
      packagePath,
      metadata,
      objects,
      statistics: {
        totalObjects: objects.length,
        totalLinesOfCode: objects.reduce((sum, o) => sum + (o.linesOfCode || 0), 0),
        totalFindings: objects.reduce((sum, o) => sum + (o.findings?.length || 0), 0),
        totalReferences: objects.reduce((sum, o) => sum + (o.references?.length || 0), 0),
        byType: this._countByType(objects),
      },
    }
  }

  /**
   * Detect the object type from a file.
   * @param {string} filePath
   * @param {string} content
   * @returns {string} ObjectType enum value
   */
  detectObjectType(filePath, content) {
    const ext = extname(filePath).toLowerCase()

    if (ext === '.tabl') return 'TABLE'
    if (ext === '.cds') return 'CDS_VIEW'

    if (ext === '.abap') {
      if (PATTERNS.INTERFACE_DEF.test(content)) return 'ABAP_INTERFACE'
      if (PATTERNS.CLASS_DEF.test(content)) return 'ABAP_CLASS'
      if (PATTERNS.FUNCTION_DEF.test(content)) return 'FUNCTION_MODULE'
      if (PATTERNS.REPORT_DEF.test(content)) return 'PROGRAM'
      // If it contains CLASS IMPLEMENTATION but not DEFINITION, still a class
      if (PATTERNS.CLASS_IMPL.test(content)) return 'ABAP_CLASS'
      return 'PROGRAM'
    }

    return 'UNKNOWN'
  }

  /**
   * Extract references to other objects from source code.
   * @param {string} content - Source code content
   * @param {string} objectType - Type of the source object
   * @returns {object[]} Array of { targetName, referenceType, lineNumber }
   */
  extractReferences(content, objectType) {
    if (objectType === 'TABLE') return []
    if (objectType === 'CDS_VIEW') return this._extractCDSReferences(content)
    return this._extractABAPReferences(content)
  }

  // ═══════════════════════════════════════════════
  // Private: ABAP Parser
  // ═══════════════════════════════════════════════

  /** @private */
  _parseABAP(filePath, content) {
    const objectType = this.detectObjectType(filePath, content)
    const objectName = this._extractObjectName(content, objectType) || basename(filePath, '.abap')
    const references = this._extractABAPReferences(content)
    const findings = this._findABAPAntiPatterns(content, objectName)
    const lines = content.split('\n')

    // Count non-comment, non-empty lines
    const codeLOC = lines.filter(l => {
      const trimmed = l.trim()
      return trimmed.length > 0 && !trimmed.startsWith('*') && !trimmed.startsWith('"')
    }).length

    return {
      objectName,
      objectType,
      filePath,
      linesOfCode: lines.length,
      codeLines: codeLOC,
      references,
      findings,
      interfaces: this._extractInterfaces(content),
      methods: this._extractMethods(content),
      raw: content,
    }
  }

  /** @private */
  _extractObjectName(content, objectType) {
    let match
    switch (objectType) {
      case 'ABAP_CLASS':
        match = content.match(PATTERNS.CLASS_DEF) || content.match(PATTERNS.CLASS_IMPL)
        return match?.[1]?.toUpperCase()
      case 'ABAP_INTERFACE':
        match = content.match(PATTERNS.INTERFACE_DEF)
        return match?.[1]?.toUpperCase()
      case 'FUNCTION_MODULE':
        match = content.match(PATTERNS.FUNCTION_DEF)
        return match?.[1]?.toUpperCase()
      case 'PROGRAM':
        match = content.match(PATTERNS.REPORT_DEF)
        return match?.[1]?.toUpperCase()
      default:
        return null
    }
  }

  /** @private */
  _extractInterfaces(content) {
    const interfaces = []
    let match
    const regex = new RegExp(PATTERNS.INTERFACES.source, 'gim')
    while ((match = regex.exec(content)) !== null) {
      interfaces.push(match[1].toUpperCase())
    }
    return interfaces
  }

  /** @private */
  _extractMethods(content) {
    const methods = []
    const regex = /^\s*METHODS?\s+(\w+)/gim
    let match
    while ((match = regex.exec(content)) !== null) {
      const name = match[1].toUpperCase()
      if (name !== 'CONSTRUCTOR') {
        methods.push(name)
      } else {
        methods.push('CONSTRUCTOR')
      }
    }
    return methods
  }

  /** @private */
  _extractABAPReferences(content) {
    const refs = []
    const seen = new Set()
    const lines = content.split('\n')

    const addRef = (targetName, referenceType, lineNum) => {
      const name = targetName.toUpperCase()
      if (SAP_BUILTIN_TYPES.has(name.toLowerCase())) return
      const key = `${name}:${referenceType}`
      if (seen.has(key)) return
      seen.add(key)
      refs.push({ targetName: name, referenceType, lineNumber: lineNum })
    }

    // Find line-by-line for accurate line numbers
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]
      const lineNum = i + 1
      let m

      // INTERFACES implementation
      m = line.match(/^\s*INTERFACES\s+(\w+)/i)
      if (m) addRef(m[1], 'IMPLEMENTS', lineNum)

      // INHERITING FROM
      m = line.match(/INHERITING\s+FROM\s+(\w+)/i)
      if (m) addRef(m[1], 'INHERITS', lineNum)

      // TYPE REF TO (class/interface references)
      const refToRegex = /TYPE\s+REF\s+TO\s+(\w+)/gi
      while ((m = refToRegex.exec(line)) !== null) {
        addRef(m[1], 'USES', lineNum)
      }

      // CREATE OBJECT
      const createRegex = /CREATE\s+OBJECT\s+(\w+)/gi
      while ((m = createRegex.exec(line)) !== null) {
        // The type is usually on the DATA declaration, but mark the usage
      }

      // CALL FUNCTION
      m = line.match(/CALL\s+FUNCTION\s+'(\w+)'/i)
      if (m) addRef(m[1], 'CALLS', lineNum)

      // SELECT FROM (table reads)
      m = line.match(/\bFROM\s+(\w+)\b/i)
      if (m && /SELECT/i.test(lines.slice(Math.max(0, i - 3), i + 1).join(' '))) {
        addRef(m[1], 'READS', lineNum)
      }

      // MODIFY/INSERT/UPDATE/DELETE table
      m = line.match(/^\s*(?:INSERT|UPDATE|DELETE|MODIFY)\s+(?:INTO\s+)?(\w+)/i)
      if (m && !['data', 'table', 'into'].includes(m[1].toLowerCase())) {
        addRef(m[1], 'MODIFIES', lineNum)
      }

      // DATA TYPE (custom type references)
      const typeRegex = /\bTYPE\s+(?:STANDARD\s+TABLE\s+OF\s+)?(\w+)/gi
      while ((m = typeRegex.exec(line)) !== null) {
        const typeName = m[1]
        // Only Z-custom types
        if (typeName.toUpperCase().startsWith('Z')) {
          addRef(typeName, 'USES', lineNum)
        }
      }
    }

    return refs
  }

  /** @private */
  _findABAPAntiPatterns(content, objectName) {
    const findings = []
    const lines = content.split('\n')

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]
      const lineNum = i + 1
      let m

      // Direct DB access (SELECT ... FROM ... INTO)
      if (/^\s*SELECT\s+/i.test(line) || /\bFROM\s+\w+\s/i.test(line)) {
        const selectBlock = lines.slice(Math.max(0, i - 2), i + 3).join(' ')
        m = selectBlock.match(/SELECT\s+.*?\s+FROM\s+(\w+)/i)
        if (m) {
          const table = m[1].toUpperCase()
          findings.push({
            source: 'CLEAN_CORE_CHECK',
            severity: table.startsWith('Z') ? 'WARNING' : 'ERROR',
            category: 'DIRECT_DB_ACCESS',
            title: `Direct database access on ${table}`,
            description: `Direct SELECT statement on table ${table}. In Clean Core, data access should go through released CDS views or APIs.`,
            remediation: `Replace direct SELECT with a call to a released CDS view or RAP business object.`,
            lineNumber: lineNum,
          })
        }
      }

      // CALL FUNCTION (legacy FM calls)
      m = line.match(/CALL\s+FUNCTION\s+'(\w+)'/i)
      if (m) {
        const fm = m[1].toUpperCase()
        findings.push({
          source: 'CLEAN_CORE_CHECK',
          severity: fm.startsWith('Z') ? 'WARNING' : 'ERROR',
          category: 'API_COMPATIBILITY',
          title: `Legacy function module call: ${fm}`,
          description: `CALL FUNCTION '${fm}' uses the legacy FM interface. In S/4HANA Clean Core, prefer released APIs or RAP actions.`,
          remediation: fm.startsWith('BAPI_')
            ? `Check if BAPI ${fm} is released for Cloud Development. If not, use the equivalent RAP API.`
            : `Replace with a released API or wrap in a clean API wrapper.`,
          lineNumber: lineNum,
        })
      }

      // Hardcoded values
      m = line.match(/=\s*(\d{3,})\b/)
      if (m && !/^\s*\*/.test(line) && !/^\s*"/.test(line)) {
        const isThreshold = /threshold|limit|amount|config/i.test(line)
        if (isThreshold) {
          findings.push({
            source: 'ATC_CHECK',
            severity: 'WARNING',
            category: 'HARDCODED_LOGIC',
            title: `Hardcoded value: ${m[1]}`,
            description: `Hardcoded numeric value ${m[1]} found. Business-critical values should be configurable.`,
            remediation: `Move to a configuration table or BAdI parameter.`,
            lineNumber: lineNum,
          })
        }
      }

      // Hardcoded string in config context
      m = line.match(/=\s*'([A-Z_]{3,})'/i)
      if (m && /config|default|setting/i.test(line)) {
        findings.push({
          source: 'ATC_CHECK',
          severity: 'INFO',
          category: 'HARDCODED_LOGIC',
          title: `Hardcoded config value: '${m[1]}'`,
          description: `Hardcoded string '${m[1]}' used in configuration context.`,
          remediation: `Consider using a configuration table or customizing entry.`,
          lineNumber: lineNum,
        })
      }

      // CREATE OBJECT direct instantiation (tight coupling)
      m = line.match(/CREATE\s+OBJECT\s+(\w+)/i)
      if (m) {
        findings.push({
          source: 'CLEAN_CORE_CHECK',
          severity: 'INFO',
          category: 'COUPLING',
          title: `Direct object instantiation: ${m[1]}`,
          description: `CREATE OBJECT creates tight coupling. Consider dependency injection or factory pattern.`,
          remediation: `Use constructor injection or a factory class to decouple instantiation.`,
          lineNumber: lineNum,
        })
      }
    }

    return findings
  }

  // ═══════════════════════════════════════════════
  // Private: CDS Parser
  // ═══════════════════════════════════════════════

  /** @private */
  _parseCDS(filePath, content) {
    const match = content.match(PATTERNS.CDS_VIEW_DEF)
    const objectName = match?.[1]?.toUpperCase() || basename(filePath, '.cds').toUpperCase()
    const references = this._extractCDSReferences(content)
    const findings = this._findCDSAntiPatterns(content, objectName)
    const lines = content.split('\n')

    // Extract annotations
    const annotations = []
    const annotRegex = /@(\w+(?:\.\w+)*)\s*:\s*(.+)/g
    let m
    while ((m = annotRegex.exec(content)) !== null) {
      annotations.push({ key: m[1], value: m[2].trim() })
    }

    return {
      objectName,
      objectType: 'CDS_VIEW',
      filePath,
      linesOfCode: lines.length,
      codeLines: lines.filter(l => l.trim().length > 0 && !l.trim().startsWith('//')).length,
      references,
      findings,
      annotations,
      raw: content,
    }
  }

  /** @private */
  _extractCDSReferences(content) {
    const refs = []
    const seen = new Set()
    const lines = content.split('\n')

    const addRef = (targetName, referenceType, lineNum) => {
      const name = targetName.toUpperCase()
      const key = `${name}:${referenceType}`
      if (seen.has(key)) return
      seen.add(key)
      refs.push({ targetName: name, referenceType, lineNumber: lineNum })
    }

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]
      const lineNum = i + 1
      let m

      // select from <table/view>
      m = line.match(/as\s+select\s+from\s+(\w+)/i)
      if (m) addRef(m[1], 'READS', lineNum)

      // association to <view>
      const assocRegex = /association\s+\[.*?\]\s+to\s+(\w+)/gi
      while ((m = assocRegex.exec(line)) !== null) {
        addRef(m[1], 'USES', lineNum)
      }
    }

    return refs
  }

  /** @private */
  _findCDSAntiPatterns(content, objectName) {
    const findings = []

    // Check if using standard VDM annotations
    if (!/@VDM\.viewType/i.test(content)) {
      findings.push({
        source: 'CLEAN_CORE_CHECK',
        severity: 'INFO',
        category: 'API_COMPATIBILITY',
        title: 'Missing VDM annotation',
        description: `CDS view ${objectName} does not have @VDM.viewType annotation. This is recommended for Clean Core compliance.`,
        remediation: 'Add @VDM.viewType: #BASIC, #COMPOSITE, or #CONSUMPTION annotation.',
        lineNumber: 1,
      })
    }

    // Check for authorization check
    if (!/@AccessControl\.authorizationCheck/i.test(content)) {
      findings.push({
        source: 'ATC_CHECK',
        severity: 'WARNING',
        category: 'SECURITY',
        title: 'Missing access control annotation',
        description: `CDS view ${objectName} does not define @AccessControl.authorizationCheck.`,
        remediation: 'Add @AccessControl.authorizationCheck: #CHECK and create a corresponding DCL.',
        lineNumber: 1,
      })
    }

    return findings
  }

  // ═══════════════════════════════════════════════
  // Private: Table Parser
  // ═══════════════════════════════════════════════

  /** @private */
  _parseTable(filePath, content) {
    const data = JSON.parse(content)
    const objectName = data.tableName?.toUpperCase() || basename(filePath, '.tabl').toUpperCase()
    const findings = this._findTableAntiPatterns(data, objectName)

    return {
      objectName,
      objectType: 'TABLE',
      filePath,
      linesOfCode: content.split('\n').length,
      codeLines: 0,
      references: [],
      findings,
      tableDetails: {
        deliveryClass: data.deliveryClass,
        tableCategory: data.tableCategory,
        fieldCount: data.fields?.length || 0,
        fields: data.fields || [],
      },
      raw: content,
    }
  }

  /** @private */
  _findTableAntiPatterns(data, objectName) {
    const findings = []

    // Custom Z-table → might need to be migrated to extension table
    if (objectName.startsWith('Z') || objectName.startsWith('Y')) {
      findings.push({
        source: 'CLEAN_CORE_CHECK',
        severity: 'INFO',
        category: 'API_COMPATIBILITY',
        title: `Custom table: ${objectName}`,
        description: `Custom table ${objectName} needs evaluation for Clean Core compliance. Consider if this data can be modeled as a RAP extension.`,
        remediation: 'Evaluate if this table can be replaced by a released extension point or CDS-based persistence.',
        lineNumber: 1,
      })
    }

    // CURR/CUKY fields without proper reference
    const currFields = data.fields?.filter(f => f.type === 'CURR') || []
    const cukyFields = data.fields?.filter(f => f.type === 'CUKY') || []
    if (currFields.length > 0 && cukyFields.length === 0) {
      findings.push({
        source: 'ATC_CHECK',
        severity: 'WARNING',
        category: 'DEPRECATED_USAGE',
        title: `Currency field without CUKY reference`,
        description: `Table ${objectName} has CURR fields but no CUKY reference field.`,
        remediation: 'Add a CUKY reference field for currency amount fields.',
        lineNumber: 1,
      })
    }

    return findings
  }

  // ═══════════════════════════════════════════════
  // Helpers
  // ═══════════════════════════════════════════════

  /** @private */
  _countByType(objects) {
    const counts = {}
    for (const obj of objects) {
      counts[obj.objectType] = (counts[obj.objectType] || 0) + 1
    }
    return counts
  }
}

export default SAPParser
