import { describe, it, expect, vi } from 'vitest'
import { OrchestratorAgent } from '../srv/agents/orchestrator.js'
import { MockAIProvider } from '../srv/ai/mock-provider.js'

describe('Orchestrator Agent Tests', () => {
  it('should run 5 specific AI agents in sequence', async () => {
    const aiProvider = new MockAIProvider()
    const orchestrator = new OrchestratorAgent({ aiProvider })

    // Mock callback
    const onAgentComplete = vi.fn()
    
    // Create a dummy CR object
    const cr = { ID: 'mock-cr-123', title: 'Test CR' }
    const path = '/mock/path'

    // Run
    const results = await orchestrator.analyze(cr, path, onAgentComplete)

    // Verify all 5 agents were called
    expect(onAgentComplete).toHaveBeenCalledTimes(5)
    
    // Check results structure
    expect(results).toHaveProperty('landscape')
    expect(results).toHaveProperty('dependency')
    expect(results).toHaveProperty('cleanCore')
    expect(results).toHaveProperty('architecture')
    expect(results).toHaveProperty('specifications')
  })
})
