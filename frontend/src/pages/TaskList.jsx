import React, { useEffect, useState } from "react"
import { useNavigate, useLocation } from "react-router-dom"
import { api } from "../api"

/**
 * Improved TaskList component (presentation-focused)
 * - Responsive two-column grid for task cards
 * - Compact header with search + refresh
 * - Status badges and clear meta lines
 * - Avatar strip (initials) for assignees
 * - Accessible modal with explicit close button
 *
 * Functionality unchanged: uses your loadProfile, loadTasks, openEditModal, saveEdit, remove, etc.
 * I kept your helper functions intact but added a few presentation helpers (initials / time helpers).
 */

export default function TaskList() {
  const navigate = useNavigate()
  const location = useLocation()
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [currentUser, setCurrentUser] = useState(null)

  // UI state
  const [query, setQuery] = useState("")
  const [showOnlyMine, setShowOnlyMine] = useState(false)

  // edit modal state (keeps your original structure)
  const [editModal, setEditModal] = useState({
    open: false,
    saving: false,
    loadingMembers: false,
    task: null,
    title: "",
    description: "",
    status: "todo",
    due_date: "",
    assignees: [],
    teamMembers: [],
  })

  // ----------------- Helpers (kept your formatServerError / getCookie / id helpers) -----------------
  function formatServerError(err) {
    if (!err) return "Unknown error"
    if (err instanceof Error && err.message) return err.message
    const candidate = err?.response?.data ?? err?.data ?? err
    if (typeof candidate === "string") return candidate
    if (candidate && typeof candidate === "object") {
      if (candidate.detail) return String(candidate.detail)
      const keys = Object.keys(candidate)
      if (keys.length) {
        try {
          return keys
            .map(k => {
              const v = candidate[k]
              if (Array.isArray(v)) return `${k}: ${v.join(", ")}`
              if (typeof v === "object") return `${k}: ${JSON.stringify(v)}`
              return `${k}: ${String(v)}`
            })
            .join(" | ")
        } catch (e) {}
      }
      try { return JSON.stringify(candidate) } catch (e) { return String(candidate) }
    }
    return String(candidate)
  }

  function getCookie(name) {
    const v = `; ${document.cookie}`
    const parts = v.split(`; ${name}=`)
    if (parts.length === 2) return parts.pop().split(";").shift()
    return null
  }

  function getUserIdFrom(obj) {
    if (!obj && obj !== 0) return null
    if (typeof obj === "number") return obj
    if (typeof obj === "string" && /^\d+$/.test(obj)) return Number(obj)
    if (typeof obj === "object") return obj.id ?? obj.pk ?? null
    return null
  }

  function assigneesIncludeUser(task, userId) {
    if (!Array.isArray(task.assignees)) return false
    return task.assignees.some(a => {
      if (!a) return false
      if (typeof a === "number") return Number(a) === Number(userId)
      if (typeof a === "string" && /^\d+$/.test(a)) return Number(a) === Number(userId)
      if (typeof a === "object") return Number(a.id ?? a.pk ?? -1) === Number(userId)
      return false
    })
  }

  // keep getTeamLabel as-is (from your version)
  function getTeamLabel(task) {
    if (!task) return "No team"
    if (task.team_name && task.team_name !== "") {
      return task.team_name
    }
    if (task.team && typeof task.team === "object") {
      if (task.team.name) return task.team.name
      if (task.team.id) return `Team #${task.team.id}`
    }
    if (typeof task.team === "number" || typeof task.team === "string") {
      return `Team #${task.team}`
    }
    return "No team"
  }

  // small presentation helpers
  function initialsFromName(n) {
    if (!n) return "?"
    const parts = String(n).trim().split(/\s+/)
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
    return (parts[0][0] + parts[1][0]).toUpperCase()
  }

  function relativeDueText(due) {
    if (!due) return "No due date"
    try {
      const date = new Date(due)
      if (Number.isNaN(date.getTime())) return "Invalid date"
      const now = new Date()
      const diff = date.getTime() - now.getTime()
      const days = Math.round(diff / (1000 * 60 * 60 * 24))
      if (days === 0) return `Due today (${date.toLocaleDateString()})`
      if (days === 1) return `Due tomorrow (${date.toLocaleDateString()})`
      if (days < 0) return `Overdue ${Math.abs(days)}d (${date.toLocaleDateString()})`
      return `Due in ${days}d (${date.toLocaleDateString()})`
    } catch (e) {
      return String(due)
    }
  }

  // status color mapping (tailwind classes)
  const statusClasses = {
    todo: "bg-gray-100 text-gray-700",
    in_progress: "bg-yellow-100 text-yellow-800",
    done: "bg-green-100 text-green-800",
  }

  // ----------------- Load profile -----------------
  async function loadProfile() {
    try {
      let profile = null
      if (typeof api.getProfile === "function") {
        profile = await api.getProfile()
      } else {
        const res = await fetch("/auth/profile/", { credentials: "include", headers: { Accept: "application/json" } })
        if (res.ok) profile = await res.json()
      }
      setCurrentUser(profile)
      return profile
    } catch (err) {
      console.warn("Failed to load profile:", err)
      setCurrentUser(null)
      return null
    }
  }

  // ----------------- Data loading -----------------
  const loadTasks = async () => {
    setLoading(true)
    setError(null)
    try {
      const params = {}
      if (location.pathname === "/mytasks" && currentUser) {
        params.assignee = currentUser.id
      }
      const data = await api.listTasks(params)
      setTasks(data || [])
      return data || []
    } catch (err) {
      console.error("loadTasks error", err)
      const friendly = formatServerError(err) || err?.message || String(err)
      setError(friendly)
      return []
    } finally {
      setLoading(false)
    }
  }

  // ----------------- Load single task by id (used when opening via URL) -----------------
  async function fetchTaskById(id) {
    if (!id) return null
    try {
      if (typeof api.getTask === "function") {
        return await api.getTask(id)
      } else {
        const res = await fetch(`/tasks/${id}/`, { credentials: "include", headers: { Accept: "application/json" } })
        if (!res.ok) {
          const text = await res.text().catch(() => null)
          const parsed = text ? (text.startsWith("{") ? JSON.parse(text) : text) : text
          throw new Error(formatServerError(parsed) || `HTTP ${res.status}`)
        }
        return await res.json()
      }
    } catch (err) {
      console.error("fetchTaskById failed:", err)
      return null
    }
  }

  // ----------------- Modal helpers (open/close/toggle) -----------------
  const openEditModal = async (task) => {
    const t = task || {}
    const title = t.title || ""
    const description = t.description || ""
    const status = t.status || "todo"
    let due_date = ""
    if (t.due_date) {
      try {
        const d = new Date(t.due_date)
        if (!Number.isNaN(d.getTime())) {
          const yyyy = d.getFullYear()
          const mm = String(d.getMonth() + 1).padStart(2, "0")
          const dd = String(d.getDate()).padStart(2, "0")
          due_date = `${yyyy}-${mm}-${dd}`
        }
      } catch (e) {}
    }
    const assignees = Array.isArray(t.assignees) ? t.assignees.map(a => a.id ?? a.pk ?? a) : []
    setEditModal(prev => ({ ...prev, open: true, loadingMembers: true, task: t, title, description, status, due_date, assignees, teamMembers: [] }))

    try {
      const teamId = (t.team && (typeof t.team === "object" ? (t.team.id ?? t.team.pk) : t.team)) || null
      let members = []
      if (teamId) {
        if (typeof api.listMembers === "function") {
          members = await api.listMembers(teamId)
        } else {
          let res = await fetch(`/teams/${teamId}/members/`, { credentials: "include", headers: { Accept: "application/json" } })
          if (!res.ok) res = await fetch(`/members/?team=${teamId}`, { credentials: "include", headers: { Accept: "application/json" } })
          if (res.ok) members = await res.json()
          else members = []
        }
      }
      const normalized = (members || []).map(m => {
        if (m.user && typeof m.user === "object") {
          return { id: m.user.id ?? m.user.pk ?? m.id, username: m.user.username ?? m.user.email ?? String(m.user.id ?? m.id), raw: m }
        }
        if (m.id && (m.username || m.email)) {
          return { id: m.id, username: m.username || m.email, raw: m }
        }
        return { id: m.user_id ?? m.user ?? m.id, username: m.username ?? String(m.user_id ?? m.user ?? m.id), raw: m }
      })
      setEditModal(prev => ({ ...prev, loadingMembers: false, teamMembers: normalized }))
    } catch (err) {
      console.error("Failed to load team members for edit modal", err)
      setEditModal(prev => ({ ...prev, loadingMembers: false, teamMembers: [] }))
    }
  }

  const closeEditModal = () => {
    setEditModal({ open: false, saving: false, loadingMembers: false, task: null, title: "", description: "", status: "todo", due_date: "", assignees: [], teamMembers: [] })
  }

  const toggleAssignee = (userId) => {
    setEditModal(prev => {
      const next = new Set(prev.assignees || [])
      if (next.has(Number(userId))) next.delete(Number(userId))
      else next.add(Number(userId))
      return { ...prev, assignees: Array.from(next) }
    })
  }

  function isCurrentUserAssigneeOfOpenTask() {
    const userId = getUserIdFrom(currentUser)
    if (!userId) return false
    const t = editModal.task
    if (!t) return false
    return assigneesIncludeUser(t, userId)
  }

  // ----------------- Save edits (kept intact) -----------------
  const saveEdit = async (e) => {
    e?.preventDefault?.()
    if (!editModal.task) return
    setEditModal(prev => ({ ...prev, saving: true }))
    try {
      let teamId = null
      if (editModal.task) {
        const tteam = editModal.task.team
        if (typeof tteam === "number" || typeof tteam === "string") teamId = Number(tteam)
        else if (tteam && typeof tteam === "object") teamId = Number(tteam.id ?? tteam.pk ?? tteam)
      }
      if (!teamId) throw new Error("Cannot determine task team id")

      const payload = {
        title: (editModal.title || "").trim(),
        description: editModal.description || "",
        status: editModal.status || "todo",
        assignees: Array.isArray(editModal.assignees) ? editModal.assignees.map(id => Number(id)) : [],
        team: Number(teamId),
      }

      const canEditDueDate = !isCurrentUserAssigneeOfOpenTask()
      if (canEditDueDate) {
        if (editModal.due_date) {
          const d = new Date(editModal.due_date)
          if (!Number.isNaN(d.getTime())) payload.due_date = d.toISOString()
        } else {
          payload.due_date = null
        }
      }

      let resData = null
      if (typeof api.updateTask === "function") {
        try {
          resData = await api.updateTask(editModal.task.id, payload)
        } catch (apiErr) {
          console.error("api.updateTask error (raw):", apiErr)
          const serverBody = apiErr?.response?.data ?? apiErr?.data ?? apiErr
          const nice = formatServerError(serverBody)
          throw new Error(nice)
        }
      } else {
        const csrftoken = getCookie("csrftoken")
        const res = await fetch(`/tasks/${editModal.task.id}/`, {
          method: "PATCH",
          credentials: "include",
          headers: { "Content-Type": "application/json", Accept: "application/json", "X-CSRFToken": csrftoken },
          body: JSON.stringify(payload),
        })
        const text = await res.text().catch(() => null)
        let parsed = null
        try { parsed = text ? JSON.parse(text) : null } catch (parseErr) { parsed = text }
        if (!res.ok) {
          const nice = formatServerError(parsed)
          console.error("PATCH failed:", res.status, parsed)
          throw new Error(nice)
        }
        resData = parsed
      }
      await loadTasks()
      closeEditModal()
    } catch (err) {
      console.error("Save edit failed (full):", err)
      const friendly = err instanceof Error ? err.message : formatServerError(err)
      alert("Failed to save task: " + friendly)
    } finally {
      setEditModal(prev => ({ ...prev, saving: false }))
    }
  }

  // ----------------- Delete -----------------
  const remove = async (id) => {
    if (!window.confirm("Delete task?")) return
    try {
      if (typeof api.deleteTask === "function") {
        await api.deleteTask(id)
      } else {
        const res = await fetch(`/tasks/${id}/`, {
          method: "DELETE",
          credentials: "include",
          headers: { Accept: "application/json" },
        })
        if (!res.ok) {
          const text = await res.text().catch(() => null)
          const parsed = text ? (text.startsWith("{") ? JSON.parse(text) : text) : text
          throw new Error(formatServerError(parsed) || `HTTP ${res.status}`)
        }
      }
      await loadTasks()
    } catch (e) {
      console.error("Delete failed", e)
      alert("Delete failed: " + formatServerError(e))
    }
  }

  // ----------------- Derived lists with simple UI filtering -----------------
  const myId = getUserIdFrom(currentUser)

  const tasksFiltered = tasks
    .filter(t => {
      if (!query) return true
      const q = String(query).toLowerCase()
      return (t.title || "").toLowerCase().includes(q) || (t.description || "").toLowerCase().includes(q) || (getTeamLabel(t) || "").toLowerCase().includes(q)
    })
    .filter(t => {
      if (!showOnlyMine) return true
      return assigneesIncludeUser(t, myId) || (getUserIdFrom(t.created_by) === myId)
    })

  const tasksAssignedByMe = tasksFiltered.filter(t => {
    const cid = getUserIdFrom(t.created_by)
    return cid && myId && Number(cid) === Number(myId)
  })

  const tasksAssignedToMe = tasksFiltered.filter(t => {
    const cid = getUserIdFrom(t.created_by)
    const assigned = myId && assigneesIncludeUser(t, myId)
    const iAssigned = cid && myId && Number(cid) === Number(myId)
    return assigned && !iAssigned
  })

  // ----------------- Load on mount / url open -----------------
  useEffect(() => {
    ;(async () => {
      await loadProfile()
      const loaded = await loadTasks()

      const sp = new URLSearchParams(location.search)
      const qTask = sp.get("task")
      let pathTaskId = null
      try {
        const parts = location.pathname.split("/").filter(Boolean)
        const last = parts[parts.length - 1]
        if (last && /^\d+$/.test(String(last))) {
          const mayId = Number(last)
          if (parts.length >= 2 && (parts[parts.length - 2] === "tasks" || parts[parts.length - 2] === "mytasks")) {
            pathTaskId = mayId
          }
        }
      } catch (e) {}
      const taskId = qTask ? Number(qTask) : pathTaskId
      if (taskId && !Number.isNaN(taskId)) {
        const found = (loaded || []).find(t => Number(t.id) === Number(taskId))
        if (found) {
          openEditModal(found)
        } else {
          const fetched = await fetchTaskById(taskId)
          if (fetched) {
            setTasks(prev => {
              if (!prev.some(x => Number(x.id) === Number(fetched.id))) return [fetched, ...prev]
              return prev
            })
            openEditModal(fetched)
          } else {
            console.warn("Requested task id not found:", taskId)
          }
        }
      }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, location.search])

  // ----------------- SMALL PRESENTATION SUBCOMPONENTS -----------------
  function AvatarStrip({ assignees = [] }) {
    const list = Array.isArray(assignees) ? assignees.map(a => (typeof a === "object" ? (a.username ?? a.email ?? a.id) : String(a))) : []
    const display = list.slice(0, 5)
    const extra = list.length - display.length
    return (
      <div className="flex items-center gap-2">
        {display.map((n, i) => (
          <div key={i} title={String(n)} className="w-8 h-8 rounded-full border text-xs flex items-center justify-center bg-slate-50">
            {initialsFromName(n)}
          </div>
        ))}
        {extra > 0 && <div className="text-xs text-gray-500">+{extra}</div>}
      </div>
    )
  }

  function StatusBadge({ status }) {
    const classes = statusClasses[status] || statusClasses.todo
    return <span className={`inline-flex items-center px-2 py-0.5 text-xs font-medium rounded ${classes}`}>{status.replace("_", " ")}</span>
  }

  function TaskCard({ t }) {
    return (
      <article className="bg-white border rounded-lg p-4 shadow-sm flex flex-col justify-between h-full">
        <div>
          <div className="flex items-start justify-between gap-3">
            <div>
              <h4 className="text-sm font-semibold">{t.title}</h4>
              <div className="text-xs text-gray-500 mt-1">Team: {getTeamLabel(t)}</div>
            </div>
            <div className="flex flex-col items-end gap-2">
              <StatusBadge status={t.status} />
              <div className="text-xs text-gray-400">{relativeDueText(t.due_date)}</div>
            </div>
          </div>

          <p className="text-sm text-gray-600 mt-3 line-clamp-3">{t.description || "No description"}</p>
        </div>

        <div className="mt-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <AvatarStrip assignees={t.assignees} />
            <div className="text-xs text-gray-500 hidden sm:block">Assignees: {Array.isArray(t.assignees) && t.assignees.length ? t.assignees.map(a => (a.username || a.email || a.id)).join(", ") : "None"}</div>
          </div>

          <div className="flex gap-2">
            <button onClick={() => openEditModal(t)} className="px-3 py-1 text-sm bg-amber-400 rounded text-white">Edit</button>
            <button onClick={() => remove(t.id)} className="px-3 py-1 text-sm bg-red-500 rounded text-white">Delete</button>
          </div>
        </div>
      </article>
    )
  }

  function LoadingSkeleton() {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="animate-pulse bg-white border rounded-lg p-4 h-40" />
        ))}
      </div>
    )
  }

  // ----------------- Render -----------------
  return (
    <div className="max-w-6xl mx-auto p-4">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 mb-6">
        <div>
          <h2 className="text-2xl font-semibold">My Tasks</h2>
          <div className="text-sm text-gray-500">Overview of tasks you created and tasks assigned to you</div>
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="flex items-center gap-2 border rounded px-2 py-1 bg-white">
            <input
              placeholder="Search title, description, team..."
              value={query}
              onChange={e => setQuery(e.target.value)}
              className="outline-none text-sm w-48 md:w-64"
            />
            <button onClick={() => { setQuery(""); loadTasks() }} className="text-sm px-2 py-1">Clear</button>
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={showOnlyMine} onChange={e => setShowOnlyMine(e.target.checked)} />
            Only mine
          </label>

          <div className="flex gap-2">
            <button onClick={() => navigate('/')} className="px-3 py-1 border rounded text-sm">Dashboard</button>
            <button onClick={loadTasks} className="px-3 py-1 border rounded text-sm">Refresh</button>
          </div>
        </div>
      </div>

      {error && <div className="bg-red-50 text-red-700 p-3 mb-4 rounded">{error}</div>}

      {loading ? (
        <LoadingSkeleton />
      ) : (
        <div className="space-y-6">
          {/* Section: Tasks I Assigned */}
          <section className="bg-slate-50 p-4 rounded">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-medium">Tasks I Assigned ({tasksAssignedByMe.length})</h3>
            </div>

            {tasksAssignedByMe.length === 0 ? (
              <div className="text-sm text-gray-500">No tasks assigned by you</div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {tasksAssignedByMe.map(t => <TaskCard key={t.id} t={t} />)}
              </div>
            )}
          </section>

          {/* Section: Tasks Assigned to Me */}
          <section className="bg-slate-50 p-4 rounded">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-medium">Tasks Assigned to Me ({tasksAssignedToMe.length})</h3>
            </div>

            {tasksAssignedToMe.length === 0 ? (
              <div className="text-sm text-gray-500">No tasks assigned to you</div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {tasksAssignedToMe.map(t => <TaskCard key={t.id} t={t} />)}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Edit modal */}
      {editModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => { if (!editModal.saving) closeEditModal() }} />
          <form onSubmit={saveEdit} className="relative z-10 w-full max-w-2xl bg-white rounded shadow-lg p-6">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <h3 className="text-lg font-semibold">Edit Task #{editModal.task?.id}</h3>
                <div className="text-xs text-gray-500 mt-1">Team: {getTeamLabel(editModal.task)}</div>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => { if (!editModal.saving) closeEditModal() }} className="text-sm px-3 py-1 border rounded">Close</button>
              </div>
            </div>

            <label className="block text-sm mb-3">
              Title <span className="text-red-500">*</span>
              <input
                className="w-full mt-1 border px-3 py-2 rounded"
                value={editModal.title}
                onChange={e => setEditModal(prev => ({ ...prev, title: e.target.value }))}
                required
                disabled={editModal.saving}
              />
            </label>

            <label className="block text-sm mb-3">
              Description
              <textarea
                className="w-full mt-1 border px-3 py-2 rounded"
                value={editModal.description}
                onChange={e => setEditModal(prev => ({ ...prev, description: e.target.value }))}
                disabled={editModal.saving}
                rows={4}
              />
            </label>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
              <label className="block text-sm">
                Status
                <select
                  value={editModal.status}
                  onChange={e => setEditModal(prev => ({ ...prev, status: e.target.value }))}
                  disabled={editModal.saving}
                  className="mt-1 w-full border px-2 py-2 rounded"
                >
                  <option value="todo">To do</option>
                  <option value="in_progress">In progress</option>
                  <option value="done">Done</option>
                </select>
              </label>

              <label className="block text-sm">
                Due date
                <input
                  type="date"
                  value={editModal.due_date}
                  onChange={e => setEditModal(prev => ({ ...prev, due_date: e.target.value }))}
                  disabled={editModal.saving || isCurrentUserAssigneeOfOpenTask()}
                  className="mt-1 w-full border px-2 py-2 rounded"
                />
                {isCurrentUserAssigneeOfOpenTask() && <div className="text-xs text-gray-500 mt-1">You are an assignee — due date cannot be changed.</div>}
              </label>

              <div className="block text-sm">
                Team members
                <div className="mt-1 max-h-40 overflow-auto border p-2 rounded bg-gray-50">
                  {editModal.loadingMembers ? (
                    <div className="text-sm text-gray-500">Loading members...</div>
                  ) : (editModal.teamMembers.length === 0 ? (
                    <div className="text-sm text-gray-500">No members available</div>
                  ) : (
                    editModal.teamMembers.map(m => {
                      const userId = m.id
                      const checked = (editModal.assignees || []).some(id => String(id) === String(userId))
                      return (
                        <label key={userId} className="flex items-center gap-2 text-sm py-1">
                          <input type="checkbox" checked={checked} disabled={editModal.saving} onChange={() => toggleAssignee(userId)} />
                          <span>{m.username}</span>
                        </label>
                      )
                    })
                  ))}
                </div>
              </div>
            </div>

            <div className="flex gap-2 justify-end">
              <button type="button" onClick={() => { if (!editModal.saving) closeEditModal() }} disabled={editModal.saving} className="px-4 py-2 rounded border">Cancel</button>
              <button type="submit" disabled={editModal.saving} className="px-4 py-2 rounded bg-indigo-600 text-white">
                {editModal.saving ? "Saving…" : "Save"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}