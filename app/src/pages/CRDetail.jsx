import React, { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Play, CheckCircle2, CircleDashed, Check, X, AlertTriangle } from 'lucide-react'
import mermaid from 'mermaid'

mermaid.initialize({ startOnLoad: false, theme: 'default' })

export default function CRDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [cr, setCr] = useState(null)
  const [artifacts, setArtifacts] = useState([])
  const [recommendations, setRecommendations] = useState([])
  const [loading, setLoading] = useState(true)
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState(null)

  const fetchData = async () => {
    setLoading(true)
    setError(null)
    try {
      const headers = { 'Authorization': 'Basic YWRtaW46YWRtaW4=' }
      const crRes = await fetch(`/api/changes/ChangeRequests(${id})`, { headers })
      if (!crRes.ok) throw new Error(`CR Fetch Failed: ${crRes.status}`)
      const crData = await crRes.json()
      setCr(crData)

      const artRes = await fetch(`/api/changes/GeneratedArtifacts?$filter=recommendation/changeRequest_ID eq ${id}`, { headers })
      if (artRes.ok) {
        const artData = await artRes.json()
        setArtifacts(artData.value || [])
      }

      const recRes = await fetch(`/api/changes/Recommendations?$filter=changeRequest_ID eq ${id}`, { headers })
      if (recRes.ok) {
        const recData = await recRes.json()
        setRecommendations(recData.value || [])
      }
    } catch (e) {
      console.error(e)
      setError(e.message || "An unexpected error occurred.")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [id])

  useEffect(() => {
    // Render mermaid diagrams when artifacts load
    const diagram = artifacts.find(a => a.artifactType === 'ARCHITECTURE_DIAGRAM')
    if (diagram) {
      const match = diagram.content.match(/```mermaid\n([\s\S]*?)```/)
      if (match) {
        // Use a slight timeout to ensure DOM is updated
        setTimeout(() => {
          const el = document.getElementById('mermaid-render')
          if (el) {
            el.innerHTML = match[1]
            try {
              mermaid.run({ nodes: [el] })
            } catch (e) {
              console.error('Mermaid render error:', e)
            }
          }
        }, 100)
      }
    }
  }, [artifacts, cr])

  const startAnalysis = async () => {
    setStarting(true)
    setError(null)
    try {
      const res = await fetch('/api/changes/startAnalysis', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': 'Basic YWRtaW46YWRtaW4='
        },
        body: JSON.stringify({ changeRequestId: id })
      })
      if (!res.ok) throw new Error(`Analysis Failed: ${res.status}`)
      // Simüle edilen bekleme süresi, frontend'de animasyon hissi vermek için (Gerçekte backend'den event gelir)
      await new Promise(r => setTimeout(r, 2000))
      await fetchData()
    } catch (e) {
      console.error(e)
      setError("Failed to start AI Analysis. " + e.message)
    } finally {
      setStarting(false)
    }
  }

  const approveRecommendation = async (recId, decision) => {
    setError(null)
    try {
      const endpoint = decision === 'APPROVED' ? 'approveRecommendation' : 'rejectRecommendation'
      const res = await fetch(`/api/changes/${endpoint}`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': 'Basic YWRtaW46YWRtaW4='
        },
        body: JSON.stringify({ recommendationId: recId, comment: "Triggered from UI" })
      })
      if (!res.ok) throw new Error(`Approval Failed: ${res.status}`)
      await fetchData()
    } catch (e) {
      console.error(e)
      setError("Failed to save approval decision. " + e.message)
    }
  }

  if (loading) return <div style={{ padding: 24 }}>Loading details...</div>
  if (!cr || cr.error) return (
    <div style={{ padding: 24 }}>
      <button className="btn" style={{ background: 'rgba(255,255,255,0.05)', color: '#fff', marginBottom: 16 }} onClick={() => navigate(-1)}>← Back</button>
      <div className="error-card">
        <AlertTriangle size={24} color="#ef4444" />
        <div>
          <h3>Error Loading Details</h3>
          <p>{error || "The change request does not exist or the server is unreachable."}</p>
          <button className="btn" style={{ marginTop: 12, background: 'rgba(255,255,255,0.1)' }} onClick={fetchData}>Try Again</button>
        </div>
      </div>
    </div>
  )

  const diagram = artifacts.find(a => a.artifactType === 'ARCHITECTURE_DIAGRAM')
  const risk = artifacts.find(a => a.artifactType === 'RISK_REPORT')
  const activeRec = recommendations[0]

  return (
    <div>
      <div style={{ display: 'flex', gap: 16, alignItems: 'center', marginBottom: 8 }}>
        <button className="btn" style={{ background: 'rgba(255,255,255,0.05)', color: '#fff' }} onClick={() => navigate(-1)}>← Back</button>
        <h1 style={{ margin: 0 }}>{cr.title}</h1>
        <span className={`badge ${cr.status}`}>{cr.status}</span>
      </div>
      <p className="subtitle">{cr.description}</p>

      {error && (
        <div className="error-card" style={{ marginBottom: 24 }}>
          <AlertTriangle size={24} color="#ef4444" />
          <div>
            <h3>Action Failed</h3>
            <p>{error}</p>
          </div>
        </div>
      )}

      {/* AI Pipeline Control */}
      <div className="glass-card" style={{ padding: 24, marginBottom: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h3>Multi-Agent AI Pipeline</h3>
            <p style={{ color: '#94a3b8', fontSize: 14 }}>Triggers 5 specialist agents to analyze the custom code.</p>
          </div>
          {(cr.status === 'NEW' || cr.status === 'FAILED') && (
            <button className="btn btn-primary" onClick={startAnalysis} disabled={starting}>
              {starting ? (
                <span key="pulse" className="pulse" style={{ display:'inline-block', width:10, height:10, borderRadius:'50%', background:'#fff', marginRight:8 }}></span>
              ) : (
                <Play key="play" size={18} />
              )}
              <span>{starting ? 'Agents Running...' : 'Start AI Analysis'}</span>
            </button>
          )}
        </div>

        {cr.status !== 'NEW' && (
          <div style={{ display: 'flex', gap: 32, marginTop: 32 }}>
            {['Landscape', 'Dependency', 'Clean Core', 'Architecture', 'Specification'].map((step, i) => (
              <div key={step} className="pipeline-step">
                <div className={`step-icon ${cr.status === 'REVIEW_REQUIRED' || cr.status === 'APPROVED' ? 'done' : (starting && i === 2 ? 'active pulse' : 'done')}`}>
                  {cr.status === 'REVIEW_REQUIRED' || cr.status === 'APPROVED' ? <CheckCircle2 key="check" size={16} /> : <CircleDashed key="dash" size={16} />}
                </div>
                <span style={{ fontSize: 14, fontWeight: 500, color: '#f8fafc' }}>{step}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {(cr.status === 'REVIEW_REQUIRED' || cr.status === 'APPROVED') && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
          
          {/* Architecture Diagram */}
          {diagram && (
            <div className="glass-card" style={{ padding: 24 }}>
              <h3>Dependency Graph</h3>
              <div className="mermaid-container">
                <pre className="mermaid" id="mermaid-render"></pre>
              </div>
            </div>
          )}

          {/* AI Recommendation & Approval */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
            {activeRec && (
              <div className="glass-card" style={{ padding: 24 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <h3>AI Recommendation</h3>
                  {activeRec.approved && <span className="badge APPROVED">Approved</span>}
                </div>
                <div style={{ background: 'rgba(0,0,0,0.2)', padding: 16, borderRadius: 8, marginTop: 12 }}>
                  <p style={{ margin: 0, fontSize: 14 }}><strong>Strategy:</strong> {activeRec.strategy}</p>
                  <p style={{ margin: '8px 0 0 0', fontSize: 14 }}><strong>Confidence:</strong> {activeRec.confidence * 100}%</p>
                  <p style={{ margin: '8px 0 0 0', fontSize: 14, color: '#94a3b8' }}>{activeRec.reasoning}</p>
                </div>

                {!activeRec.approved && cr.status === 'REVIEW_REQUIRED' && (
                  <div style={{ display: 'flex', gap: 12, marginTop: 24 }}>
                    <button className="btn btn-success" style={{ flex: 1 }} onClick={() => approveRecommendation(activeRec.ID, 'APPROVED')}>
                      <Check size={18} /> Approve & Trigger Automation
                    </button>
                    <button className="btn btn-danger" style={{ flex: 1 }} onClick={() => approveRecommendation(activeRec.ID, 'REJECTED')}>
                      <X size={18} /> Reject
                    </button>
                  </div>
                )}
              </div>
            )}

            {risk && (
              <div className="glass-card" style={{ padding: 24, flex: 1 }}>
                <h3>Clean Core Risk Summary</h3>
                <div style={{ fontSize: 14, color: '#94a3b8', marginTop: 12 }}>
                  <p><strong>Total Findings:</strong> {cr.totalFindings}</p>
                  <p><strong>Critical Objects:</strong> {cr.criticalObjects}</p>
                  <p><strong>Overall Risk:</strong> <span className={`risk-${cr.overallRisk}`}>{cr.overallRisk}</span></p>
                </div>
              </div>
            )}
          </div>

        </div>
      )}

    </div>
  )
}
