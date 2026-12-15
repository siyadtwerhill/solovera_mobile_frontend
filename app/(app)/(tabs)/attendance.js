import { Redirect } from "expo-router";
import { useAuth } from "../../../src/contexts/AuthContext";
import { usePermissions } from "../../../src/hooks/usePermissions";
import { MyAttendanceScreen } from "../../../src/features/attendance/MyAttendanceScreen";

export default function AttendanceTab() {
  const { role, user } = useAuth();
  const { can } = usePermissions();
  const staff = role === "staff" || role === "branch_head" || Boolean(user?.is_branch_head);
  if (staff) return <MyAttendanceScreen />;
  if (can("attendance.team.view") || can("attendance.view")) return <Redirect href="/(app)/attendance/team" />;
  return <MyAttendanceScreen />;
}
