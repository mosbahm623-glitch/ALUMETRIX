import { lazy, Suspense } from 'react'
import { AuthProvider, useAuth } from './auth/AuthProvider'
import ErrorBoundary from './components/ErrorBoundary'
import UpdateNotice from './components/UpdateNotice'
import Layout from './layout/Layout'
import { canOpen, NAV } from './layout/nav'
import { useRoute } from './layout/route'
import AuthScreen from './pages/AuthScreen'
import Home from './pages/Home'
import NoAccess from './pages/NoAccess'
import ChangePassword from './pages/ChangePassword'

const Customers = lazy(() => import('./pages/customers/Customers'))
const Systems = lazy(() => import('./pages/systems/Systems'))
const SystemPage = lazy(() => import('./pages/systems/SystemPage'))
const Models = lazy(() => import('./pages/models/Models'))
const Items = lazy(() => import('./pages/items/Items'))
const Settings = lazy(() => import('./pages/settings/Settings'))
const Quotes = lazy(() => import('./pages/quotes/Quotes'))
const QuoteView = lazy(() => import('./pages/quotes/QuoteView'))
const QuoteParts = lazy(() => import('./pages/quotes/QuoteParts'))
const QuotePrint = lazy(() => import('./pages/quotes/QuotePrint'))
const SharedQuote = lazy(() => import('./pages/quotes/SharedQuote'))
const Users = lazy(() => import('./pages/users/Users'))

function Content() {
  const route = useRoute()
  const auth = useAuth()
  const item = NAV.find((i) => i.path === route.split('/')[0])
  if (item && !canOpen(item, auth)) return <NoAccess />
  if (route === 'customers') return <Customers />
  if (route === 'systems') return <Systems />
  if (route.startsWith('systems/')) return <SystemPage id={route.slice('systems/'.length)} />
  if (route === 'models') return <Models />
  if (route === 'items') return <Items />
  if (route === 'settings') return <Settings />
  if (route === 'quotes') return <Quotes />
  if (route.startsWith('quotes/') && route.endsWith('/print'))
    return <QuotePrint id={route.slice('quotes/'.length, -'/print'.length)} />
  if (route.startsWith('quotes/')) {
    const id = route.slice('quotes/'.length)
    return auth.seesPrices ? <QuoteView id={id} /> : <QuoteParts id={id} />
  }
  if (route === 'users') return <Users />
  return <Home />
}

function Gate() {
  const route = useRoute()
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
  if (profile.must_change_password) return <ChangePassword />
  return (
    <Layout>
      <ErrorBoundary key={route}>
        <Suspense fallback={<p className="muted">بيحمّل...</p>}>
          <Content />
        </Suspense>
      </ErrorBoundary>
    </Layout>
  )
}

export default function App() {
  const route = useRoute()
  // the customer's link opens with no sign-in and none of the app around it
  if (route.startsWith('share/'))
    return (
      <Suspense fallback={<p className="center muted">بيحمّل...</p>}>
        <UpdateNotice auto />
        <SharedQuote token={route.slice('share/'.length)} />
      </Suspense>
    )
  return (
    <AuthProvider>
      <UpdateNotice />
      <Gate />
    </AuthProvider>
  )
}
