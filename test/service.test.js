import { describe, it, expect, beforeAll } from 'vitest'
import cds from '@sap/cds'

describe('ChangeService API Tests', () => {
  const { GET, POST } = cds.test(__dirname + '/..')

  it('should serve ChangeRequests OData endpoint', async () => {
    const { data } = await GET('/api/changes/ChangeRequests')
    expect(data.value).toBeDefined()
    expect(Array.isArray(data.value)).toBe(true)
  })

  it('should create a new ChangeRequest', async () => {
    const { data } = await POST('/api/changes/ChangeRequests', {
      title: 'Vitest Automated CR',
      description: 'Testing lifecycle'
    })
    expect(data.title).toBe('Vitest Automated CR')
    expect(data.status).toBe('NEW')
    expect(data.priority).toBe('MEDIUM')
  })

  it('should reject startAnalysis for non-existent CR', async () => {
    await expect(POST('/api/changes/startAnalysis', {
      changeRequestId: '00000000-0000-0000-0000-000000000000'
    })).rejects.toThrow(/not found/i)
  })
})
