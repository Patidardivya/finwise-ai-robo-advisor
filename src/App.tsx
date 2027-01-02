import { lazy, Suspense } from 'react'
import { BrowserRouter, Outlet, Route, Routes } from 'react-router'
import { FinanceProvider } from '@/hooks/FinanceProvider'
import { EducationProvider } from '@/hooks/EducationProvider'
import { PreferencesProvider } from '@/hooks/PreferencesProvider'
import { AuthProvider } from '@/hooks/AuthProvider'
import { ToastProvider } from '@/components/common/Toast'
import { PageSkeleton } from '@/components/common/States'
import { ProtectedRoute } from '@/components/common/ProtectedRoute'
import { AppLayout } from '@/components/layout/AppLayout'

function ProtectedAppLayout() {
  return (
    <ProtectedRoute>
      <EducationProvider>
        <AppLayout />
      </EducationProvider>
    </ProtectedRoute>
  )
}

function FinanceDataLayout() {
  return (
    <FinanceProvider>
      <Outlet />
    </FinanceProvider>
  )
}

const LandingPage = lazy(() => import('@/pages/LandingPage'))
const LoginPage = lazy(() => import('@/pages/LoginPage'))
const ForgotPasswordPage = lazy(() => import('@/pages/ForgotPasswordPage'))
const VerifyEmailPage = lazy(() => import('@/pages/VerifyEmailPage'))
const PortfolioPage = lazy(() => import('@/pages/PortfolioPage'))
const OverviewPage = lazy(() => import('@/pages/OverviewPage'))
const TransactionsPage = lazy(() => import('@/pages/TransactionsPage'))
const BudgetsPage = lazy(() => import('@/pages/BudgetsPage'))
const GoalsPage = lazy(() => import('@/pages/GoalsPage'))
const MentorPage = lazy(() => import('@/pages/MentorPage'))
const InsightsPage = lazy(() => import('@/pages/InsightsPage'))
const ReportsPage = lazy(() => import('@/pages/ReportsPage'))
const EducationPage = lazy(() => import('@/pages/EducationPage'))
const SettingsPage = lazy(() => import('@/pages/SettingsPage'))
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'))

export default function App() {
  return (
    <AuthProvider>
      <PreferencesProvider>
        <ToastProvider>
          <BrowserRouter>
            <Routes>
              <Route
                path="/"
                element={
                  <Suspense fallback={<PageSkeleton />}>
                    <LandingPage />
                  </Suspense>
                }
              />
              <Route
                path="/login"
                element={
                  <Suspense fallback={<PageSkeleton />}>
                    <LoginPage />
                  </Suspense>
                }
              />
              <Route
                path="/forgot-password"
                element={
                  <Suspense fallback={<PageSkeleton />}>
                    <ForgotPasswordPage />
                  </Suspense>
                }
              />
              <Route
                path="/verify-email"
                element={
                  <ProtectedRoute>
                    <Suspense fallback={<PageSkeleton />}>
                      <VerifyEmailPage />
                    </Suspense>
                  </ProtectedRoute>
                }
              />
              <Route element={<ProtectedAppLayout />}>
                <Route
                  path="transactions"
                  element={
                    <FinanceProvider key="transactions" deferSnapshot>
                      <Suspense fallback={<PageSkeleton />}>
                        <TransactionsPage />
                      </Suspense>
                    </FinanceProvider>
                  }
                />
                <Route element={<FinanceDataLayout />}>
                  <Route
                    path="dashboard"
                    element={
                      <Suspense fallback={<PageSkeleton />}>
                        <OverviewPage />
                      </Suspense>
                    }
                  />
                  {(
                    [
                      ['budgets', BudgetsPage],
                      ['goals', GoalsPage],
                      ['insights', InsightsPage],
                      ['reports', ReportsPage],
                    ] as const
                  ).map(([path, Page]) => (
                    <Route
                      key={path}
                      path={path}
                      element={
                        <Suspense fallback={<PageSkeleton />}>
                          <Page />
                        </Suspense>
                      }
                    />
                  ))}
                </Route>
                {(
                  [
                    ['portfolio', PortfolioPage],
                    ['mentor', MentorPage],
                    ['education', EducationPage],
                    ['education/:lessonId', EducationPage],
                    ['settings', SettingsPage],
                    ['*', NotFoundPage],
                  ] as const
                ).map(([path, Page]) => (
                  <Route
                    key={path}
                    path={path}
                    element={
                      <Suspense fallback={<PageSkeleton />}>
                        <Page />
                      </Suspense>
                    }
                  />
                ))}
              </Route>
            </Routes>
          </BrowserRouter>
        </ToastProvider>
      </PreferencesProvider>
    </AuthProvider>
  )
}
