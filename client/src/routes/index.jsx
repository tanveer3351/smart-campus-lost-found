import { createBrowserRouter } from 'react-router-dom'
import NotFoundPage from '../components/common/NotFoundPage.jsx'
import PlaceholderPage from '../components/common/PlaceholderPage.jsx'
import PublicLayout from '../components/layout/PublicLayout.jsx'
import AboutUsPage from '../pages/public/AboutUsPage.jsx'
import FoundItemDetailsPage from '../pages/public/FoundItemDetailsPage.jsx'
import FoundItemsPage from '../pages/public/FoundItemsPage.jsx'
import HomePage from '../pages/public/HomePage.jsx'
import LostItemDetailsPage from '../pages/public/LostItemDetailsPage.jsx'
import LostItemsPage from '../pages/public/LostItemsPage.jsx'
import ReportFoundItemPage from '../pages/public/ReportFoundItemPage.jsx'
import ReportLostItemPage from '../pages/public/ReportLostItemPage.jsx'
import LoginPage from '../pages/auth/LoginPage.jsx'
import RegisterPage from '../pages/auth/RegisterPage.jsx'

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
  { path: 'user-dashboard', title: 'User Dashboard' },
  { path: 'my-lost-items', title: 'My Lost Items' },
  { path: 'my-found-items', title: 'My Found Items' },
  { path: 'my-claims', title: 'My Claims' },
  { path: 'potential-matches', title: 'Potential Matches' },
  { path: 'messages', title: 'Messages' },
  { path: 'settings', title: 'Profile Settings' },
  { path: 'valuable-items', title: 'Valuable Items' },
  { path: 'admin-dashboard', title: 'Admin Dashboard' },
  { path: 'admin-reports', title: 'Admin Reports' },
  { path: 'admin-flagged-reports', title: 'Flagged Review' },
  { path: 'admin-categories', title: 'Categories' },
  { path: 'admin-activity-log', title: 'Activity Log' },
]

const router = createBrowserRouter([
  {
    path: '/',
    element: <PublicLayout />,
    children: publicPages.map(({ index, path, title, element }) => ({
      ...(index ? { index: true } : { path }),
      element: element || <PlaceholderPage title={title} />,
    })),
  },
  ...standalonePages.map(({ path, title, element }) => ({
    path: `/${path}`,
    element: element || <PlaceholderPage title={title} />,
  })),
  {
    path: '*',
    element: <NotFoundPage />,
  },
])

export default router
