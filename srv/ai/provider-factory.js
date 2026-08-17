/**
 * AI Provider Factory
 *
 * Creates the appropriate AI provider based on configuration.
 * Reads AI_PROVIDER from environment to determine which provider to use.
 */

import { GeminiProvider } from './gemini-provider.js'
import { MockAIProvider } from './mock-provider.js'

/**
 * Create an AI provider instance based on environment config.
 * @returns {import('./provider.js').AIProvider}
 */
export function createAIProvider() {
  const providerType = process.env.AI_PROVIDER || 'gemini'

  switch (providerType.toLowerCase()) {
    case 'gemini':
      return new GeminiProvider()
    case 'mock':
      return new MockAIProvider()
    default:
      console.warn(`[AI] Unknown provider "${providerType}", falling back to mock`)
      return new MockAIProvider()
  }
}

export default createAIProvider
