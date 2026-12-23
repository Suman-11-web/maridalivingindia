import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  Activity, BarChart3, Box, Briefcase, CreditCard, FileText, Gift,
  Heart, Image, Layers, LayoutDashboard, LogOut, Mail, Menu, MessageSquareHeart, Moon, Package,
  Palette, Settings, Shield, ShoppingBag, Sun, Tag, Truck, Users, X,
} from 'lucide-react'
import { apiRequest } from '../services/api'

interface NavItem {
  label: string
  to: string
  icon: any
  end?: boolean
  capability?: string
}

const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: 'WORKSPACE',
    items: [
      { label: 'Overview', to: '/admin', icon: LayoutDashboard, end: true, capability: 'can_view_reports' },
      { label: 'Orders', to: '/admin/orders', icon: ShoppingBag, capability: 'can_manage_orders' },
      { label: 'Payments', to: '/admin/payments', icon: CreditCard, capability: 'can_verify_payments' },
      { label: 'Customers', to: '/admin/customers', icon: Users, capability: 'can_manage_customers' },
    ],
  },
  {
    title: 'CATALOGUE',
    items: [
      { label: 'Products', to: '/admin/products', icon: Package, capability: 'can_manage_catalogue' },
      { label: 'Categories', to: '/admin/categories', icon: Layers, capability: 'can_manage_catalogue' },
      { label: 'Inventory', to: '/admin/inventory', icon: Box, capability: 'can_manage_catalogue' },
      { label: 'Hamper Builder', to: '/admin/hampers', icon: Gift, capability: 'can_manage_catalogue' },
    ],
  },
  {
    title: 'MARKETING',
    items: [
      { label: 'Coupons', to: '/admin/coupons', icon: Tag, capability: 'can_manage_catalogue' },
      { label: 'Homepage Banners', to: '/admin/banners', icon: Image, capability: 'can_manage_cms' },
    ],
  },
  {
    title: 'BUSINESS',
    items: [
      { label: 'All Bulk Enquiries', to: '/admin/enquiries', icon: Briefcase, end: true, capability: 'can_manage_orders' },
      { label: 'Corporate Enquiries', to: '/admin/enquiries/corporate', icon: Briefcase, capability: 'can_manage_orders' },
      { label: 'Wedding Enquiries', to: '/admin/enquiries/wedding', icon: Heart, capability: 'can_manage_orders' },
      { label: 'Contact Inbox', to: '/admin/enquiries/contact', icon: Mail, capability: 'can_manage_orders' },
      { label: 'Customer Feedback', to: '/admin/feedback', icon: MessageSquareHeart, capability: 'can_manage_orders' },
      { label: 'Shipping & Pincodes', to: '/admin/shipping', icon: Truck, capability: 'can_manage_orders' },
      { label: 'Reports', to: '/admin/reports', icon: BarChart3, capability: 'can_view_reports' },
    ],
  },
  {
    title: 'WEBSITE',
    items: [
      { label: 'Branding & Colours', to: '/admin/cms/settings', icon: Palette, capability: 'can_manage_cms' },
      { label: 'Legal & Pages', to: '/admin/cms/pages', icon: FileText, capability: 'can_manage_cms' },
    ],
  },
  {
    title: 'SYSTEM',
    items: [
      { label: 'Payment Settings', to: '/admin/settings/payment', icon: Settings, capability: 'can_manage_settings' },
      { label: 'Email & Notifications', to: '/admin/settings/notifications', icon: Mail, capability: 'can_manage_settings' },
      { label: 'Staff & Roles', to: '/admin/staff', icon: Shield, capability: 'can_manage_settings' },
      { label: 'Activity Logs', to: '/admin/activity-logs', icon: Activity, capability: 'can_view_reports' },
    ],
  },
]

export function AdminLayout() {
  const navigate = useNavigate()
  const location = useLocation()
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

  const canAccess = (cap?: string) => {
    if (!cap || !user) return true
    if (user.is_superuser) return true
    return Boolean(user.capabilities?.[cap])
  }

  const visibleGroups = NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((it) => canAccess(it.capability)),
  })).filter((g) => g.items.length > 0)

  // Redirect restricted staff who land on /admin without Overview permission to their first allowed page
  useEffect(() => {
    if (!checking && user && location.pathname === '/admin' && !canAccess('can_view_reports')) {
      const firstAllowed = visibleGroups[0]?.items[0]?.to
      if (firstAllowed && firstAllowed !== '/admin') {
        navigate(firstAllowed, { replace: true })
      }
    }
  }, [checking, user, location.pathname])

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
          {visibleGroups.map((g) => (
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
