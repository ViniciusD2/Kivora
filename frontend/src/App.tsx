import { Suspense, lazy } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { RequireAuth } from './components/AuthContext'
import { FullScreenSpinner } from './components/ui'
import AppLayout from './components/AppLayout'
import AuthPage from './pages/AuthPage'

const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage'))
const OnboardingPage = lazy(() => import('./pages/OnboardingPage'))
const DashboardPage = lazy(() => import('./pages/app/DashboardPage'))
const ServicesPage = lazy(() => import('./pages/app/ServicesPage'))
const ProfessionalsPage = lazy(() => import('./pages/app/ProfessionalsPage'))
const AgendaPage = lazy(() => import('./pages/app/AgendaPage'))
const CustomersPage = lazy(() => import('./pages/app/CustomersPage'))
const SettingsPage = lazy(() => import('./pages/app/SettingsPage'))
const PublicEstablishmentPage = lazy(() => import('./pages/public/PublicEstablishmentPage'))
const BookingWizardPage = lazy(() => import('./pages/public/BookingWizardPage'))
const BookingConfirmationPage = lazy(() => import('./pages/public/BookingConfirmationPage'))
const MyBookingsPage = lazy(() => import('./pages/public/MyBookingsPage'))

export default function App() {
  return (
    <Suspense fallback={<FullScreenSpinner />}>
      <Routes>
        <Route path="/" element={<Navigate to="/app" replace />} />
        <Route path="/login" element={<AuthPage />} />
        <Route path="/cadastro" element={<AuthPage initial="signup" />} />
        <Route path="/redefinir-senha" element={<ResetPasswordPage />} />
        <Route path="/cadastro-do-negocio" element={<RequireAuth needEstablishment={false}><OnboardingPage /></RequireAuth>} />

        <Route path="/app" element={<RequireAuth><AppLayout /></RequireAuth>}>
          <Route index element={<DashboardPage />} />
          <Route path="servicos" element={<ServicesPage />} />
          <Route path="profissionais" element={<ProfessionalsPage />} />
          <Route path="agenda" element={<AgendaPage />} />
          <Route path="clientes" element={<CustomersPage />} />
          <Route path="configuracoes" element={<SettingsPage />} />
        </Route>

        {/* Área pública: sem login */}
        <Route path="/agendar/:slug" element={<PublicEstablishmentPage />} />
        <Route path="/agendar/:slug/reservar" element={<BookingWizardPage />} />
        <Route path="/agendamento/:token" element={<BookingConfirmationPage />} />
        <Route path="/meus-agendamentos" element={<MyBookingsPage />} />
        <Route path="*" element={<Navigate to="/app" replace />} />
      </Routes>
    </Suspense>
  )
}
