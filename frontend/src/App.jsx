import React, { useEffect, useState } from 'react'
import { Routes, Route, useNavigate, Navigate } from 'react-router-dom'
import Login from './pages/Login'
import Register from './pages/Register'
import Dashboard from './pages/Dashboard'
import TaskList from './pages/TaskList'
import NavBar from './components/NavBar'
import { api } from './api'

function App() {
  const [user, setUser] = useState(null)
  const navigate = useNavigate()

  // try to detect login by fetching teams (if 401/403 -> not logged in)
  useEffect(() => {
    api.listTeams()
      .then(() => setUser({}))
      .catch(() => setUser(null))
  }, [])

  const handleLogout = async () => {
    try {
      await api.logout()
    } catch (e) {
      // ignore
    }
    setUser(null)
    navigate('/login')
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <NavBar onLogout={handleLogout} />
      <main className="container mx-auto p-4">
        <Routes>
          <Route path="/login" element={<Login onLogin={() => { setUser({}); navigate('/') }} />} />
          <Route path="/register" element={<Register onRegister={() => navigate('/login')} />} />
          <Route path="/tasks" element={<Navigate to="/mytasks" replace />} />
          <Route path="/mytasks" element={user ? <TaskList /> : <Navigate to="/login" replace />} />
          <Route path="/" element={user ? <Dashboard /> : <Navigate to="/login" replace />} />
        </Routes>
      </main>
    </div>
  )
}

export default App
