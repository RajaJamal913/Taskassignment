// src/components/TasksList.jsx
import React, { useEffect, useState } from "react"
import { Link } from "react-router-dom"

export default function TasksList() {
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [currentUser, setCurrentUser] = useState(null)

  useEffect(() => {
    // load profile first to know current user id
    async function init() {
      try {
        const pr = await fetch("/auth/profile/", { credentials: "include", headers: { Accept: "application/json" } })
        const txt = await pr.text()
        let data = null
        try { data = txt ? JSON.parse(txt) : null } catch(e) { data = txt }
        setCurrentUser(data)
        const userId = data?.id || data?.pk || null
        const url = userId ? `/tasks/?assignee=${userId}` : "/tasks/"
        const res = await fetch(url, { credentials: "include", headers: { Accept: "application/json" } })
        const t = await res.json()
        if (!res.ok) throw new Error(JSON.stringify(t))
        setTasks(t || [])
      } catch (e) {
        console.error("TasksList load error", e)
        setError(e.message || String(e))
      } finally {
        setLoading(false)
      }
    }
    init()
  }, [])

  if (loading) return <div className="p-6">Loading tasks...</div>
  if (error) return <div className="p-6 text-red-600">Error: {error}</div>

  return (
    <div className="max-w-4xl mx-auto p-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Assigned Tasks</h1>
        <Link to="/" className="text-sm text-blue-600">Back to Dashboard</Link>
      </div>

      {tasks.length === 0 ? (
        <div className="text-gray-500">No tasks assigned yet.</div>
      ) : (
        <div className="space-y-4">
          {tasks.map(task => (
            <div key={task.id} className="bg-white p-4 rounded shadow">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="font-semibold">{task.title}</h3>
                  <div className="text-sm text-gray-600">{task.description}</div>
                </div>
                <div className="text-sm text-gray-500">
                  <div>Team: {task.team || task.team_name || task.team_id}</div>
                  <div>Assigned: {task.assigned_to || task.assigned_to_name || task.assigned_to_id}</div>
                </div>
              </div>
              <div className="text-xs text-gray-400 mt-2">Created: {task.created_at || task.created}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}