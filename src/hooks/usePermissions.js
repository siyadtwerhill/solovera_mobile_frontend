import { useCallback, useMemo } from "react";
import { useAuth } from "../contexts/AuthContext";

// Mirrors Laravel's can.perm middleware: owners and superadmins are unrestricted;
// staff use the permission list returned in the authenticated user payload.
// Plan modules come from shop_owner.plan.modules (or staff.shop_owner.plan.modules)
// which the login/me endpoints eager-load, so hasModule() reflects the shop's
// subscription without an extra request.
export function usePermissions() {
  const { user, role } = useAuth();

  const can = useCallback((permission) => {
    if (!permission) return true;
    if (role === "shop_owner" || role === "superadmin") return true;
    const granted = Array.isArray(user?.permissions) ? user.permissions : [];
    return String(permission).split("|").some((name) => granted.includes(name));
  }, [role, user]);

  const shop = user?.shop_owner ?? user?.staff?.shop_owner ?? null;
  const plan = shop?.plan ?? null;

  // null = unknown (no shop context, or modules weren't in the payload) → don't lock.
  // A Set = we know the plan's modules; anything absent is locked.
  const moduleSlugs = useMemo(() => {
    if (!shop) return null;
    if (plan == null) return new Set();
    if (!Array.isArray(plan.modules)) return null;
    return new Set(plan.modules.map((m) => m?.slug).filter(Boolean));
  }, [shop, plan]);

  const hasModule = useCallback((slug) => {
    if (!slug) return true;
    if (!moduleSlugs) return true;
    return moduleSlugs.has(slug);
  }, [moduleSlugs]);

  return useMemo(() => ({
    can,
    isOwner: role === "shop_owner",
    isBranchHead: Boolean(user?.is_branch_head),
    features: user?.features ?? {},
    plan,
    planName: plan?.name ?? null,
    hasModule,
  }), [can, role, user, plan, hasModule]);
}
