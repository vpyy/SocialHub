import { Outlet, useNavigate, useLocation, Navigate } from "react-router-dom";
import Sidebar from "../components/common/Sidebar";
import Header from "../components/common/Header";
import MobileBottomNav from "../components/common/MobileBottomNav";
import BackgroundLayer from "../components/common/BackgroundLayer";
import { useAuth } from "../context/AuthContext";

export default function MainLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAuthenticated, isLoading } = useAuth();

  // Check if current route is Messages page
  const isMessagesPage = location.pathname === "/messages";

  if (isLoading) {
    return (
      <div className="w-full h-dvh flex items-center justify-center">
        <BackgroundLayer />
        <div className="w-8 h-8 border-4 border-emerald-300 dark:border-emerald-700 border-t-emerald-600 dark:border-t-emerald-400 rounded-full animate-spin" />
      </div>
    );
  }

  // Redirect to login if not authenticated
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="w-full h-dvh flex flex-col">
      <BackgroundLayer />

      {/* Mobile: header glass nổi; Desktop: hidden (Sidebar có search) */}
      <Header user={user} />

      {/* Main layout: Sidebar + Content */}
      <div className="flex-1 flex flex-col md:flex-row min-w-0 md:gap-0 md:p-3 md:ml-[calc(16rem+1.5rem)] md:mr-3 min-h-0 overflow-hidden">
        <Sidebar user={user} navigate={navigate} location={location} />

        {/* Main content region: single scrollable area */}
        <main
          className={`flex-1 min-w-0 ${isMessagesPage ? "h-full overflow-hidden" : "h-full overflow-y-auto"}`}
        >
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <MobileBottomNav user={user} />
    </div>
  );
}
