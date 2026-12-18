import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import apiService from "../services/api";

// Branch filter for sales screens: shop owners only, and only when the
// shop actually has more than one branch. "" means all branches.
export default function useBranchFilter() {
  const { token, role } = useAuth();
  const isOwner = role === "shop_owner" || role === "superadmin";
  const [branches, setBranches] = useState([]);
  const [branchId, setBranchId] = useState("");

  useEffect(() => {
    if (!isOwner || !token) { setBranches([]); setBranchId(""); return; }
    let active = true;
    apiService.getBranches(token)
      .then((raw) => {
        if (!active) return;
        const source = Array.isArray(raw?.branches) ? raw.branches : Array.isArray(raw?.data) ? raw.data : Array.isArray(raw) ? raw : [];
        const list = source.filter((b) => b && b.id != null);
        setBranches(list);
        // Drop a selection that no longer exists (deleted/deactivated branch).
        setBranchId((cur) => (cur && list.some((b) => String(b.id) === String(cur)) ? cur : ""));
      })
      .catch(() => { if (active) setBranches([]); });
    return () => { active = false; };
  }, [token, isOwner]);

  const branchParam = useMemo(() => (branchId ? { branch_id: branchId } : {}), [branchId]);

  return {
    branches,
    branchId,
    setBranchId,
    showFilter: isOwner && branches.length > 1,
    branchParam,
  };
}
