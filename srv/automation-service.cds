/**
 * SAP ChangePilot AI — Automation Service
 * 
 * Background service that listens to domain events (e.g. via Event Mesh)
 * and triggers external automation pipelines like n8n or CI/CD.
 */
service AutomationService @(path: '/api/automation') {
  // Empty service just to bootstrap the event handlers
  // In a real scenario, could expose webhook callbacks
  @readonly
  entity AutomationLogs {
    key ID : UUID;
    message : String;
  }
}
