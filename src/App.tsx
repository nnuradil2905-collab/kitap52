import { lazy, Suspense } from 'react'
import { HashRouter, Route, Routes, useLocation } from 'react-router-dom'
import Layout from './components/Layout'
import { Loader } from './components/ui'
import { AppProvider } from './lib/store'

const Home = lazy(() => import('./pages/Home'))
const Library = lazy(() => import('./pages/Library'))
const BookPage = lazy(() => import('./pages/BookPage'))
const Reader = lazy(() => import('./pages/Reader'))
const Virtual = lazy(() => import('./pages/Virtual'))
const Zerek = lazy(() => import('./pages/Zerek'))
const Kitapverse = lazy(() => import('./pages/Kitapverse'))
const Forest = lazy(() => import('./pages/Forest'))
const Battle = lazy(() => import('./pages/Battle'))
const Months = lazy(() => import('./pages/Months'))
const Mystery = lazy(() => import('./pages/Mystery'))
const Audio = lazy(() => import('./pages/Audio'))
const Rating = lazy(() => import('./pages/Rating'))
const NewsPage = lazy(() => import('./pages/News'))
const Login = lazy(() => import('./pages/Login'))
const Register = lazy(() => import('./pages/Register'))
const Cabinet = lazy(() => import('./pages/Cabinet'))
const TV = lazy(() => import('./pages/TV'))
const QuizPage = lazy(() => import('./pages/QuizPage'))
const QrPrint = lazy(() => import('./pages/QrPrint'))

function Shell() {
  const loc = useLocation()
  const page = (
    <Suspense fallback={<Loader />}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/library" element={<Library />} />
        <Route path="/book/:id" element={<BookPage />} />
        <Route path="/read/:id" element={<Reader />} />
        <Route path="/virtual" element={<Virtual />} />
        <Route path="/zerek" element={<Zerek />} />
        <Route path="/kitapverse" element={<Kitapverse />} />
        <Route path="/forest" element={<Forest />} />
        <Route path="/battle" element={<Battle />} />
        <Route path="/battle/:pin" element={<Battle />} />
        <Route path="/months" element={<Months />} />
        <Route path="/mystery" element={<Mystery />} />
        <Route path="/audio" element={<Audio />} />
        <Route path="/rating" element={<Rating />} />
        <Route path="/news" element={<NewsPage />} />
        <Route path="/login" element={<Login />} />
        <Route path="/reset" element={<Login reset />} />
        <Route path="/register" element={<Register />} />
        <Route path="/cabinet/*" element={<Cabinet />} />
        <Route path="/quiz/:id" element={<QuizPage />} />
        <Route path="/qr-print" element={<QrPrint />} />
        <Route path="*" element={<div className="card text-center py-16"><div className="text-6xl">🦉</div><p className="mt-3">Бет табылмады.</p></div>} />
      </Routes>
    </Suspense>
  )
  // TV режимі мен QR басып шығару — мәзірсіз толық экран
  if (loc.pathname === '/tv') return <Suspense fallback={<Loader />}><TV /></Suspense>
  if (loc.pathname === '/qr-print') return page
  return <Layout>{page}</Layout>
}

export default function App() {
  return (
    <AppProvider>
      <HashRouter><Shell /></HashRouter>
    </AppProvider>
  )
}
