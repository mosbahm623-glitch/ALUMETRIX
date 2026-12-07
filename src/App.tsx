import { lazy, Suspense } from 'react'
import { AuthProvider, useAuth } from './auth/AuthProvider'
import Layout from './layout/Layout'
import { NAV } from './layout/nav'
import { useRoute } from './layout/route'
import AuthScreen from './pages/AuthScreen'
import Home from './pages/Home'
import NoAccess from './pages/NoAccess'

const Customers = lazy(() => import('./pages/customers/Customers'))
const Materials = lazy(() => import('./pages/materials/Materials'))

function Content() {
  const route = useRoute()
  const { can } = useAuth()
  const item = NAV.find((i) => i.path === route.split('/')[0])
  if (item?.module && !can(item.module)) return <NoAccess />
  if (route === 'customers') return <Customers />
  if (route === 'materials') return <Materials />
  return <Home />
}

function Gate() {
  const { loading, session, profile, loadFailed, signOut } = useAuth()
  if (loading) return <p className="center muted">بيحمّل...</p>
  if (!session) return <AuthScreen />
  if (!profile?.is_active) {
    return (
      <main className="center page-stack">
        <p>{loadFailed ? 'ما قدرناش نوصل للحساب، اتأكد من النت وجرّب تاني.' : 'الحساب ده موقوف. كلّم الأدمن.'}</p>
        <button className="btn btn-ghost" onClick={() => void signOut()}>
          تسجيل الخروج
        </button>
      </main>
    )
  }
  return (
    <Layout>
      <Suspense fallback={<p className="muted">بيحمّل...</p>}>
        <Content />
      </Suspense>
    </Layout>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <Gate />
    </AuthProvider>
  )
}
