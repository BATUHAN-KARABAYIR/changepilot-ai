/**
 * Mock AI Provider
 *
 * Returns deterministic, pre-configured responses for testing
 * and development without requiring real LLM access.
 *
 * Essential for:
 *   - Running the full pipeline without API keys
 *   - Unit testing agent behavior
 *   - Demo preparation
 *   - CI/CD pipelines
 *
 * Status: STUB — Full implementation on Day 6
 */

import { AIProvider } from './provider.js'

export class MockAIProvider extends AIProvider {

  constructor(config = {}) {
    super({ model: 'mock-v1', ...config })
    this.responses = config.responses || {}
    this.callLog = []
  }

  /**
   * Return a mock completion response.
   * Records the call for later inspection in tests.
   */
  async complete(params) {
    const call = {
      timestamp: new Date().toISOString(),
      systemPrompt: params.systemPrompt?.substring(0, 100),
      userPrompt: params.userPrompt?.substring(0, 100)
    }
    this.callLog.push(call)

    // Check for pre-configured response
    const key = this._matchKey(params)
    if (key && this.responses[key]) {
      return {
        content: JSON.stringify(this.responses[key]),
        toolCalls: null,
        usage: { promptTokens: 100, completionTokens: 50 }
      }
    }

    // Default mock response
    return {
      content: JSON.stringify({
        status: 'mock_response',
        message: 'This is a mock AI response for development',
        timestamp: new Date().toISOString()
      }),
      toolCalls: null,
      usage: { promptTokens: 100, completionTokens: 50 }
    }
  }

  async isAvailable() {
    return true
  }

  /**
   * Get the call log for test assertions.
   * @returns {object[]}
   */
  getCallLog() {
    return this.callLog
  }

  /**
   * Reset the call log.
   */
  resetCallLog() {
    this.callLog = []
  }

  /** @private */
  _matchKey(params) {
    // Simple key matching — can be extended
    for (const key of Object.keys(this.responses)) {
      if (params.userPrompt?.includes(key) ||
          params.systemPrompt?.includes(key)) {
        return key
      }
    }
    return null
  }
}

export default MockAIProvider
