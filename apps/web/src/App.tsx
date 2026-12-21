import { Route, Routes } from 'react-router';
import { AppLayout, GuestOnly, RequireRole } from './components/layouts';
import { AdminCompanies } from './pages/AdminCompanies';
import { CompanyEdit, CompanySetup } from './pages/CompanyForms';
import { CompanyPage } from './pages/CompanyPage';
import { AdminDashboard, CandidateDashboard, EmployerDashboard } from './pages/Dashboards';
import { EmployerJobs } from './pages/EmployerJobs';
import { JobEdit, JobNew } from './pages/JobForm';
import { JobPage } from './pages/JobPage';
import { Forbidden, NotFound } from './pages/ErrorPages';
import { Home } from './pages/Home';
import { Login } from './pages/Login';
import { ForgotPassword, ResetPassword } from './pages/PasswordReset';
import { Signup } from './pages/Signup';
import { VerifyEmail } from './pages/VerifyEmail';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route
        path="/signup"
        element={
          <GuestOnly>
            <Signup />
          </GuestOnly>
        }
      />
      <Route
        path="/login"
        element={
          <GuestOnly>
            <Login />
          </GuestOnly>
        }
      />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/verify-email" element={<VerifyEmail />} />
      <Route path="/companies/:slug" element={<CompanyPage />} />
      <Route path="/jobs/:id" element={<JobPage />} />

      <Route element={<AppLayout />}>
        <Route
          path="/candidate"
          element={
            <RequireRole roles={['CANDIDATE']}>
              <CandidateDashboard />
            </RequireRole>
          }
        />
        <Route
          path="/employer"
          element={
            <RequireRole roles={['EMPLOYER']}>
              <EmployerDashboard />
            </RequireRole>
          }
        />
        <Route
          path="/employer/company/new"
          element={
            <RequireRole roles={['EMPLOYER']}>
              <CompanySetup />
            </RequireRole>
          }
        />
        <Route
          path="/employer/company/edit"
          element={
            <RequireRole roles={['EMPLOYER']}>
              <CompanyEdit />
            </RequireRole>
          }
        />
        <Route
          path="/employer/jobs"
          element={
            <RequireRole roles={['EMPLOYER']}>
              <EmployerJobs />
            </RequireRole>
          }
        />
        <Route
          path="/employer/jobs/new"
          element={
            <RequireRole roles={['EMPLOYER']}>
              <JobNew />
            </RequireRole>
          }
        />
        <Route
          path="/employer/jobs/:id/edit"
          element={
            <RequireRole roles={['EMPLOYER']}>
              <JobEdit />
            </RequireRole>
          }
        />
        <Route
          path="/admin/companies"
          element={
            <RequireRole roles={['ADMIN']}>
              <AdminCompanies />
            </RequireRole>
          }
        />
        <Route
          path="/admin"
          element={
            <RequireRole roles={['ADMIN']}>
              <AdminDashboard />
            </RequireRole>
          }
        />
      </Route>

      <Route path="/forbidden" element={<Forbidden />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
