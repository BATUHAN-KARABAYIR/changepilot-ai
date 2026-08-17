/**
 * Mock AI Provider — for testing without real API
 */

import { AIProvider } from './provider.js'

export class MockAIProvider extends AIProvider {
  constructor() {
    super({ model: 'mock-v1' })
  }

  async complete(params) {
    return {
      content: JSON.stringify({
        summary: 'Mock AI response — no real AI provider configured.',
        recommendation: 'Configure GEMINI_API_KEY in .env for real AI analysis.'
      }),
      toolCalls: null,
      usage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 }
    }
  }

  async isAvailable() { return true }
}

export default MockAIProvider
