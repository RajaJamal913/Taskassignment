import React from 'react'
import { api } from '../api'

export default function TaskList({ tasks, onEdit, onRefresh }) {
  const remove = async (id) => {
    if (!confirm('Delete task?')) return
    try {
      await api.deleteTask(id)
      onRefresh && onRefresh()
    } catch (e) { alert('Delete failed') }
  }

  return (
    <div className="bg-white p-4 rounded shadow">
      <h3 className="font-semibold mb-3">Tasks</h3>
      <div className="space-y-3">
        {tasks.length===0 && <div className="text-sm text-gray-500">No tasks</div>}
        {tasks.map(t => (
          <div key={t.id} className="border rounded p-3 flex items-start justify-between">
            <div>
              <div className="font-medium">{t.title}</div>
              <div className="text-sm text-gray-600">{t.description}</div>
              <div className="text-xs text-gray-400">Status: {t.status} | Due: {t.due_date || '—'}</div>
            </div>
            <div className="flex flex-col gap-2">
              <button onClick={()=>onEdit(t)} className="px-3 py-1 bg-yellow-400 text-white rounded">Edit</button>
              <button onClick={()=>remove(t.id)} className="px-3 py-1 bg-red-500 text-white rounded">Delete</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
