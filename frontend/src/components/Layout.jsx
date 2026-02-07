import { NavLink, Outlet } from "react-router-dom";

const navItems = [
  { path: "/", label: "Dashboard" },
];

export default function Layout({ auth }) {
  const shortAddr = auth.backendUser?.smartWalletAddress
    ? `${auth.backendUser.smartWalletAddress.slice(0, 6)}...${auth.backendUser.smartWalletAddress.slice(-4)}`
    : "No wallet";

  return (
    <div className="min-h-screen bg-gray-950">
      {/* Header */}
      <header className="border-b border-gray-800 bg-gray-900/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-8">
              <h1 className="text-xl font-bold text-indigo-400">DeFi Borrow</h1>
              <nav className="hidden md:flex gap-1">
                {navItems.map((item) => (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.path === "/"}
                    className={({ isActive }) =>
                      `px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                        isActive
                          ? "bg-indigo-500/20 text-indigo-400"
                          : "text-gray-400 hover:text-white hover:bg-gray-800"
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                ))}
              </nav>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-sm">
                <p className="text-gray-400">{auth.backendUser?.email}</p>
                <p className="text-xs text-gray-500 font-mono">{shortAddr}</p>
              </div>
              <button
                onClick={auth.logout}
                className="px-3 py-1.5 text-sm bg-gray-800 hover:bg-gray-700 rounded-lg text-gray-300 transition-colors"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile nav */}
      <nav className="md:hidden flex gap-1 p-2 border-b border-gray-800 bg-gray-900/50 overflow-x-auto">
        {navItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === "/"}
            className={({ isActive }) =>
              `px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                isActive
                  ? "bg-indigo-500/20 text-indigo-400"
                  : "text-gray-400 hover:text-white"
              }`
            }
          >
            {item.label}
          </NavLink>
        ))}
      </nav>

      {/* Main content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Outlet />
      </main>
    </div>
  );
}
