// src/components/Dashboard.jsx
import React, { useEffect, useState, useMemo } from "react"
import { useNavigate } from "react-router-dom"
import api from "../api"

export default function Dashboard({  }) {
  const navigate = useNavigate()

  const [teams, setTeams] = useState([])
  const [loadingTeams, setLoadingTeams] = useState(true)
  const [error, setError] = useState(null)

  const [newTeamName, setNewTeamName] = useState("")
  const [selectedTeamId, setSelectedTeamId] = useState(null)

  const [membersByTeam, setMembersByTeam] = useState({})
  const [inviteByTeam, setInviteByTeam] = useState({})
  const [addUserByTeam, setAddUserByTeam] = useState({})

  const [busy, setBusy] = useState(false)
  const [currentUser, setCurrentUser] = useState(null)

  // ASSIGN TASK modal state
  const [assignModal, setAssignModal] = useState({
    open: false,
    teamId: null,
    // memberRef now will usually be a user id (number) or fallback shapes
    memberRef: null,
    memberLabel: null,
    title: "",
    description: "",
    due_date: "",
  })

  useEffect(() => {
    loadCurrentUser()
    loadTeams()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function loadCurrentUser() {
    try {
      const res = await fetch("/auth/profile/", {
        credentials: "include",
        headers: { Accept: "application/json" },
      })
      const text = await res.text()
      let data = null
      try { data = text ? JSON.parse(text) : null } catch(e){ data = text }
      if (res.ok) {
        setCurrentUser(data)
        return data
      } else {
        setCurrentUser(null)
        setError(prev => prev || `Profile fetch returned ${res.status}`)
        return null
      }
    } catch (e) {
      console.error("profile fetch error", e)
      setCurrentUser(null)
      setError(prev => prev || `Profile fetch error: ${e.message || e}`)
      return null
    }
  }

  async function loadTeams() {
    setLoadingTeams(true)
    setError(null)
    try {
      const data = await api.listTeams()
      const teamsData = data || []

      const membersMap = {}
      for (const t of teamsData) {
        if (Array.isArray(t.members)) membersMap[t.id] = [...t.members]
      }

      setTeams(teamsData)
      setMembersByTeam(prev => {
        const next = { ...prev }
        for (const k of Object.keys(membersMap)) {
          if (!next[k]) next[k] = membersMap[k]
        }
        return next
      })
    } catch (err) {
      console.error("loadTeams error", err)
      const friendly = err?.data || err?.message || JSON.stringify(err)
      setError(`Failed to load teams: ${friendly}`)
    } finally {
      setLoadingTeams(false)
    }
  }

  async function createTeam(e) {
    e?.preventDefault()
    if (!newTeamName.trim()) return
    setBusy(true)
    setError(null)
    try {
      const created = await api.createTeam({ name: newTeamName.trim() })
      setTeams(prev => [...prev, created])
      setMembersByTeam(prev => ({ ...prev, [created.id]: Array.isArray(created.members) ? [...created.members] : [] }))
      setNewTeamName("")
    } catch (err) {
      setError(err?.data?.error || err?.data?.detail || "Could not create team")
    } finally {
      setBusy(false)
    }
  }

  function getCookie(name) {
    const v = `; ${document.cookie}`
    const parts = v.split(`; ${name}=`)
    if (parts.length === 2) return parts.pop().split(";").shift()
    return null
  }

  async function deleteTeam(teamId) {
    if (!window.confirm("Delete this team? This cannot be undone.")) return

    setBusy(true)
    setError(null)

    const csrftoken = getCookie("csrftoken")

    try {
      const res = await fetch(`teams/${teamId}/`, {
        method: "DELETE",
        credentials: "include",
        headers: {
          Accept: "application/json",
          "X-CSRFToken": csrftoken,
        },
      })

      let bodyText = ""
      try { bodyText = await res.text() } catch (e) { bodyText = "<no body>" }
      console.log("DELETE /api/teams result:", res.status, bodyText)

      if (!res.ok) {
        let data = null
        try { data = JSON.parse(bodyText) } catch (e) { data = bodyText }
        const friendly = data?.detail || data?.error || JSON.stringify(data)
        setError(`Failed to delete team: ${friendly}`)
        throw new Error(friendly)
      }

      setTeams(prev => prev.filter(t => String(t.id) !== String(teamId)))
      setMembersByTeam(prev => {
        const copy = { ...prev }
        delete copy[teamId]
        return copy
      })
      if (selectedTeamId === teamId) setSelectedTeamId(null)
    } catch (err) {
      console.error("deleteTeam error:", err)
    } finally {
      setBusy(false)
    }
  }

  async function openTeam(team) {
    const id = team.id
    if (String(selectedTeamId) === String(id)) {
      setSelectedTeamId(null)
      return
    }
    setSelectedTeamId(id)
    if (!membersByTeam[id]) await loadMembers(id)
  }

  async function loadMembers(teamId) {
    setError(null)
    try {
      const members = await api.listMembers(teamId)
      setMembersByTeam(prev => ({ ...prev, [teamId]: members || [] }))
    } catch (err) {
      setError(err?.data?.detail || err?.data?.error || "Failed to load members")
    }
  }

  async function inviteMember(teamId, e) {
    e?.preventDefault?.()
    const email = (inviteByTeam[teamId] || "").trim()
    if (!email) return alert("Enter an email address")
    setBusy(true)
    setError(null)
    try {
      const res = await api.inviteToTeam(teamId, { email })
      alert(res?.message || "Invitation sent")
      setInviteByTeam(prev => ({ ...prev, [teamId]: "" }))
      await loadMembers(teamId)
    } catch (err) {
      alert(err?.data?.error || err?.data?.detail || "Invite failed")
    } finally {
      setBusy(false)
    }
  }

  // NOTE: convert selected value to Number and validate before calling API
  async function addExistingUser(teamId, e) {
    e?.preventDefault?.()
    const raw = (addUserByTeam[teamId] || "").toString().trim()
    if (!raw) return alert("Select a user")
    const userId = Number(raw)
    if (Number.isNaN(userId)) return alert("Invalid user selected")

    setBusy(true)
    setError(null)
    try {
      const newMember = await api.addMember({ team: teamId, user: userId })
      setMembersByTeam(prev => {
        const list = [...(prev[teamId] || [])]
        if (!list.some(m => String(m.id) === String(newMember.id))) list.push(newMember)
        return { ...prev, [teamId]: list }
      })
      setAddUserByTeam(prev => ({ ...prev, [teamId]: "" }))
    } catch (err) {
      alert(err?.data?.detail || err?.data?.error || "Add member failed")
      await loadMembers(teamId)
    } finally {
      setBusy(false)
    }
  }

  async function removeMember(teamId, memberId) {
    if (!window.confirm("Remove this member from the team?")) return
    setBusy(true)
    setError(null)
    try {
      await api.deleteMember(memberId)
      setMembersByTeam(prev => {
        const prevList = [...(prev[teamId] || [])]
        return { ...prev, [teamId]: prevList.filter(m => String(m.id) !== String(memberId)) }
      })
    } catch (err) {
      alert(err?.data?.detail || err?.data?.error || "Failed to remove member")
      await loadMembers(teamId)
    } finally {
      setBusy(false)
    }
  }

  // ---------- Modal helpers ----------
  /**
   * openAssignModal
   * - we intentionally pass the *user id* where possible so backend receives assigned_to=<user id>
   * - member param may be a membership object (m), but we prefer passing m.user?.id if present
   */
  function openAssignModal(teamId, member, memberLabel) {
    // prefer to pass user id (if member is an object with nested user), otherwise pass the provided member value
    const normalizedMemberRef = (member && typeof member === "object") ? (member.user?.id ?? member.user_id ?? member.id ?? member) : member
    setAssignModal({
      open: true,
      teamId,
      memberRef: normalizedMemberRef ?? null,
      memberLabel: memberLabel || (typeof member === "object" ? renderMemberLabel(member) : String(member)),
      title: "",
      description: "",
      due_date: "",
    })
  }

  function closeAssignModal() {
    setAssignModal(prev => ({ ...prev, open: false }))
  }

  // Simplified resolveAssignedUserId - expects memberRef to usually be a user id
  function resolveAssignedUserId(teamId, memberRef) {
    if (!memberRef) return null

    // if it's a number or a numeric string, treat as a user id
    if (typeof memberRef === "number" || /^\d+$/.test(String(memberRef))) {
      return Number(memberRef)
    }

    // If an object, try common nested shapes
    if (typeof memberRef === "object") {
      if (memberRef.user?.id) return memberRef.user.id
      if (memberRef.user_id) return memberRef.user_id
      if (memberRef.id && (memberRef.username || memberRef.email)) return memberRef.id // likely a user object
    }

    // fallback: try to match cached members mapping (rare if we passed user id already)
    const refStr = String(memberRef)
    const members = membersByTeam[teamId] || []
    const found = members.find(m => {
      // m.user may be object or id
      const u = m.user ?? m.user_id ?? null
      if (!u) return false
      if (typeof u === "object") return String(u.id ?? u.pk ?? u) === refStr
      return String(u) === refStr
    })
    if (found) return found.user?.id ?? found.user_id ?? null

    return null
  }

  // Format server error helper - robust and defensive
  function formatServerError(err) {
    if (!err) return null
    if (err instanceof Error) return err.message || String(err)
    if (typeof err === "string") return err

    const candidate = err.data ?? err.response ?? err

    if (candidate && typeof candidate === "object") {
      if (candidate.detail) return String(candidate.detail)
      if (candidate.error) return String(candidate.error)
      if (candidate.message) return String(candidate.message)

      // DRF field errors: { field: [msgs] }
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
        } catch (e) {
          // fallback to JSON
        }
      }
    }

    try { return JSON.stringify(candidate) } catch (e) { return String(candidate) }
  }

  // Submit task to /tasks/ (TaskViewSet.create)
  // replace your submitAssignTask with this
  async function submitAssignTask(e) {
    e?.preventDefault?.()
    const { teamId, memberRef, title, description, due_date } = assignModal
    if (!title || !title.trim()) return alert("Please enter a task title")

    setBusy(true)
    setError(null)
    try {
      const assignedUserId = resolveAssignedUserId(teamId, memberRef)
      console.debug("submitAssignTask -> memberRef:", memberRef)
      console.debug("submitAssignTask -> assignedUserId:", assignedUserId)

      // convert date (YYYY-MM-DD) -> ISO datetime (UTC)
      let isoDueDate = null
      if (due_date) {
        const d = new Date(due_date) // 'YYYY-MM-DD' is parsed as UTC midnight
        if (!Number.isNaN(d.getTime())) isoDueDate = d.toISOString()
      }

      // Build payload for the backend Task serializer:
      // - `assignees` is an array of user ids (or empty array)
      // - `team` is the numeric team id
      const payload = {
        title: title.trim(),
        description: (description || "").trim() || "No description",
        team: Number(teamId),
        assignees: assignedUserId ? [Number(assignedUserId)] : [],
        status: "todo",
        // priority omitted (server default), include if you want: priority: 3
      }
      if (isoDueDate) payload.due_date = isoDueDate

      console.debug("submitAssignTask payload:", payload)

      let resData = null

      // Prefer using your api helper if available
      if (typeof api.createTask === "function") {
        try {
          // ensure api.createTask accepts the same payload shape (assignees: [])
          resData = await api.createTask(payload)
        } catch (apiErr) {
          console.error("api.createTask rejected:", apiErr)
          const candidate = apiErr?.data ?? apiErr?.response ?? apiErr?.message ?? apiErr
          try {
            alert("Server returned error:\n" + (typeof candidate === "object" ? JSON.stringify(candidate, null, 2) : String(candidate)))
          } catch (e) {}
          const nice = formatServerError(candidate) || "Task creation failed (api.createTask)"
          throw new Error(nice)
        }
      } else {
        // Direct fetch fallback — note router path: /tasks/tasks/ (router.register("tasks", TaskViewSet))
        const csrftoken = getCookie("csrftoken")
        const res = await fetch("/tasks/", {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            "X-CSRFToken": csrftoken,
          },
          body: JSON.stringify(payload),
        })

        let parsed = null
        const text = await res.text()
        try { parsed = text ? JSON.parse(text) : null } catch (parseErr) { parsed = text }

        if (!res.ok) {
          console.error("Task create failed:", res.status, parsed)
          try {
            alert("Server returned error:\n" + (typeof parsed === "object" ? JSON.stringify(parsed, null, 2) : String(parsed)))
          } catch (e) {}
          const nice = formatServerError(parsed) || `HTTP ${res.status}`
          throw new Error(nice)
        }

        resData = parsed
      }

      // success -> reset modal and go to tasks list
      setAssignModal({
        open: false,
        teamId: null,
        memberRef: null,
        memberLabel: null,
        title: "",
        description: "",
        due_date: "",
      })

      // optionally append new task to local task cache here before navigating
      navigate("/mytasks")
    } catch (err) {
      console.error("submitAssignTask error (final):", err)
      const friendly = (err && err.message) ? err.message : (err?.data ?? JSON.stringify(err) ?? String(err))
      alert(`Failed to assign task: ${friendly}`)
    } finally {
      setBusy(false)
    }
  }

  // ---------- helpers unchanged ----------
  function getTeamCreatorId(team) {
    if (!team) return null
    const c = team.created_by
    if (!c) return null
    if (typeof c === "object") return c.id ?? c.pk ?? null
    return c
  }

  function getCurrentUserId() {
    if (!currentUser) return null
    return currentUser.id ?? currentUser.pk ?? currentUser.user_id ?? null
  }

  function teamHasMember(team, userId) {
    if (!userId) return false
    const cached = membersByTeam[team.id] || (Array.isArray(team.members) ? team.members : [])
    for (const m of cached) {
      const u = m.user ?? m.user_id
      if (typeof u === "object" && u !== null) {
        if (String(u.id) === String(userId) || String(u.pk) === String(userId)) return true
      } else {
        if (String(u) === String(userId)) return true
      }
    }
    return false
  }

  function isCreator(team) {
    const creatorId = getTeamCreatorId(team)
    const me = getCurrentUserId()
    if (!me || !creatorId) return false
    return String(me) === String(creatorId)
  }

  const createdTeams = teams.filter(t => isCreator(t))
  const memberTeams = teams.filter(t => !isCreator(t) && teamHasMember(t, getCurrentUserId()))

  function renderMemberLabel(member) {
    const u = member?.user
    if (typeof u === "object" && u !== null) return u.username || u.email || `User ${u.id}`
    if (u) return String(u)
    if (member?.user_id) return String(member.user_id)
    if (member?.username) return member.username
    // If we passed a number (user id) into modal as memberRef, show that
    if (typeof member === "number" || (typeof member === "string" && /^\d+$/.test(member))) return String(member)
    return "Unknown"
  }

  // Build a deduped list of users from membersByTeam for dropdowns
  const users = useMemo(() => {
    const map = {}
    Object.values(membersByTeam || {}).forEach(list => {
      (list || []).forEach(m => {
        const u = m?.user
        if (u && u.id && !map[u.id]) map[u.id] = u
      })
    })
    return Object.values(map)
  }, [membersByTeam])

  

  // ---------- RENDER ----------
  return (
    <div className="max-w-6xl mx-auto p-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <div className="flex items-center gap-3">
          {currentUser && <div className="text-sm text-gray-600">Signed in as <strong>{currentUser.username || currentUser.email}</strong></div>}
            </div>
      </div>

      {error && <div className="bg-red-100 text-red-700 p-3 mb-4 rounded">{error}</div>}

      {/* Create Team */}
      <div className="bg-white shadow p-4 rounded mb-6">
        <h2 className="font-semibold mb-2">Create Team</h2>
        <form onSubmit={createTeam} className="flex gap-2">
          <input
            value={newTeamName}
            onChange={e => setNewTeamName(e.target.value)}
            placeholder="Team name"
            className="border px-3 py-2 rounded flex-1"
            disabled={busy}
          />
          <button disabled={busy} className="bg-blue-600 text-white px-4 py-2 rounded">Create</button>
        </form>
      </div>

      {/* Your created teams (inline expand) */}
      <div className="bg-white shadow p-4 rounded mb-6">
        <h2 className="font-semibold mb-3">Teams you created</h2>
        {loadingTeams ? (
          <div>Loading teams...</div>
        ) : createdTeams.length === 0 ? (
          <div className="text-gray-500">You haven't created any teams yet.</div>
        ) : (
          <div>
            {createdTeams.map(team => (
              <div key={team.id} className="border-b py-2">
                <div className="flex items-center justify-between">
                  <div>
                    <button className="text-blue-600 font-medium" onClick={() => openTeam(team)}>{team.name}</button>
                  </div>
                  <div className="flex items-center gap-2">
                    <button onClick={() => openTeam(team)} className="text-sm px-2 py-1 border rounded">Open</button>
                    <button onClick={() => deleteTeam(team.id)} className="text-sm px-2 py-1 text-red-600">Delete</button>
                  </div>
                </div>

                {/* Inline expanded details for this team */}
                {String(selectedTeamId) === String(team.id) && (
                  <div className="mt-3 p-4 bg-gray-50 rounded">
                    <h4 className="font-semibold mb-2">Members of {team.name}</h4>

                    <div className="mb-4">
                      {(membersByTeam[team.id] || []).length === 0 ? (
                        <div className="text-gray-500">No members</div>
                      ) : (
                        <ul>
                          {membersByTeam[team.id].map(m => (
                            <li key={m.id} className="flex items-center justify-between py-1 border-b">
                              <div>{renderMemberLabel(m)}</div>
                              <div>
                                {/* PASS user id / fallback numeric to modal */}
                                <button
                                  onClick={() => openAssignModal(team.id, m.user?.id ?? m.user_id ?? m.id ?? m, renderMemberLabel(m))}
                                  className="text-sm px-2 py-1 text-indigo-600 border rounded"
                                >
                                  Assign Task
                                </button>
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="text-sm text-gray-500 mb-2">Tip: invite by email or add an existing user by id.</div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <form onSubmit={(e) => inviteMember(team.id, e)} className="flex gap-2">
                        <input
                          type="email"
                          placeholder="Email"
                          value={inviteByTeam[team.id] || ""}
                          onChange={e => setInviteByTeam(prev => ({ ...prev, [team.id]: e.target.value }))}
                          className="border px-3 py-2 rounded flex-1"
                          disabled={busy}
                        />
                        <button disabled={busy} className="bg-green-600 text-white px-4 py-2 rounded">Invite</button>
                      </form>

                      <form onSubmit={(e) => addExistingUser(team.id, e)} className="flex gap-2">
                        <select
                          value={addUserByTeam[team.id] || ""}
                          onChange={e => setAddUserByTeam(prev => ({ ...prev, [team.id]: e.target.value }))}
                          className="border px-3 py-2 rounded flex-1"
                          disabled={busy}
                        >
                          <option value="">Select user</option>
                          {users.map(u => (
                            <option key={u.id} value={u.id}>
                              {u.username || u.email}
                            </option>
                          ))}
                        </select>
                        <button disabled={busy} className="bg-blue-600 text-white px-4 py-2 rounded">Add</button>
                      </form>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Teams you're a member of (inline expand) */}
      <div className="bg-white shadow p-4 rounded mb-6">
        <h2 className="font-semibold mb-3">Teams you are a member of</h2>
        <div className="text-sm text-gray-500 mb-3">Note: you can view team members here, but only team creators can assign tasks.</div>
        {loadingTeams ? (
          <div>Loading teams...</div>
        ) : memberTeams.length === 0 ? (
          <div className="text-gray-500">You're not a member of any teams (or profile endpoint unavailable).</div>
        ) : (
          <div>
            {memberTeams.map(team => (
              <div key={team.id} className="border-b py-2">
                <div className="flex items-center justify-between">
                  <div>
                    <button className="text-blue-600 font-medium" onClick={() => openTeam(team)}>{team.name}</button>
                  </div>
                  <div className="flex items-center gap-2">
                    <button onClick={() => openTeam(team)} className="text-sm px-2 py-1 border rounded">Open</button>
                  </div>
                </div>

                {/* Inline expanded details for this team (assign removed for members) */}
                {String(selectedTeamId) === String(team.id) && (
                  <div className="mt-3 p-4 bg-gray-50 rounded">
                    <h4 className="font-semibold mb-2">Members of {team.name}</h4>

                    <div className="mb-4">
                      {(membersByTeam[team.id] || []).length === 0 ? (
                        <div className="text-gray-500">No members</div>
                      ) : (
                        <ul>
                          {membersByTeam[team.id].map(m => (
                            <li key={m.id} className="flex items-center justify-between py-1 border-b">
                              <div>{renderMemberLabel(m)}</div>
                              <div className="text-xs text-gray-500">Member</div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="text-sm text-gray-500 mb-2">Tip: invite by email or add an existing user by id (if you have permission).</div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <form onSubmit={(e) => inviteMember(team.id, e)} className="flex gap-2">
                        <input
                          type="email"
                          placeholder="Email"
                          value={inviteByTeam[team.id] || ""}
                          onChange={e => setInviteByTeam(prev => ({ ...prev, [team.id]: e.target.value }))}
                          className="border px-3 py-2 rounded flex-1"
                          disabled={busy}
                        />
                        <button disabled={busy} className="bg-green-600 text-white px-4 py-2 rounded">Invite</button>
                      </form>

                      <form onSubmit={(e) => addExistingUser(team.id, e)} className="flex gap-2">
                        <select
                          value={addUserByTeam[team.id] || ""}
                          onChange={e => setAddUserByTeam(prev => ({ ...prev, [team.id]: e.target.value }))}
                          className="border px-3 py-2 rounded flex-1"
                          disabled={busy}
                        >
                          <option value="">Select user</option>
                          {users.map(u => (
                            <option key={u.id} value={u.id}>
                              {u.username || u.email}
                            </option>
                          ))}
                        </select>
                        <button disabled={busy} className="bg-blue-600 text-white px-4 py-2 rounded">Add</button>
                      </form>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ---------- Assign Task Modal ---------- */}
      {assignModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black opacity-40" onClick={closeAssignModal}></div>
          <form onSubmit={submitAssignTask} className="relative z-10 w-full max-w-lg bg-white rounded shadow p-6">
            <h3 className="text-lg font-semibold mb-3">Assign task to {assignModal.memberLabel}</h3>

            <label className="block text-sm mb-2">
              Title <span className="text-red-500">*</span>
              <input
                className="w-full mt-1 border px-3 py-2 rounded"
                value={assignModal.title}
                onChange={e => setAssignModal(prev => ({ ...prev, title: e.target.value }))}
                required
                disabled={busy}
                placeholder="Short task title"
              />
            </label>

            <label className="block text-sm mb-2">
              Description
              <textarea
                className="w-full mt-1 border px-3 py-2 rounded"
                value={assignModal.description}
                onChange={e => setAssignModal(prev => ({ ...prev, description: e.target.value }))}
                disabled={busy}
                placeholder="Longer details (optional)"
              />
            </label>

            <label className="block text-sm mb-4">
              Due date (optional)
              <input
                type="date"
                className="w-full mt-1 border px-3 py-2 rounded"
                value={assignModal.due_date}
                onChange={e => setAssignModal(prev => ({ ...prev, due_date: e.target.value }))}
                disabled={busy}
              />
            </label>

            <div className="flex gap-2 justify-end">
              <button type="button" onClick={closeAssignModal} disabled={busy} className="px-4 py-2 rounded border">Cancel</button>
              <button type="submit" disabled={busy} className="px-4 py-2 rounded bg-indigo-600 text-white">Assign</button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}