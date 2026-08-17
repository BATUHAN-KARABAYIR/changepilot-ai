/**
 * Google Gemini AI Provider
 *
 * Connects to the Google Gemini API (via Google AI Studio)
 * for LLM completions. Uses the free tier.
 *
 * Features:
 *   - Structured JSON output with response schema
 *   - Automatic retry with exponential backoff
 *   - Token usage tracking
 *   - Error handling with meaningful messages
 */

import { AIProvider } from './provider.js'

const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models'

export class GeminiProvider extends AIProvider {

  constructor(config = {}) {
    super({
      model: config.model || process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite',
      maxRetries: config.maxRetries || 3,
      ...config
    })
    this.apiKey = config.apiKey || process.env.GEMINI_API_KEY
    if (!this.apiKey) {
      console.warn('[GeminiProvider] No GEMINI_API_KEY found. Provider will not be available.')
    }
  }

  /**
   * Send a completion request to Gemini.
   */
  async complete(params) {
    const {
      systemPrompt,
      userPrompt,
      responseSchema,
      temperature = 0.3
    } = params

    const contents = []

    // System instruction goes as a separate field in Gemini API
    const systemInstruction = systemPrompt
      ? { parts: [{ text: systemPrompt }] }
      : undefined

    // User message
    contents.push({
      role: 'user',
      parts: [{ text: userPrompt }]
    })

    // Build generation config
    const generationConfig = {
      temperature,
      maxOutputTokens: 8192,
    }

    // If a JSON schema is provided, use structured output
    if (responseSchema) {
      generationConfig.responseMimeType = 'application/json'
      generationConfig.responseSchema = responseSchema
    }

    const body = {
      contents,
      generationConfig,
    }

    if (systemInstruction) {
      body.systemInstruction = systemInstruction
    }

    // Retry loop
    let lastError
    for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
      try {
        const url = `${GEMINI_BASE_URL}/${this.model}:generateContent?key=${this.apiKey}`

        const response = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        })

        if (!response.ok) {
          const errorBody = await response.text()
          throw new Error(`Gemini API error (${response.status}): ${errorBody}`)
        }

        const data = await response.json()

        // Extract content from response
        const candidate = data.candidates?.[0]
        if (!candidate) {
          throw new Error('No candidates returned from Gemini')
        }

        const content = candidate.content?.parts
          ?.map(p => p.text)
          .join('') || ''

        // Extract usage metadata
        const usage = data.usageMetadata || {}

        return {
          content,
          toolCalls: null,
          usage: {
            promptTokens: usage.promptTokenCount || 0,
            completionTokens: usage.candidatesTokenCount || 0,
            totalTokens: usage.totalTokenCount || 0
          }
        }

      } catch (error) {
        lastError = error
        console.warn(`[GeminiProvider] Attempt ${attempt}/${this.maxRetries} failed:`, error.message)

        if (attempt < this.maxRetries) {
          // Exponential backoff: 1s, 2s, 4s
          const delay = Math.pow(2, attempt - 1) * 1000
          await new Promise(resolve => setTimeout(resolve, delay))
        }
      }
    }

    throw new Error(`Gemini API failed after ${this.maxRetries} attempts: ${lastError?.message}`)
  }

  /**
   * Check if the provider is available and configured.
   */
  async isAvailable() {
    if (!this.apiKey) return false

    try {
      const url = `${GEMINI_BASE_URL}/${this.model}:generateContent?key=${this.apiKey}`
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: 'Say OK' }] }],
          generationConfig: { maxOutputTokens: 10 }
        })
      })
      return response.ok
    } catch {
      return false
    }
  }

  /**
   * Parse JSON from Gemini response content.
   * Handles cases where response might be wrapped in markdown code blocks.
   */
  parseJSON(content) {
    // Try direct parse first
    try {
      return JSON.parse(content)
    } catch {
      // Try extracting from markdown code block
      const match = content.match(/```(?:json)?\s*\n?([\s\S]*?)```/)
      if (match) {
        return JSON.parse(match[1].trim())
      }
      throw new Error(`Failed to parse Gemini response as JSON: ${content.substring(0, 200)}`)
    }
  }
}

export default GeminiProvider
