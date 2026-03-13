import React, { useEffect, useState } from 'react'
import { api } from '../api'

export default function TaskModal({ task, onClose, onSaved, teamId }) {
  const isEdit = task && task.id
  const [title, setTitle] = useState(task.title || '')
  const [description, setDescription] = useState(task.description || '')
  const [assignee, setAssignee] = useState(task.assigned_to || '')
  const [status, setStatus] = useState(task.status || 'todo')
  const [dueDate, setDueDate] = useState(task.due_date || '')
  const [loading, setLoading] = useState(false)

  useEffect(()=>{
    setTitle(task.title||'')
    setDescription(task.description||'')
    setAssignee(task.assigned_to||'')
    setStatus(task.status||'todo')
    setDueDate(task.due_date||'')
  },[task])

  const save = async () => {
    setLoading(true)
    try {
      const payload = { title, description, assigned_to: assignee || null, status, due_date: dueDate, team: teamId }
      if (isEdit) await api.updateTask(task.id, payload)
      else await api.createTask(payload)
      onSaved && onSaved()
    } catch (e) { alert('Save failed') }
    finally { setLoading(false) }
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center">
      <div className="bg-white p-6 rounded w-full max-w-lg">
        <h3 className="text-lg font-semibold mb-3">{isEdit? 'Edit Task' : 'New Task'}</h3>
        <div className="space-y-3">
          <input value={title} onChange={e=>setTitle(e.target.value)} placeholder="Title" className="w-full border rounded px-3 py-2" />
          <textarea value={description} onChange={e=>setDescription(e.target.value)} placeholder="Description" className="w-full border rounded px-3 py-2" />
          <input value={assignee} onChange={e=>setAssignee(e.target.value)} placeholder="Assignee user id (number)" className="w-full border rounded px-3 py-2" />
          <div className="flex gap-2">
            <select value={status} onChange={e=>setStatus(e.target.value)} className="border rounded px-3 py-2">
              <option value="todo">To Do</option>
              <option value="progress">In Progress</option>
              <option value="done">Done</option>
            </select>
            <input type="date" value={dueDate} onChange={e=>setDueDate(e.target.value)} className="border rounded px-3 py-2" />
          </div>

          <div className="flex items-center justify-end gap-2">
            <button onClick={onClose} className="px-3 py-2 border rounded">Cancel</button>
            <button onClick={save} disabled={loading} className="px-3 py-2 bg-blue-600 text-white rounded">{loading? 'Saving...' : 'Save'}</button>
          </div>
        </div>
      </div>
    </div>
  )
}
