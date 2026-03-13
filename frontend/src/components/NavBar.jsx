import React from "react"
import { Link, useLocation } from "react-router-dom"

/**
 * Props:
 *  - onLogout: function
 *  - myTasksCount?: number   // optional badge count
 *  - showMyTasks?: boolean  // default true
 */
export default function NavBar({ onLogout, myTasksCount = 0, showMyTasks = true }) {
  const location = useLocation()
  const path = location.pathname || ""

  const isActive = (p) => path === p
  const isOnLogin = path.startsWith("/login")
  const isOnRegister = path.startsWith("/register")

  return (
    <nav className="bg-white shadow">
      <div className="container mx-auto p-4 flex items-center justify-between">
        <Link to="/" className="font-bold text-lg">
          Team Task Manager
        </Link>

        <div className="flex items-center gap-4">
          {/* If we're on the register page, show Login */}
          {isOnRegister && (
            <Link
              to="/login"
              className="text-sm px-3 py-1 rounded text-gray-700 hover:bg-gray-100"
              aria-current={isOnLogin ? "page" : undefined}
            >
              Login
            </Link>
          )}

          {/* If we're on the login page, show Register */}
          {isOnLogin && (
            <Link
              to="/register"
              className="text-sm px-3 py-1 rounded text-gray-700 hover:bg-gray-100"
            >
              Register
            </Link>
          )}

          {/* Otherwise (dashboard or other pages) show My Tasks + Logout */}
          {!isOnLogin && !isOnRegister && (
            <>
              {showMyTasks && (
                <Link
                  to="/tasks"
                  className={
                    "flex items-center gap-2 text-sm px-3 py-1 rounded " +
                    (isActive("/tasks") ? "bg-indigo-600 text-white" : "text-gray-700 hover:bg-gray-100")
                  }
                >
                  <span>My Tasks</span>
                  {typeof myTasksCount === "number" && myTasksCount > 0 && (
                    <span className="inline-flex items-center justify-center px-2 py-0.5 text-xs font-medium leading-none bg-red-600 text-white rounded-full">
                      {myTasksCount}
                    </span>
                  )}
                </Link>
              )}

              <button
                onClick={onLogout}
                className="text-sm text-red-600 px-3 py-1 rounded hover:bg-gray-100"
                type="button"
              >
                Logout
              </button>
            </>
          )}
        </div>
      </div>
    </nav>
  )
}