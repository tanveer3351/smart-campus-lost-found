import { createBrowserRouter } from 'react-router-dom'
import NotFoundPage from '../components/common/NotFoundPage.jsx'
import PlaceholderPage from '../components/common/PlaceholderPage.jsx'
import PublicLayout from '../components/layout/PublicLayout.jsx'
import AboutUsPage from '../pages/public/AboutUsPage.jsx'
import DashboardLayout from '../components/dashboard/DashboardLayout.jsx'
import FoundItemDetailsPage from '../pages/public/FoundItemDetailsPage.jsx'
import FoundItemsPage from '../pages/public/FoundItemsPage.jsx'
import HomePage from '../pages/public/HomePage.jsx'
import LostItemDetailsPage from '../pages/public/LostItemDetailsPage.jsx'
import LostItemsPage from '../pages/public/LostItemsPage.jsx'
import ReportFoundItemPage from '../pages/public/ReportFoundItemPage.jsx'
import ReportLostItemPage from '../pages/public/ReportLostItemPage.jsx'
import UserDashboardPage from '../pages/user/UserDashboardPage.jsx'
import LoginPage from '../pages/auth/LoginPage.jsx'
import RegisterPage from '../pages/auth/RegisterPage.jsx'
import MyClaimsPage from '../pages/user/MyClaimsPage.jsx'
import { MyFoundItemsPage, MyLostItemsPage } from '../pages/user/MyReportedItemsPage.jsx'
import MyReportDetailsPage from '../pages/user/MyReportDetailsPage.jsx'
import ValuableItemsPage from '../pages/user/ValuableItemsPage.jsx'
import PotentialMatchesPage from '../pages/user/PotentialMatchesPage.jsx'
import MessagesPage from '../pages/user/MessagesPage.jsx'
import SettingsPage from '../pages/user/SettingsPage.jsx'
import AdminDashboardLayout from '../components/admin/AdminDashboardLayout.jsx'
import AdminDashboardPage from '../pages/admin/AdminDashboardPage.jsx'
import AdminClaimsPage from '../pages/admin/AdminClaimsPage.jsx'
import AdminReportsPage from '../pages/admin/AdminReportsPage.jsx'
import AdminFlaggedReportsPage from '../pages/admin/AdminFlaggedReportsPage.jsx'
import AdminCategoriesPage from '../pages/admin/AdminCategoriesPage.jsx'
import AdminActivityLogPage from '../pages/admin/AdminActivityLogPage.jsx'
import EmailConfirmationPage from '../pages/auth/EmailConfirmationPage.jsx'
import ForgotPasswordPage from '../pages/auth/ForgotPasswordPage.jsx'
import ResetPasswordPage from '../pages/auth/ResetPasswordPage.jsx'
import {
  RedirectAuthenticatedUser,
  RequireAdministrator,
  RequireAuthenticatedUser,
} from './routeGuards.jsx'

const publicPages = [
  { index: true, title: 'Home', element: <HomePage /> },
  { path: 'about-us', title: 'About Us', element: <AboutUsPage /> },
  {
    path: 'lost-items',
    title: 'Lost Items Directory',
    element: <LostItemsPage />,
  },
  {
    path: 'found-items',
    title: 'Found Items Directory',
    element: <FoundItemsPage />,
  },
  {
    path: 'lost-item-details',
    title: 'Lost Item Details',
    element: <LostItemDetailsPage />,
  },
  {
    path: 'found-item-details',
    title: 'Found Item Details',
    element: <FoundItemDetailsPage />,
  },
  {
    path: 'report-item',
    title: 'Report Lost Item',
    element: <ReportLostItemPage />,
  },
  {
    path: 'report-found-item',
    title: 'Report Found Item',
    element: <ReportFoundItemPage />,
  },
]

const standalonePages = [
  { path: 'login', title: 'Login', element: <LoginPage /> },
  { path: 'register', title: 'Create Account', element: <RegisterPage /> },
]

const recoveryPages = [
  { path: 'email-confirmation', element: <EmailConfirmationPage /> },
  { path: 'forgot-password', element: <ForgotPasswordPage /> },
  { path: 'reset-password', element: <ResetPasswordPage /> },
]

const adminPages = [
  { path: 'admin-dashboard', element: <AdminDashboardPage /> },
  { path: 'admin-claims', element: <AdminClaimsPage /> },
  { path: 'admin-reports', element: <AdminReportsPage /> },
  { path: 'admin-flagged-reports', element: <AdminFlaggedReportsPage /> },
  { path: 'admin-categories', element: <AdminCategoriesPage /> },
  { path: 'admin-activity-log', element: <AdminActivityLogPage /> },
]

const dashboardPages = [
  {
    path: 'user-dashboard',
    title: 'User Dashboard',
    element: <UserDashboardPage />,
  },
  { path: 'my-claims', title: 'My Claims', element: <MyClaimsPage /> },
  { path: 'my-lost-items', title: 'My Lost Items', element: <MyLostItemsPage /> },
  { path: 'my-found-items', title: 'My Found Items', element: <MyFoundItemsPage /> },
  { path: 'my-reports/:itemId', title: 'My Report Details', element: <MyReportDetailsPage /> },
  { path: 'valuable-items', title: 'Valuable Items', element: <ValuableItemsPage /> },
  { path: 'potential-matches', title: 'Potential Matches', element: <PotentialMatchesPage /> },
  { path: 'messages', title: 'Messages', element: <MessagesPage /> },
  { path: 'settings', title: 'Profile Settings', element: <SettingsPage /> },
]

const router = createBrowserRouter([
  {
    path: '/',
    element: <PublicLayout />,
    children: [
      ...publicPages
        .filter(({ path }) => path !== 'report-item' && path !== 'report-found-item')
        .map(({ index, path, title, element }) => ({
          ...(index ? { index: true } : { path }),
          element: element || <PlaceholderPage title={title} />,
        })),
      {
        element: <RequireAuthenticatedUser />,
        children: [
          { path: 'report-item', element: <ReportLostItemPage /> },
          { path: 'report-found-item', element: <ReportFoundItemPage /> },
        ],
      },
    ],
  },
  {
    element: <RequireAuthenticatedUser />,
    children: [
      {
        element: <DashboardLayout />,
        children: dashboardPages.map(({ path, title, element }) => ({
          path,
          element:
            element ||
            (
              <main className="dashboard-main">
                <PlaceholderPage title={title} />
              </main>
            ),
        })),
      },
    ],
  },
  {
    element: <RequireAdministrator />,
    children: [
      {
        element: <AdminDashboardLayout />,
        children: adminPages.map(({ path, title, element }) => ({
          path,
          element:
            element ||
            (
              <main className="admin-dashboard-main">
                <PlaceholderPage title={title} />
              </main>
            ),
        })),
      },
    ],
  },
  {
    element: <RedirectAuthenticatedUser />,
    children: standalonePages.map(({ path, title, element }) => ({
      path: `/${path}`,
      element: element || <PlaceholderPage title={title} />,
    })),
  },
  ...recoveryPages.map(({ path, element }) => ({
    path: `/${path}`,
    element,
  })),
  {
    path: '*',
    element: <NotFoundPage />,
  },
])

export default router
