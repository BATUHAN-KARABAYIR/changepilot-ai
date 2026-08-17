import cds from '@sap/cds'

/**
 * SAP ChangePilot AI — Automation Service Handler
 * 
 * Listens to domain events from the Change Service (e.g. Recommendations Approved)
 * and triggers external automations such as n8n workflows, Jenkins pipelines,
 * or SAP BTP CI/CD.
 */
export default class AutomationService extends cds.Service {
  async init() {
    const messaging = await cds.connect.to('messaging')

    // Listen to the Recommendation Approved event
    messaging.on('changepilot/automation/RecommendationApproved', async (msg) => {
      const { changeRequestId, recommendationId, approvedBy, comment } = msg.data
      
      console.log(`\n======================================================`)
      console.log(`[AutomationService] 🚀 EVENT RECEIVED: Recommendation Approved`)
      console.log(`[AutomationService] -> Change Request: ${changeRequestId}`)
      console.log(`[AutomationService] -> Approved By: ${approvedBy}`)
      console.log(`[AutomationService] -> Comment: "${comment || 'No comment'}"`)
      console.log(`======================================================\n`)

      // Trigger the external workflow
      await this._triggerN8nWorkflow(msg.data)
    })

    await super.init()
  }

  /**
   * Triggers an outbound webhook call to external CI/CD engine or n8n
   */
  async _triggerN8nWorkflow(payload) {
    console.log(`[AutomationService] 🔗 Triggering n8n Webhook for automated migration...`)
    
    const webhookUrl = process.env.WEBHOOK_URL
    if (!webhookUrl) {
      console.log(`[AutomationService] ⚠️ No WEBHOOK_URL defined. Skipping real automation.`)
      return
    }

    try {
      const response = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })

      if (response.ok) {
        console.log(`[AutomationService] ✅ Webhook triggered successfully (Status: ${response.status})`)
      } else {
        console.log(`[AutomationService] ❌ Webhook failed (Status: ${response.status})`)
      }
    } catch (error) {
      console.error(`[AutomationService] ❌ Webhook error:`, error)
    }
  }
}
