import { ReactNode } from "react";

// ⚠️ AUTH TEMPORARILY DISABLED — /dashboard is open without signing in.
// To re-enable, restore the gate:
//   const { session, loading } = useAuth();
//   if (loading) return <spinner/>;
//   if (!session) return <Navigate to="/login" replace />;
const ProtectedRoute = ({ children }: { children: ReactNode }) => {
  return <>{children}</>;
};

export default ProtectedRoute;
