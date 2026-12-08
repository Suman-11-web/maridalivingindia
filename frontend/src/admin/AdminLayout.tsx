import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  Activity, BarChart3, Box, Briefcase, CreditCard, FileText, Gift,
  Heart, Image, Layers, LayoutDashboard, LogOut, Menu, Moon, Package,
  Palette, Settings, Shield, ShoppingBag, Sun, Tag, Truck, Users, X,
} from 'lucide-react'
import { apiRequest } from '../services/api'

const NAV_GROUPS = [
  {
    title: 'WORKSPACE',
    items: [
      { label: 'Overview', to: '/admin', icon: LayoutDashboard, end: true },
      { label: 'Orders', to: '/admin/orders', icon: ShoppingBag },
      { label: 'Payments', to: '/admin/payments', icon: CreditCard },
      { label: 'Customers', to: '/admin/customers', icon: Users },
    ],
  },
  {
    title: 'CATALOGUE',
    items: [
      { label: 'Products', to: '/admin/products', icon: Package },
      { label: 'Categories', to: '/admin/categories', icon: Layers },
      { label: 'Inventory', to: '/admin/inventory', icon: Box },
      { label: 'Hamper Builder', to: '/admin/hampers', icon: Gift },
    ],
  },
  {
    title: 'MARKETING',
    items: [
      { label: 'Coupons', to: '/admin/coupons', icon: Tag },
      { label: 'Homepage Banners', to: '/admin/banners', icon: Image },
    ],
  },
  {
    title: 'BUSINESS',
    items: [
      { label: 'Corporate Enquiries', to: '/admin/enquiries/corporate', icon: Briefcase },
      { label: 'Wedding Enquiries', to: '/admin/enquiries/wedding', icon: Heart },
      { label: 'Shipping & Pincodes', to: '/admin/shipping', icon: Truck },
      { label: 'Reports', to: '/admin/reports', icon: BarChart3 },
    ],
  },
  {
    title: 'WEBSITE',
    items: [
      { label: 'Branding & Colours', to: '/admin/cms/settings', icon: Palette },
      { label: 'Legal & Pages', to: '/admin/cms/pages', icon: FileText },
    ],
  },
  {
    title: 'SYSTEM',
    items: [
      { label: 'Payment Settings', to: '/admin/settings/payment', icon: Settings },
      { label: 'Staff & Roles', to: '/admin/staff', icon: Shield },
      { label: 'Activity Logs', to: '/admin/activity-logs', icon: Activity },
    ],
  },
]

export function AdminLayout() {
  const navigate = useNavigate()
  const [user, setUser] = useState<any>(null)
  const [checking, setChecking] = useState(true)
  const [dark, setDark] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)

  useEffect(() => {
    apiRequest('/admin/auth/me/')
      .then((res) => setUser(res.user))
      .catch(() => navigate('/admin/login'))
      .finally(() => setChecking(false))
  }, [navigate])

  const handleLogout = async () => {
    await apiRequest('/admin/auth/logout/', { method: 'POST' }).catch(() => {})
    navigate('/admin/login')
  }

  if (checking) {
    return <div className="min-h-screen flex items-center justify-center bg-[#FAF6ED] text-sm text-[#6B645A]">Verifying administrator session...</div>
  }

  return (
    <div className={`min-h-screen flex ${dark ? 'bg-[#141711] text-[#FAF6ED]' : 'bg-[#F6F3EC] text-[#29251F]'}`}>
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 transform transition-transform lg:translate-x-0 lg:static flex flex-col border-r ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } ${dark ? 'bg-[#1b2017] border-white/10' : 'bg-[#252E17] text-[#FAF6ED] border-[#39451F]'}`}
      >
        <div className="p-5 border-b border-white/10 flex items-center justify-between">
          <div>
            <p className="font-serif-luxury text-xl tracking-[0.14em] uppercase text-[#FAF6ED]">Mrida Studio</p>
            <p className="text-[10px] tracking-[0.22em] uppercase text-[#C6A46B]">Admin Console</p>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-[#FAF6ED]">
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {NAV_GROUPS.map((g) => (
            <div key={g.title}>
              <p className="px-3 text-[10px] tracking-[0.22em] uppercase text-[#C6A46B]/80 mb-1.5">{g.title}</p>
              <div className="space-y-0.5">
                {g.items.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setSidebarOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 px-3 py-2 text-xs rounded-xs transition ${
                        isActive
                          ? 'bg-[#C6A46B] text-[#252E17] font-semibold'
                          : 'text-[#EDE2D2]/85 hover:bg-white/10'
                      }`
                    }
                  >
                    <item.icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-4 border-t border-white/10 text-xs space-y-2">
          <p className="truncate text-[#EDE2D2]/80">{user?.email}</p>
          <div className="flex items-center justify-between">
            <Link to="/" className="text-[#C6A46B] hover:underline">View Storefront</Link>
            <button onClick={handleLogout} className="inline-flex items-center gap-1 text-red-300 hover:text-red-200">
              <LogOut className="w-3.5 h-3.5" /> Logout
            </button>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className={`h-16 px-6 border-b flex items-center justify-between ${dark ? 'bg-[#1b2017] border-white/10' : 'bg-white border-[#EDE2D2]'}`}>
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-1.5">
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-xs uppercase tracking-[0.2em] text-[#929D79]">Mrida Living India · Administration</span>
          </div>
          <button
            onClick={() => setDark((d) => !d)}
            className="p-2 rounded-full border border-[#EDE2D2]/50 hover:bg-[#EDE2D2]/20"
            aria-label="Toggle theme"
          >
            {dark ? <Sun className="w-4 h-4 text-[#C6A46B]" /> : <Moon className="w-4 h-4 text-[#39451F]" />}
          </button>
        </header>

        <main className="flex-1 p-6 overflow-x-hidden">
          <Outlet context={{ dark, user }} />
        </main>
      </div>
    </div>
  )
}
