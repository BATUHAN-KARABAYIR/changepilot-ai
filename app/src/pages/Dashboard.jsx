import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { FileText, AlertTriangle, ShieldCheck } from 'lucide-react'

export default function Dashboard() {
  const [crs, setCrs] = useState([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState(null)
  const navigate = useNavigate()

  const fetchData = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/changes/ChangeRequests', {
        headers: {
          'Authorization': 'Basic YWRtaW46YWRtaW4='
        }
      })
      if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`)
      const data = await res.json()
      setCrs(data.value || [])
    } catch (err) {
      console.error(err)
      setError(err.message || 'Failed to connect to the backend server.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [])

  const totalCRs = crs.length
  const criticalCRs = crs.filter(c => c.overallRisk === 'CRITICAL' || c.overallRisk === 'HIGH').length
  const completedCRs = crs.filter(c => c.status === 'REVIEW_REQUIRED' || c.status === 'APPROVED').length

  return (
    <div>
      <h1 style={{ marginBottom: 8 }}>Dashboard</h1>
      <p className="subtitle">Overview of your SAP Custom Code Transformation</p>

      <div className="dashboard-grid">
        <div className="glass-card stat-card">
          <div className="stat-icon"><FileText size={24} /></div>
          <div className="stat-content">
            <div className="stat-label">Total Change Requests</div>
            <div className="stat-value">{totalCRs}</div>
          </div>
        </div>
        <div className="glass-card stat-card" style={{ borderColor: 'rgba(239, 68, 68, 0.2)' }}>
          <div className="stat-icon" style={{ color: '#ef4444' }}><AlertTriangle size={24} /></div>
          <div className="stat-content">
            <div className="stat-label">Critical Risks</div>
            <div className="stat-value">{criticalCRs}</div>
          </div>
        </div>
        <div className="glass-card stat-card">
          <div className="stat-icon" style={{ color: '#10b981' }}><ShieldCheck size={24} /></div>
          <div className="stat-content">
            <div className="stat-label">Analyses Completed</div>
            <div className="stat-value">{completedCRs}</div>
          </div>
        </div>
      </div>

      <div className="glass-card" style={{ padding: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <h3>Recent Change Requests</h3>
          <div style={{ display: 'flex', gap: 12 }}>
            <input 
              type="file" 
              id="abap-upload" 
              accept=".zip" 
              style={{ display: 'none' }} 
              onChange={async (e) => {
                const file = e.target.files[0]
                if (!file) return
                
                setUploading(true)
                setError(null)
                try {
                  const formData = new FormData()
                  formData.append('file', file)
                  
                  // 1. Upload ZIP to get packagePath
                  const uploadRes = await fetch('/api/uploadAbap', {
                    method: 'POST',
                    body: formData
                  })
                  if (!uploadRes.ok) throw new Error('ZIP Upload Failed')
                  const uploadData = await uploadRes.json()
                  
                  // 2. Create CR with packagePath
                  const newId = crypto.randomUUID()
                  const crRes = await fetch('/api/changes/ChangeRequests', {
                    method: 'POST',
                    headers: { 
                      'Content-Type': 'application/json',
                      'Authorization': 'Basic YWRtaW46YWRtaW4='
                    },
                    body: JSON.stringify({ 
                      ID: newId, 
                      title: file.name, 
                      description: "Uploaded ABAP Source",
                      packagePath: uploadData.packagePath
                    })
                  })
                  if (!crRes.ok) throw new Error('CR Creation Failed')
                  
                  await fetchData()
                } catch (err) {
                  console.error(err)
                  setError(err.message || 'Failed to upload and create request.')
                } finally {
                  setUploading(false)
                  e.target.value = null // reset input
                }
              }}
            />
            <label htmlFor="abap-upload" className="btn btn-primary" style={{ cursor: 'pointer' }}>
              {uploading ? 'Uploading...' : '+ Upload ABAP ZIP'}
            </label>
          </div>
        </div>

        {error && (
          <div className="error-card">
            <AlertTriangle size={24} color="#ef4444" />
            <div>
              <h3>Connection Error</h3>
              <p>{error}</p>
              <button className="btn" style={{ marginTop: 12, background: 'rgba(255,255,255,0.1)' }} onClick={fetchData}>Try Again</button>
            </div>
          </div>
        )}

        {loading ? (
          <p>Loading...</p>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Status</th>
                <th>Risk Level</th>
                <th>Findings</th>
                <th>Date</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {crs.map(cr => (
                <tr key={cr.ID}>
                  <td style={{ fontWeight: 500 }}>{cr.title}</td>
                  <td><span className={`badge ${cr.status}`}>{cr.status}</span></td>
                  <td><span className={`risk-${cr.overallRisk || 'LOW'}`}>{cr.overallRisk || 'N/A'}</span></td>
                  <td>{cr.totalFindings}</td>
                  <td>{new Date(cr.createdAt).toLocaleDateString()}</td>
                  <td>
                    <button className="btn" style={{ background: 'rgba(255,255,255,0.1)', color: '#fff' }} onClick={() => navigate(`/cr/${cr.ID}`)}>
                      View Details
                    </button>
                  </td>
                </tr>
              ))}
              {crs.length === 0 && (
                <tr>
                  <td colSpan="6" style={{ textAlign: 'center', padding: 32, color: '#94a3b8' }}>
                    No Change Requests found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
