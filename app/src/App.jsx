import React from 'react'
import { BrowserRouter, Routes, Route, Link, useLocation } from 'react-router-dom'
import { Activity, LayoutDashboard, Settings, FileBox } from 'lucide-react'
import Dashboard from './pages/Dashboard'
import CRDetail from './pages/CRDetail'

function Sidebar() {
  const location = useLocation()
  
  return (
    <div className="sidebar">
      <div className="sidebar-logo">
        <Activity size={28} color="#3b82f6" />
        ChangePilot AI
      </div>
      <nav>
        <Link to="/" className={`nav-item ${location.pathname === '/' ? 'active' : ''}`}>
          <LayoutDashboard size={20} /> Dashboard
        </Link>
        <Link to="/" className="nav-item">
          <FileBox size={20} /> Change Requests
        </Link>
        <div style={{ flex: 1 }}></div>
        <Link to="/" className="nav-item" style={{ marginTop: 'auto' }}>
          <Settings size={20} /> Settings
        </Link>
      </nav>
    </div>
  )
}

function App() {
  return (
    <BrowserRouter>
      <div className="app-container">
        <Sidebar />
        <main className="main-content">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/cr/:id" element={<CRDetail />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  )
}

export default App
