import { useEffect, useState } from "react";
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
        const list = (Array.isArray(raw?.branches) ? raw.branches : Array.isArray(raw) ? raw : [])
          .filter((b) => b && b.id != null);
        setBranches(list);
      })
      .catch(() => { if (active) setBranches([]); });
    return () => { active = false; };
  }, [token, isOwner]);

  return {
    branches,
    branchId,
    setBranchId,
    showFilter: isOwner && branches.length > 1,
    branchParam: branchId ? { branch_id: branchId } : {},
  };
}
