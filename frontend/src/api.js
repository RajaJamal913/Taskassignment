// Minimal API client using fetch and Django session auth
const API_BASE = "http://localhost:8000"; // leave empty if same origin; otherwise set to full URL e.g. 'http://localhost:8000'

function getCookie(name) {
  const value = `; ${document.cookie}`
  const parts = value.split(`; ${name}=`)
  if (parts.length === 2) return parts.pop().split(';').shift()
  return null
}

function csrfHeaders() {
  const token = getCookie('csrftoken')
  return token ? { 'X-CSRFToken': token } : {}
}

async function request(path, options = {}) {
  const url = API_BASE + path
  const opts = {
    credentials: 'include',
    headers: {
      'Accept': 'application/json',
      'Content-Type': 'application/json',
      ...options.headers,
    },
    ...options,
  }
  if (['POST','PUT','PATCH','DELETE'].includes((opts.method||'GET').toUpperCase())) {
    opts.headers = { ...opts.headers, ...csrfHeaders() }
  }
  if (opts.body && typeof opts.body === 'object') opts.body = JSON.stringify(opts.body)
  const res = await fetch(url, opts)
  const text = await res.text()
  const data = text ? JSON.parse(text) : null
  if (!res.ok) throw { status: res.status, data }
  return data
}

export const api = {
  register: (payload) => request('/auth/register/', { method: 'POST', body: payload }),
  login: (payload) => request('/auth/login/', { method: 'POST', body: payload }),
  logout: () => request('/auth/logout/', { method: 'POST' }),

  // teams
  listTeams: () => request('/teams/'),
  createTeam: (payload) => request('/teams/', { method: 'POST', body: payload }),
  inviteToTeam: (teamId, payload) => request(`/teams/${teamId}/invite/`, { method: 'POST', body: payload }),

  // team members
  addMember: (payload) => request('/teams/members/', { method: 'POST', body: payload }),
  listMembers: (teamId) => request(`/teams/members/?team=${teamId}`),

  // tasks
  listTasks: (params = {}) => {
    const q = new URLSearchParams()
    if (params.team) q.set('team', params.team)
    if (params.assignee) q.set('assignee', params.assignee)
    return request(`/tasks/?${q.toString()}`)
  },
  createTask: (payload) => request('/tasks/', { method: 'POST', body: payload }),
  updateTask: (id, payload) => request(`/tasks/${id}/`, { method: 'PUT', body: payload }),
  deleteTask: (id) => request(`/tasks/${id}/`, { method: 'DELETE' }),
}

export default api
