import ReportsScreen from "../../src/features/reports/ReportsScreen";
import { useAuth } from "../../src/contexts/AuthContext";

export default function ReportsRoute() {
  const { token } = useAuth();
  return <ReportsScreen token={token} />;
}
