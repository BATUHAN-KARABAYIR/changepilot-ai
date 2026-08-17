/**
 * Dependency Graph Engine
 *
 * Deterministic tool — builds and queries a directed graph
 * of SAP object dependencies. No AI involved.
 *
 * Capabilities:
 *   - Build graph from dependency records
 *   - Find all dependencies (direct and transitive)
 *   - Detect circular dependencies (Tarjan's or color-based DFS)
 *   - Calculate impact score (how many objects affected by a change)
 *   - Find critical path / most impactful objects
 *   - Determine optimal migration order (Topological Sort / Kahn's algorithm)
 *   - Export graph for visualization
 */

export class DependencyGraph {

  constructor() {
    /** @type {Map<string, object>} Node ID → node data */
    this.nodes = new Map()
    /** @type {Map<string, object[]>} Source ID → array of edges */
    this.edges = new Map()
    /** @type {Map<string, object[]>} Target ID → array of incoming edges (reverse graph) */
    this.incomingEdges = new Map()
  }

  /**
   * Build the graph automatically from parser output.
   * @param {object[]} parsedObjects - Array of objects from SAPParser.scanPackage
   */
  buildFromParsedObjects(parsedObjects) {
    // 1. Add all known nodes
    for (const obj of parsedObjects) {
      this.addNode(obj.objectName, {
        type: obj.objectType,
        linesOfCode: obj.linesOfCode,
        findingsCount: obj.findings?.length || 0,
        // Store reference to original object for convenience
        _raw: obj
      })
    }

    // 2. Add edges based on references
    for (const obj of parsedObjects) {
      if (!obj.references) continue

      for (const ref of obj.references) {
        // We only add edges where the target is also a known node in our package/scope.
        // For external dependencies (like SAP standard tables), we might add them as "external nodes".
        // But for this scope, let's just add them.
        
        if (!this.nodes.has(ref.targetName)) {
           // Add external node on the fly
           this.addNode(ref.targetName, { type: 'EXTERNAL', external: true })
        }

        this.addEdge(obj.objectName, ref.targetName, {
          type: ref.referenceType,
          lineNumber: ref.lineNumber
        })
      }
    }
  }

  /**
   * Add a node (SAP object) to the graph.
   * @param {string} id - Object name
   * @param {object} data - Object metadata
   */
  addNode(id, data) {
    if (!this.nodes.has(id)) {
      this.nodes.set(id, data)
      this.edges.set(id, [])
      this.incomingEdges.set(id, [])
    } else {
      // merge data if node already exists (e.g., was added as external first)
      this.nodes.set(id, { ...this.nodes.get(id), ...data, external: false })
    }
  }

  /**
   * Add an edge (dependency) to the graph.
   * @param {string} sourceId
   * @param {string} targetId
   * @param {object} data - Dependency metadata
   */
  addEdge(sourceId, targetId, data) {
    // Ensure nodes exist
    if (!this.nodes.has(sourceId)) this.addNode(sourceId, { type: 'UNKNOWN', external: true })
    if (!this.nodes.has(targetId)) this.addNode(targetId, { type: 'UNKNOWN', external: true })

    this.edges.get(sourceId).push({ target: targetId, ...data })
    this.incomingEdges.get(targetId).push({ source: sourceId, ...data })
  }

  /**
   * Get all transitive dependencies of an object (what it depends on).
   * Uses BFS.
   * @param {string} objectId
   * @returns {string[]} Array of dependent object IDs
   */
  getTransitiveDependencies(objectId) {
    const visited = new Set()
    const queue = [objectId]
    visited.add(objectId)

    const result = []

    while (queue.length > 0) {
      const current = queue.shift()
      const outEdges = this.edges.get(current) || []
      
      for (const edge of outEdges) {
        if (!visited.has(edge.target)) {
          visited.add(edge.target)
          queue.push(edge.target)
          result.push(edge.target)
        }
      }
    }

    return result
  }

  /**
   * Detect circular dependencies in the graph using Tarjan's strongly connected components algorithm.
   * @returns {string[][]} Array of cycles (each cycle is array of IDs, length > 1)
   */
  findCircularDependencies() {
    let index = 0
    const stack = []
    const indices = new Map()
    const lowlink = new Map()
    const onStack = new Set()
    const sccs = [] // Strongly connected components

    const strongconnect = (v) => {
      indices.set(v, index)
      lowlink.set(v, index)
      index++
      stack.push(v)
      onStack.add(v)

      const outEdges = this.edges.get(v) || []
      for (const edge of outEdges) {
        const w = edge.target
        if (!indices.has(w)) {
          strongconnect(w)
          lowlink.set(v, Math.min(lowlink.get(v), lowlink.get(w)))
        } else if (onStack.has(w)) {
          lowlink.set(v, Math.min(lowlink.get(v), indices.get(w)))
        }
      }

      if (lowlink.get(v) === indices.get(v)) {
        const scc = []
        let w
        do {
          w = stack.pop()
          onStack.delete(w)
          scc.push(w)
        } while (w !== v)
        sccs.push(scc)
      }
    }

    for (const node of this.nodes.keys()) {
      if (!indices.has(node)) {
        strongconnect(node)
      }
    }

    // Filter SCCs to only those representing cycles (size > 1)
    // Note: Self-loops aren't caught by this if we only look at size > 1, 
    // but usually in SAP context we care about multi-object cycles.
    return sccs.filter(scc => scc.length > 1)
  }

  /**
   * Calculate the impact score for each object.
   * Impact = number of objects that depend on this object (transitively).
   * Calculates using BFS on the reversed graph.
   * @returns {Map<string, number>} Object ID → impact score
   */
  calculateImpactScores() {
    const impactScores = new Map()

    for (const node of this.nodes.keys()) {
      const visited = new Set()
      const queue = [node]
      visited.add(node)
      let count = 0

      while (queue.length > 0) {
        const current = queue.shift()
        const inEdges = this.incomingEdges.get(current) || []
        
        for (const edge of inEdges) {
          if (!visited.has(edge.source)) {
            visited.add(edge.source)
            queue.push(edge.source)
            count++
          }
        }
      }
      impactScores.set(node, count)
    }

    return impactScores
  }

  /**
   * Determine optimal migration order using topological sort (Kahn's algorithm).
   * Objects with no dependencies should be migrated first.
   * If there's a cycle, Kahn's algorithm will only return the non-cyclic part.
   * @returns {string[]} Ordered list of object IDs
   */
  getMigrationOrder() {
    const inDegree = new Map()
    for (const node of this.nodes.keys()) {
      // Calculate out-degree for Kahn's (since we want leaves first)
      // Actually, standard Kahn's sorts by in-degree=0.
      // If A depends on B (A -> B), B has in-degree from A.
      // For migration, we want B migrated before A.
      // So B is a leaf in the dependency graph.
      // We should sort by OUT-degree = 0, or reverse the graph and do standard Kahn's.
      inDegree.set(node, (this.edges.get(node) || []).length)
    }

    const queue = []
    for (const [node, degree] of inDegree.entries()) {
      if (degree === 0) queue.push(node)
    }

    const order = []
    while (queue.length > 0) {
      const current = queue.shift()
      order.push(current)

      // Find all objects that depend on current (incoming edges in original graph)
      const dependents = this.incomingEdges.get(current) || []
      for (const edge of dependents) {
        const dependentNode = edge.source
        const currentDegree = inDegree.get(dependentNode) - 1
        inDegree.set(dependentNode, currentDegree)
        if (currentDegree === 0) {
          queue.push(dependentNode)
        }
      }
    }

    return order
  }

  /**
   * Export graph data for visualization.
   * @returns {object} { nodes: [...], edges: [...] }
   */
  toVisualizationData() {
    const nodes = []
    for (const [id, data] of this.nodes.entries()) {
      nodes.push({ id, ...data })
    }

    const edges = []
    for (const [source, outEdges] of this.edges.entries()) {
      for (const edge of outEdges) {
        edges.push({ source, target: edge.target, ...edge })
      }
    }

    return { nodes, edges }
  }
}

export default DependencyGraph
