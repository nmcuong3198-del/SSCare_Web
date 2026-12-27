import authService from "@/features/auth/services/authService";
import { expertOnly } from "@/features/auth/services/expertAccess";
import { Navigate, Outlet, useLocation } from "react-router-dom";

import Header from "@/shared/components/layout/Header/Header";
import Footer from "@/shared/components/layout/Footer/Footer";

export default function MainLayout() {
    const location = useLocation();
    const dedicated = authService.isAuthenticated() && expertOnly(authService.getCurrentUser());
    if (dedicated && location.pathname === "/library") return <Navigate to="/experts?tab=articles" replace />;
    if (dedicated && !location.pathname.startsWith("/library/") && !["/experts", "/profile", "/settings", "/privacy-policy", "/terms-of-use"].includes(location.pathname)) {
        return <Navigate to="/experts" replace />;
    }
    const showFooter = !dedicated && ["/about", "/download", "/privacy-policy", "/terms-of-use"].includes(location.pathname);

    return (
        <>
            {!["/experts","/expert-admin"].includes(location.pathname) && <Header />}

            <main>
                <Outlet />
            </main>

            {showFooter && <Footer />}
        </>
    );
}
