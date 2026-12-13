import { lazy, Suspense, type ReactNode } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'motion/react';
import SmoothScroll, { scrollToTop } from './components/SmoothScroll';
import Preloader from './components/Preloader';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import PageTransition from './components/PageTransition';
import Home from './pages/Home';
import { NotFound } from './pages/Simple';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import { Skeleton } from './components/Skeleton';
import { RouteBoundary } from './components/ErrorBoundary';

// Every page except the landing page is loaded on demand, so a visitor downloads only the code of the screens they open
// (the admin panel, the course editor and the charts are not part of the first download).
const Courses = lazy(() => import('./pages/Courses'));
const CourseDetail = lazy(() => import('./pages/CourseDetail'));
const Opportunities = lazy(() => import('./pages/Opportunities'));
const Projects = lazy(() => import('./pages/Projects'));
const About = lazy(() => import('./pages/About'));
const Contact = lazy(() => import('./pages/Contact'));
const Login = lazy(() => import('./pages/auth/Login'));
const Register = lazy(() => import('./pages/auth/Register'));
const ForgotPassword = lazy(() => import('./pages/auth/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/auth/ResetPassword'));
const VerifyEmail = lazy(() => import('./pages/auth/VerifyEmail'));
const StudentDashboard = lazy(() => import('./pages/dashboards/StudentDashboard'));
const EmployerDashboard = lazy(() => import('./pages/dashboards/EmployerDashboard'));
const AdminDashboard = lazy(() => import('./pages/dashboards/AdminDashboard'));
const LearnLayout = lazy(() => import('./pages/learn/LearnLayout'));
const Resume = lazy(() => import('./pages/learn/Resume'));
const LessonRoute = lazy(() => import('./pages/learn/LessonView'));
const QuizRoute = lazy(() => import('./pages/learn/QuizView'));
const ProjectsView = lazy(() => import('./pages/learn/ProjectsView'));
const CourseEditor = lazy(() => import('./pages/admin/CourseEditor'));
const Assessments = lazy(() => import('./pages/Assessments'));
const AssessmentRoute = lazy(() => import('./pages/AssessmentTake'));
const Certificates = lazy(() => import('./pages/Certificates'));
const Verify = lazy(() => import('./pages/Verify'));
const OpportunityDetail = lazy(() => import('./pages/OpportunityDetail'));
const PortfolioPublic = lazy(() => import('./pages/PortfolioPublic'));
const PortfolioBuilder = lazy(() => import('./pages/student/PortfolioBuilder'));
const MyApplications = lazy(() => import('./pages/student/MyApplications'));
const EmployerListings = lazy(() => import('./pages/employer/EmployerListings'));
const ListingForm = lazy(() => import('./pages/employer/ListingForm'));
const Applicants = lazy(() => import('./pages/employer/Applicants'));
const Candidates = lazy(() => import('./pages/employer/Candidates'));
const SavedCandidates = lazy(() => import('./pages/employer/SavedCandidates'));
const CandidateProfile = lazy(() => import('./pages/employer/CandidateProfile'));
const Assistant = lazy(() => import('./pages/student/Assistant'));
const Recommendations = lazy(() => import('./pages/student/Recommendations'));

function PageFallback() {
  return <div className="container-x space-y-4 pt-32" role="status" aria-live="polite"><span className="sr-only">Loading page</span><Skeleton className="h-10 w-64" /><Skeleton className="h-48 w-full" /></div>;
}
const lazyEl = (el: ReactNode) => <RouteBoundary><Suspense fallback={<PageFallback />}>{el}</Suspense></RouteBoundary>;

function AnimatedRoutes() {
  const location = useLocation();
  const page = (el: JSX.Element) => <PageTransition>{lazyEl(el)}</PageTransition>;
  return (
    <AnimatePresence mode="wait" onExitComplete={scrollToTop}>
      <Routes location={location} key={location.pathname.startsWith('/learn/') ? location.pathname.split('/').slice(0, 3).join('/') : location.pathname}>
        <Route path="/" element={page(<Home />)} />
        <Route path="/courses" element={page(<Courses />)} />
        <Route path="/courses/:slug" element={page(<CourseDetail />)} />
        <Route path="/jobs" element={page(<Opportunities type="job" />)} />
        <Route path="/internships" element={page(<Opportunities type="internship" />)} />
        <Route path="/jobs/:id" element={page(<OpportunityDetail />)} />
        <Route path="/internships/:id" element={page(<OpportunityDetail />)} />
        <Route path="/projects" element={page(<Projects />)} />
        <Route path="/portfolio/:slug" element={page(<PortfolioPublic />)} />
        <Route path="/student/portfolio" element={page(<ProtectedRoute roles={['STUDENT']}><PortfolioBuilder /></ProtectedRoute>)} />
        <Route path="/student/applications" element={page(<ProtectedRoute roles={['STUDENT']}><MyApplications /></ProtectedRoute>)} />
        <Route path="/student/assistant" element={page(<ProtectedRoute roles={['STUDENT']}><Assistant /></ProtectedRoute>)} />
        <Route path="/student/recommendations" element={page(<ProtectedRoute roles={['STUDENT']}><Recommendations /></ProtectedRoute>)} />
        <Route path="/employer/candidates" element={page(<ProtectedRoute roles={['EMPLOYER']}><Candidates /></ProtectedRoute>)} />
        <Route path="/employer/candidates/saved" element={page(<ProtectedRoute roles={['EMPLOYER']}><SavedCandidates /></ProtectedRoute>)} />
        <Route path="/employer/candidates/:id" element={page(<ProtectedRoute roles={['EMPLOYER']}><CandidateProfile /></ProtectedRoute>)} />
        <Route path="/employer/listings" element={page(<ProtectedRoute roles={['EMPLOYER']}><EmployerListings /></ProtectedRoute>)} />
        <Route path="/employer/listings/new" element={page(<ProtectedRoute roles={['EMPLOYER']}><ListingForm /></ProtectedRoute>)} />
        <Route path="/employer/listings/:id/edit" element={page(<ProtectedRoute roles={['EMPLOYER']}><ListingForm /></ProtectedRoute>)} />
        <Route path="/employer/listings/:id/applicants" element={page(<ProtectedRoute roles={['EMPLOYER']}><Applicants /></ProtectedRoute>)} />
        <Route path="/about" element={page(<About />)} />
        <Route path="/contact" element={page(<Contact />)} />
        <Route path="/login" element={page(<Login />)} />
        <Route path="/admin/login" element={page(<Login admin />)} />
        <Route path="/register" element={page(<Register />)} />
        <Route path="/forgot-password" element={page(<ForgotPassword />)} />
        <Route path="/reset-password" element={page(<ResetPassword />)} />
        <Route path="/verify-email" element={page(<VerifyEmail />)} />
        <Route path="/student" element={page(<ProtectedRoute roles={['STUDENT']}><StudentDashboard /></ProtectedRoute>)} />
        <Route path="/employer" element={page(<ProtectedRoute roles={['EMPLOYER']}><EmployerDashboard /></ProtectedRoute>)} />
        <Route path="/admin" element={page(<ProtectedRoute roles={['ADMIN']}><AdminDashboard /></ProtectedRoute>)} />
        <Route path="/learn/:slug" element={page(<ProtectedRoute roles={['STUDENT']}><LearnLayout /></ProtectedRoute>)}>
          <Route index element={lazyEl(<Resume />)} />
          <Route path="lesson/:lessonId" element={lazyEl(<LessonRoute />)} />
          <Route path="quiz/:quizId" element={lazyEl(<QuizRoute />)} />
          <Route path="projects" element={lazyEl(<ProjectsView />)} />
        </Route>
        <Route path="/admin/courses/new" element={page(<ProtectedRoute roles={['ADMIN']}><CourseEditor /></ProtectedRoute>)} />
        <Route path="/admin/courses/:id" element={page(<ProtectedRoute roles={['ADMIN']}><CourseEditor /></ProtectedRoute>)} />
        <Route path="/assessments" element={page(<ProtectedRoute roles={['STUDENT']}><Assessments /></ProtectedRoute>)} />
        <Route path="/assessments/:slug" element={page(<ProtectedRoute roles={['STUDENT']}><AssessmentRoute /></ProtectedRoute>)} />
        <Route path="/certificates" element={page(<ProtectedRoute roles={['STUDENT']}><Certificates /></ProtectedRoute>)} />
        <Route path="/verify" element={page(<Verify />)} />
        <Route path="/verify/:no" element={page(<Verify />)} />
        <Route path="*" element={page(<NotFound />)} />
      </Routes>
    </AnimatePresence>
  );
}

// Public pages get the site navbar and footer; auth pages and dashboards use their own layouts.
const APP_PREFIXES = ['/student', '/employer', '/admin', '/login', '/register', '/forgot-password', '/reset-password', '/verify-email', '/learn'];

function Shell() {
  const { pathname } = useLocation();
  const bare = APP_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + '/'));
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-lg focus:bg-brand focus:px-4 focus:py-2">Skip to content</a>
      <SmoothScroll /><Preloader />{!bare && <Navbar />}
      <div id="main"><AnimatedRoutes /></div>
      {!bare && <Footer />}
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider><Shell /></AuthProvider>
    </BrowserRouter>
  );
}
