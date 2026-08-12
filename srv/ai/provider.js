/**
 * AI Provider — Base Interface
 *
 * Defines the contract for all AI providers (mock, SAP GenAI Hub, etc.)
 * Every agent calls through this interface, never directly to an LLM.
 *
 * Design Decision:
 *   Agents call provider.complete() with structured prompts.
 *   Provider handles model selection, token tracking, and retry.
 *   Output must conform to a JSON schema passed by the agent.
 *
 * Status: STUB — Full implementation on Day 6
 */

export class AIProvider {

  constructor(config = {}) {
    this.model = config.model || 'unknown'
    this.maxRetries = config.maxRetries || 3
  }

  /**
   * Send a completion request to the AI model.
   * @param {object} params
   * @param {string} params.systemPrompt - System instruction
   * @param {string} params.userPrompt - User message
   * @param {object} [params.tools] - Available tool definitions
   * @param {object} [params.responseSchema] - Expected JSON schema
   * @param {number} [params.temperature=0.3] - Creativity parameter
   * @returns {object} { content, toolCalls, usage: { promptTokens, completionTokens } }
   */
  async complete(params) {
    throw new Error('AIProvider.complete() must be implemented by subclass')
  }

  /**
   * Check if the provider is available and configured.
   * @returns {boolean}
   */
  async isAvailable() {
    return false
  }

  /**
   * Get provider metadata.
   * @returns {object} { name, model, maxTokens }
   */
  getInfo() {
    return {
      name: this.constructor.name,
      model: this.model
    }
  }
}

export default AIProvider
