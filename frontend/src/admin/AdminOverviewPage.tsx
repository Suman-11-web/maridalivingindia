import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { AlertTriangle, Briefcase, Clock, CreditCard, Package, ShoppingBag, Users } from 'lucide-react'
import { apiRequest, formatINR } from '../services/api'

export function AdminOverviewPage() {
  const [days, setDays] = useState(30)
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['admin-dashboard', days],
    queryFn: () => apiRequest(`/admin/dashboard/?days=${days}`),
    retry: false,
  })

  if (isLoading) {
    return <div className="text-sm text-[#6B645A]">Loading live database analytics...</div>
  }

  if (isError || !data) {
    const msg = (error as any)?.message || ''
    const isForbidden = /403|permission|forbidden/i.test(msg)
    return (
      <div className="bg-white border border-red-200 p-6 text-sm text-red-700 space-y-1">
        <p className="font-semibold">{isForbidden ? 'Access Restricted' : 'Unable to Load Analytics'}</p>
        <p className="text-xs">
          {isForbidden
            ? 'Your staff role does not include report/analytics overview access. Please use an authorized section from the sidebar.'
            : msg || 'Please try again shortly.'}
        </p>
      </div>
    )
  }

  const k = data.kpis
  const cards = [
    { label: 'Confirmed Revenue', value: formatINR(k.confirmed_revenue), icon: CreditCard, accent: 'text-[#39451F]' },
    { label: 'Total Orders', value: k.total_orders, icon: ShoppingBag, accent: 'text-[#252E17]' },
    { label: 'Pending Payments', value: k.pending_payments, icon: Clock, accent: 'text-amber-700' },
    { label: 'Total Customers', value: k.total_customers, icon: Users, accent: 'text-[#39451F]' },
    { label: 'Products In Stock', value: k.products_in_stock, icon: Package, accent: 'text-[#39451F]' },
    { label: 'Low-Stock Alerts', value: k.low_stock_products, icon: AlertTriangle, accent: 'text-red-700' },
    { label: 'Pending Enquiries', value: k.pending_enquiries, icon: Briefcase, accent: 'text-[#C6A46B]' },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif-luxury text-3xl text-[#252E17]">Executive Overview</h1>
          <p className="text-xs text-[#6B645A]">Real-time metrics calculated from verified payments & confirmed COD collections.</p>
        </div>
        <select
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
          className="bg-white border border-[#EDE2D2] px-3.5 py-2 text-xs text-[#252E17]"
        >
          <option value={7}>Last 7 Days</option>
          <option value={30}>Last 30 Days</option>
          <option value={90}>Last 90 Days</option>
          <option value={365}>Last 12 Months</option>
        </select>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-4">
        {cards.map((c) => (
          <div key={c.label} className="bg-white border border-[#EDE2D2] p-4 rounded-xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] uppercase tracking-wider text-[#6B645A]">{c.label}</span>
              <c.icon className={`w-4 h-4 ${c.accent}`} />
            </div>
            <p className="mt-2 font-serif-luxury text-2xl font-semibold text-[#252E17]">{c.value}</p>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#EDE2D2] p-5">
          <h2 className="font-serif-luxury text-2xl text-[#252E17] mb-4">Confirmed Revenue Trend</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.revenue_chart || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EDE2D2" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Area type="monotone" dataKey="revenue" stroke="#39451F" fill="#929D79" fillOpacity={0.3} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-[#EDE2D2] p-5">
          <h2 className="font-serif-luxury text-2xl text-[#252E17] mb-4">Sales by Category</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.sales_by_category || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EDE2D2" />
                <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="revenue" fill="#C6A46B" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Orders & Top Products */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#EDE2D2] p-5">
          <h2 className="font-serif-luxury text-2xl text-[#252E17] mb-4">Recent Orders</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="border-b border-[#EDE2D2] text-[#6B645A] uppercase">
                <tr>
                  <th className="py-2">Order</th>
                  <th className="py-2">Customer</th>
                  <th className="py-2">Payment</th>
                  <th className="py-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDE2D2]">
                {(data.recent_orders || []).map((o: any) => (
                  <tr key={o.id}>
                    <td className="py-2.5 font-mono font-medium">{o.order_number}</td>
                    <td className="py-2.5">{o.customer_name}</td>
                    <td className="py-2.5">{o.payment_status}</td>
                    <td className="py-2.5 text-right font-semibold">{formatINR(o.total_amount)}</td>
                  </tr>
                ))}
                {!data.recent_orders?.length && (
                  <tr><td colSpan={4} className="py-6 text-center text-[#929D79]">No orders placed yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white border border-[#EDE2D2] p-5">
          <h2 className="font-serif-luxury text-2xl text-[#252E17] mb-4">Top-Selling Products</h2>
          <div className="space-y-3">
            {(data.top_products || []).map((p: any, idx: number) => (
              <div key={idx} className="flex items-center justify-between text-xs border-b border-[#EDE2D2] pb-2">
                <div>
                  <p className="font-medium text-[#252E17]">{p.title}</p>
                  <p className="text-[#929D79]">{p.units_sold} units sold</p>
                </div>
                <span className="font-semibold text-[#39451F]">{formatINR(p.revenue)}</span>
              </div>
            ))}
            {!data.top_products?.length && <p className="text-xs text-[#929D79]">Confirmed sales will appear here.</p>}
          </div>
        </div>
      </div>
    </div>
  )
}
