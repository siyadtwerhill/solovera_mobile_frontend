const ACTION_LABELS = { view: "View", create: "Create", edit: "Edit", delete: "Delete", full_control: "Full control" };
const PERMISSION_VERBS = {
  view_all: "View all", approve: "Approve", manage: "Manage", display: "Display", revoke: "Revoke", correct: "Correct",
  request: "Request", close: "Close", open: "Open", audit: "View audit history for", process: "Process", full_control: "Full control of",
};
const SPECIAL = {
  "attendance.team.view": ["View team attendance", "Open attendance dashboards and daily views for the assigned branch."],
  "attendance.view_all": ["View all branches", "Remove the branch limit from attendance views."],
  "attendance.qr.manage": ["Manage QR settings", "Enable or disable QR attendance and review QR activity."],
  "attendance.qr.display": ["Display branch QR", "Show the QR code staff scan to clock in or out."],
  "attendance.qr.revoke": ["Revoke branch QR", "Invalidate the active QR code for a branch."],
  "attendance.manual.create": ["Record attendance manually", "Enter a clock-in or clock-out for a staff member."],
  "attendance.correct": ["Correct attendance times", "Change recorded times and keep the correction audit trail."],
  "attendance.report.view": ["View attendance reports", "Reserved for attendance reports."],
  "attendance.shift.view": ["View shifts", "See shift templates and staff assignments."],
  "attendance.shift.manage": ["Manage shifts", "Create templates and assign or remove shifts."],
  "attendance.leave.request": ["Request own leave", "View leave types and submit or cancel personal requests."],
  "attendance.leave.view": ["View team leave", "See leave requests and the branch leave overview."],
  "attendance.leave.approve": ["Review leave requests", "Create, approve, reject, or revoke staff leave."],
  "attendance.leave.types": ["Manage leave types", "Create and edit the shop's leave types."],
  "attendance.audit.view": ["View attendance audit log", "Review recorded attendance and leave changes."],
  "inventory.stocktakes.approve": ["Approve stock counts", "Apply count differences to inventory."],
  "inventory.activity.full_control": ["Full stock history control", "View and manage stock history."],
  "returns.process": ["Process returns and refunds", "Review a return and issue its refund."],
  "customers.audit": ["View customer ledger audit", "Reconcile customer balances and ledger entries."],
  "customers.collect_payments": ["Collect customer payments", "Record payments against customer balances."],
  "cash_registers.open": ["Open cash register", "Start a register session."],
  "cash_registers.close": ["Close cash register", "Close a register session and reconcile its balance."],
  "cash_registers.audit": ["View register audit log", "Review register actions and balance changes."],
  "override-fixed-price": ["Override fixed prices", "Use a price override where the sales flow permits it."],
  "negotiate-price": ["Negotiate prices", "Enter a negotiated POS price."],
  "approve-below-margin-sale": ["Approve below-margin sales", "Reserved for below-margin sale approval."],
  "manage-price-rules": ["Manage price rules", "Reserved for price-rule management."],
};
const titleCase = (s) => s.replace(/\b\w/g, (c) => c.toUpperCase());

export function permissionLabel(permission) {
  if (SPECIAL[permission.name]) return SPECIAL[permission.name][0];
  const parts = permission.name.split(/[.-]/);
  const feature = titleCase(parts.slice(0, -1).join(" "));
  const verb = PERMISSION_VERBS[parts.at(-1)];
  if (verb) return `${verb} ${feature}`.trim();
  const action = ACTION_LABELS[permission.action];
  return action ? `${action} ${feature}` : titleCase(permission.name.replace(/[.-]/g, " "));
}

export function permissionDescription(permission, featureName) {
  if (SPECIAL[permission.name]) return SPECIAL[permission.name][1];
  const last = permission.name.split(/[.-]/).at(-1);
  const verb = PERMISSION_VERBS[last] ?? ACTION_LABELS[permission.action]?.toLowerCase();
  if (verb) return `${verb.charAt(0).toUpperCase()}${verb.slice(1)} ${featureName.toLowerCase()}.`;
  return `Allows access to ${featureName.toLowerCase()}.`;
}
