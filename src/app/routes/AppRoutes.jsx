import { expertRoles } from "@/features/auth/services/expertAccess";
import Experts from "@/features/experts/Experts";
import Library from "@/features/library/Library";
import PscCampaigns from "@/features/psc/pages/PscCampaigns";
import ViolationReports from '@/features/reports/pages/ViolationReports';
import OperationalReport from '@/features/reports/pages/OperationalReport';
import { Route, Routes } from "react-router-dom";

import MainLayout from "@/app/layouts/MainLayout";
import ProtectedRoute from "@/features/auth/components/ProtectedRoute/ProtectedRoute";
import Login from "@/features/auth/pages/Login/Login";
import ForgotPassword from "@/features/auth/pages/ForgotPassword/ForgotPassword";
import Register from "@/features/auth/pages/Register/Register";
import AccountManagement from "@/features/accounts/pages/AccountManagement";
import Profile from "@/features/accounts/pages/Profile/Profile";
import Home from "@/features/landing/pages/Home";
import About from "@/features/landing/pages/About/About";
import DownloadPage from "@/features/landing/pages/Download/DownloadPage";
import PrivacyPolicy from "@/features/legal/pages/PrivacyPolicy";
import TermsOfUse from "@/features/legal/pages/TermsOfUse";
import NotificationEditor from "@/features/notifications/pages/NotificationEditor";
import NotificationList from "@/features/notifications/pages/NotificationList";
import PostEditor from "@/features/posts/pages/PostEditor";
import PostList from "@/features/posts/pages/PostList";

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />

      <Route element={<MainLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/library" element={<Library />} />
        <Route path="/library/:articleId" element={<Library />} />
        <Route path="/about" element={<About />} />
        <Route path="/download" element={<DownloadPage />} />
        <Route path="/privacy-policy" element={<PrivacyPolicy />} />
        <Route path="/terms-of-use" element={<TermsOfUse />} />

        <Route element={<ProtectedRoute roles={expertRoles} />}>
          <Route path="/experts" element={<Experts />} />
        </Route>
        <Route element={<ProtectedRoute />}>
          <Route path="/profile" element={<Profile />} />
          <Route path="/settings" element={<Profile />} />
        </Route>

        <Route element={<ProtectedRoute roles={["ADMIN", "CONTENT_EDITOR"]} />}>
          <Route path="/posts" element={<PostList />} />
          <Route path="/posts/new" element={<PostEditor />} />
          <Route path="/posts/:code" element={<PostEditor />} />
        </Route>

        <Route element={<ProtectedRoute roles={["ADMIN", "NOTIFICATION_MANAGER"]} />}>
          <Route path="/notifications" element={<NotificationList />} />
          <Route path="/notifications/new" element={<NotificationEditor />} />
          <Route path="/notifications/:code" element={<NotificationEditor />} />
        </Route>

        <Route element={<ProtectedRoute roles={["ADMIN","SUPER_ADMIN"]} />}>
          <Route path="/expert-admin" element={<Experts admin />} />
        </Route>
        <Route element={<ProtectedRoute roles={["ADMIN"]} />}>
          <Route path="/psc-campaigns" element={<PscCampaigns />} />
          <Route path="/violation-reports" element={<ViolationReports />} />
          <Route path="/report" element={<OperationalReport />} />
          <Route path="/accounts" element={<AccountManagement />} />
        </Route>
      </Route>
    </Routes>
  );
}
