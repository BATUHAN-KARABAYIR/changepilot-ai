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
 *   - Identify Clean Core anti-patterns (direct DB, hardcoded values)
 *
 * Supported File Types:
 *   .abap → ABAP Class, Interface, Function Module, Program
 *   .cds  → CDS View (ABAP CDS, not CAP CDS)
 *   .tabl → Table metadata (JSON format)
 *
 * Status: STUB — Full implementation on Day 2
 */

export class SAPParser {

  /**
   * Parse a single SAP artifact file.
   * @param {string} filePath - Absolute path to the file
   * @returns {object} Parsed object metadata
   */
  async parseFile(filePath) {
    // TODO: Implement on Day 2
    throw new Error('SAPParser.parseFile() not yet implemented')
  }

  /**
   * Scan an entire package directory.
   * @param {string} packagePath - Path to the package directory
   * @returns {object[]} Array of parsed objects
   */
  async scanPackage(packagePath) {
    // TODO: Implement on Day 2
    throw new Error('SAPParser.scanPackage() not yet implemented')
  }

  /**
   * Detect the object type from a file.
   * @param {string} filePath
   * @param {string} content
   * @returns {string} ObjectType enum value
   */
  detectObjectType(filePath, content) {
    // TODO: Implement on Day 2
    throw new Error('SAPParser.detectObjectType() not yet implemented')
  }

  /**
   * Extract references to other objects from source code.
   * This is the key input for the dependency graph.
   * @param {string} content - Source code content
   * @param {string} objectType - Type of the source object
   * @returns {object[]} Array of { targetName, referenceType, lineNumber }
   */
  extractReferences(content, objectType) {
    // TODO: Implement on Day 2
    throw new Error('SAPParser.extractReferences() not yet implemented')
  }
}

export default SAPParser
