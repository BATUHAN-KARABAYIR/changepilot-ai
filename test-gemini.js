import 'dotenv/config'
import { GeminiProvider } from './srv/ai/gemini-provider.js'

const gemini = new GeminiProvider()

console.log('Testing Gemini API connection...')
console.log('Model:', gemini.model)

try {
  const available = await gemini.isAvailable()
  console.log('Available:', available)

  if (available) {
    const result = await gemini.complete({
      systemPrompt: 'Sen SAP danışmanısın. Kısa ve öz cevap ver.',
      userPrompt: 'SAP Clean Core nedir? Tek cümlede açıkla.',
      temperature: 0.3
    })
    console.log('\nResponse:', result.content)
    console.log('Tokens:', result.usage)
  } else {
    console.log('❌ Gemini API is not available. Check your GEMINI_API_KEY.')
  }
} catch (err) {
  console.error('Error:', err.message)
}
