const API_BASE_URL = (process.env.EXPO_PUBLIC_API_BASE_URL || "http://10.0.2.2:8000/api").replace(/\/$/, "");
const API_V1_BASE_URL = `${API_BASE_URL}/v1`;
const REQUEST_TIMEOUT_MS = 15000;
const queryString = (params = {}) => {
  const values = Object.fromEntries(Object.entries(params).filter(([, value]) => value !== "" && value != null));
  const query = new URLSearchParams(values).toString();
  return query ? `?${query}` : "";
};
const normalizeProductStock = (data) => {
  const alias = (product) => product && product.available_stock != null
    ? { ...product, current_stock: product.available_stock }
    : product;
  if (data?.product) return { ...data, product: alias(data.product) };
  return alias(data);
};

async function request(url, { method = "GET", body, token } = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const isForm = typeof FormData !== "undefined" && body instanceof FormData;
    const response = await fetch(url, {
      method,
      headers: {
        Accept: "application/json",
        ...(body !== undefined && !isForm ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
      signal: controller.signal,
    });

    const data = response.status === 204 ? null : await response.json().catch(() => null);
    if (!response.ok) {
      const error = new Error(data?.message || "Request failed. Please try again.");
      error.status = response.status;
      error.errors = data?.errors;
      error.code = data?.code;
      throw error;
    }
    return data;
  } catch (cause) {
    if (cause.status) throw cause;
    const timedOut = cause.name === "AbortError";
    const error = new Error(timedOut
      ? "The server didn't respond within 15 seconds. Check the phone's Wi-Fi, API address, and Windows Firewall access to port 8000."
      : "Can't reach the server. Check that the phone and PC share Wi-Fi, the API address uses the PC's Wi-Fi IP, and Windows Firewall allows port 8000.");
    error.status = 0;
    error.code = timedOut ? "REQUEST_TIMEOUT" : "NETWORK_ERROR";
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

const apiService = {
  login: (email, password) => request(`${API_BASE_URL}/login`, { method: "POST", body: { email, password } }),
  shopOwnerRegister: (owner_name, shop_name, email, password) => request(`${API_BASE_URL}/shop-owner/register`, {
    method: "POST", body: { owner_name, shop_name, email, password },
  }),
  getUser: (token) => request(`${API_V1_BASE_URL}/user`, { token }),
  updateProfile: (token, formData) => request(`${API_V1_BASE_URL}/profile`, { method: "POST", token, body: formData }),
  getDashboard: (token, params = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(`${API_V1_BASE_URL}/dashboard${query ? `?${query}` : ""}`, { token });
  },
  getBranches: (token, params = {}) => request(`${API_V1_BASE_URL}/branches${queryString(params)}`, { token }),
  addBranch: (token, body) => request(`${API_V1_BASE_URL}/branches`, { method: "POST", token, body }),
  updateBranch: (token, id, body) => request(`${API_V1_BASE_URL}/branches/${id}`, { method: "PUT", token, body }),
  deleteBranch: (token, id) => request(`${API_V1_BASE_URL}/branches/${id}`, { method: "DELETE", token }),
  getEmployees: (token, params = {}) => request(`${API_V1_BASE_URL}/employees${queryString(params)}`, { token }),
  addEmployee: (token, body) => request(`${API_V1_BASE_URL}/employees`, { method: "POST", token, body }),
  updateEmployee: (token, id, body) => request(`${API_V1_BASE_URL}/employees/${id}`, { method: "PUT", token, body }),
  deleteEmployee: (token, id) => request(`${API_V1_BASE_URL}/employees/${id}`, { method: "DELETE", token }),
  getRoles: (token) => request(`${API_V1_BASE_URL}/roles`, { token }),
  getRoleMatrix: (token, id) => request(`${API_V1_BASE_URL}/roles/${id}/matrix`, { token }),
  createRole: (token, body) => request(`${API_V1_BASE_URL}/roles`, { method: "POST", token, body }),
  updateRolePermissions: (token, id, permission_ids) => request(`${API_V1_BASE_URL}/roles/${id}/permissions`, { method: "PUT", token, body: { permission_ids } }),
  deleteRole: (token, id) => request(`${API_V1_BASE_URL}/roles/${id}`, { method: "DELETE", token }),
  getProducts: (token, params = {}) => request(`${API_V1_BASE_URL}/products${queryString(params)}`, { token }),
  getStocktakes: (token, params = {}) => request(`${API_V1_BASE_URL}/stocktakes${queryString(params)}`, { token }),
  getStocktake: (token, id) => request(`${API_V1_BASE_URL}/stocktakes/${id}`, { token }),
  createStocktake: (token, body) => request(`${API_V1_BASE_URL}/stocktakes`, { method: "POST", token, body }),
  saveStocktakeCounts: (token, id, counts) => request(`${API_V1_BASE_URL}/stocktakes/${id}/counts`, { method: "PUT", token, body: { counts } }),
  approveStocktake: (token, id) => request(`${API_V1_BASE_URL}/stocktakes/${id}/approve`, { method: "POST", token }),
  cancelStocktake: (token, id) => request(`${API_V1_BASE_URL}/stocktakes/${id}/cancel`, { method: "POST", token }),
  createStockAdjustment: (token, productId, body) => request(`${API_V1_BASE_URL}/products/${productId}/movements`, { method: "POST", token, body }),
  getStockActivity: (token, params = {}) => request(`${API_V1_BASE_URL}/stock-activity${queryString(params)}`, { token }),
  getReportCatalog: (token) => request(`${API_V1_BASE_URL}/reports/catalog`, { token }),
  getReport: (token, slug, params = {}) => request(`${API_V1_BASE_URL}/reports/${encodeURIComponent(slug)}${queryString(params)}`, { token }),
  getReportExportUrl: (slug, params = {}) => `${API_V1_BASE_URL}/reports/${encodeURIComponent(slug)}/export${queryString(params)}`,
  getWarehouses: (token) => request(`${API_V1_BASE_URL}/warehouses`, { token }),
  getWarehouseStocks: (token, id, params = {}) => request(`${API_V1_BASE_URL}/warehouses/${id}/stocks${queryString(params)}`, { token }),
  getWarehouseMovements: (token, id, params = {}) => request(`${API_V1_BASE_URL}/warehouses/${id}/movements${queryString(params)}`, { token }),
  createWarehouse: (token, body) => request(`${API_V1_BASE_URL}/warehouses`, { method: "POST", token, body }),
  updateWarehouse: (token, id, body) => request(`${API_V1_BASE_URL}/warehouses/${id}`, { method: "PUT", token, body }),
  deleteWarehouse: (token, id) => request(`${API_V1_BASE_URL}/warehouses/${id}`, { method: "DELETE", token }),
  getSuppliers: (token, params = {}) => request(`${API_V1_BASE_URL}/suppliers${queryString(params)}`, { token }),
  createSupplier: (token, body) => request(`${API_V1_BASE_URL}/suppliers`, { method: "POST", token, body }),
  updateSupplier: (token, id, body) => request(`${API_V1_BASE_URL}/suppliers/${id}`, { method: "PUT", token, body }),
  deleteSupplier: (token, id) => request(`${API_V1_BASE_URL}/suppliers/${id}`, { method: "DELETE", token }),
  getPurchases: (token, params = {}) => request(`${API_V1_BASE_URL}/purchases${queryString(params)}`, { token }),
  createPurchase: (token, body) => request(`${API_V1_BASE_URL}/purchases`, { method: "POST", token, body }),
  receivePurchase: (token, id) => request(`${API_V1_BASE_URL}/purchases/${id}/receive`, { method: "POST", token }),
  deletePurchase: (token, id) => request(`${API_V1_BASE_URL}/purchases/${id}`, { method: "DELETE", token }),
  getStockTransfers: (token, params = {}) => request(`${API_V1_BASE_URL}/stock-transfers${queryString(params)}`, { token }),
  createStockTransfer: (token, body) => request(`${API_V1_BASE_URL}/stock-transfers`, { method: "POST", token, body }),
  dispatchStockTransfer: (token, id) => request(`${API_V1_BASE_URL}/stock-transfers/${id}/dispatch`, { method: "POST", token }),
  receiveStockTransfer: (token, id) => request(`${API_V1_BASE_URL}/stock-transfers/${id}/receive`, { method: "POST", token }),
  cancelStockTransfer: (token, id) => request(`${API_V1_BASE_URL}/stock-transfers/${id}/cancel`, { method: "POST", token }),
  getProduct: async (token, id, params = {}) => normalizeProductStock(await request(`${API_V1_BASE_URL}/products/${id}${queryString(params)}`, { token })),
  getProductActivity: (token, id, page = 1) => request(`${API_V1_BASE_URL}/products/${id}/activity${queryString({ page })}`, { token }),
  getMovements: (token, productId, branchId) => request(`${API_V1_BASE_URL}/products/${productId}/movements${queryString({ branch_id: branchId })}`, { token }),
  addMovement: (token, productId, body) => request(`${API_V1_BASE_URL}/products/${productId}/movements`, { method: "POST", token, body }),
  createProduct: (token, body) => request(`${API_V1_BASE_URL}/products`, { method: "POST", token, body }),
  createBundleProduct: (token, body) => request(`${API_V1_BASE_URL}/products/bundles`, { method: "POST", token, body }),
  updateProduct: (token, id, body) => request(`${API_V1_BASE_URL}/products/${id}`, { method: "PATCH", token, body }),
  deleteProduct: (token, id) => request(`${API_V1_BASE_URL}/products/${id}`, { method: "DELETE", token }),
  restoreProduct: (token, id) => request(`${API_V1_BASE_URL}/products/${id}/restore`, { method: "POST", token }),
  getVariants: (token, productId, branchId) => request(`${API_V1_BASE_URL}/products/${productId}/variants${queryString({ branch_id: branchId })}`, { token }),
  createVariants: (token, productId, variants, branchId) => request(`${API_V1_BASE_URL}/products/${productId}/variants/bulk`, { method: "POST", token, body: { variants, skip_existing: false, ...(branchId ? { branch_id: branchId } : {}) } }),
  updateVariant: (token, productId, variantId, body) => request(`${API_V1_BASE_URL}/products/${productId}/variants/${variantId}`, { method: "PUT", token, body }),
  deleteVariant: (token, productId, variantId) => request(`${API_V1_BASE_URL}/products/${productId}/variants/${variantId}`, { method: "DELETE", token }),
  getProductUnits: (token, productId) => request(`${API_V1_BASE_URL}/products/${productId}/units`, { token }),
  createProductUnit: (token, productId, body) => request(`${API_V1_BASE_URL}/products/${productId}/units`, { method: "POST", token, body }),
  updateProductUnit: (token, productId, unitId, body) => request(`${API_V1_BASE_URL}/products/${productId}/units/${unitId}`, { method: "PUT", token, body }),
  deleteProductUnit: (token, productId, unitId) => request(`${API_V1_BASE_URL}/products/${productId}/units/${unitId}`, { method: "DELETE", token }),
  updateBundle: (token, productId, body) => request(`${API_V1_BASE_URL}/products/${productId}/bundle`, { method: "PUT", token, body }),
  getBrands: (token) => request(`${API_V1_BASE_URL}/brands`, { token }),
  createBrand: (token, body) => request(`${API_V1_BASE_URL}/brands`, { method: "POST", token, body }),
  updateBrand: (token, id, body) => request(`${API_V1_BASE_URL}/brands/${id}`, { method: "PUT", token, body }),
  deleteBrand: (token, id) => request(`${API_V1_BASE_URL}/brands/${id}`, { method: "DELETE", token }),
  getCategories: (token) => request(`${API_V1_BASE_URL}/categories`, { token }),
  getUnits: (token) => request(`${API_V1_BASE_URL}/units`, { token }),
  createUnit: (token, body) => request(`${API_V1_BASE_URL}/units`, { method: "POST", token, body }),
  updateUnit: (token, id, body) => request(`${API_V1_BASE_URL}/units/${id}`, { method: "PUT", token, body }),
  deleteUnit: (token, id) => request(`${API_V1_BASE_URL}/units/${id}`, { method: "DELETE", token }),
  getBundles: (token) => request(`${API_V1_BASE_URL}/bundles`, { token }),
  getProductBundle: (token, productId) => request(`${API_V1_BASE_URL}/products/${productId}/bundle`, { token }),
  deleteProductBundle: (token, productId) => request(`${API_V1_BASE_URL}/products/${productId}/bundle`, { method: "DELETE", token }),
  getBlueprints: (token) => request(`${API_V1_BASE_URL}/blueprints`, { token }),
  getBlueprintPresets: (token) => request(`${API_V1_BASE_URL}/blueprints/presets`, { token }),
  getBlueprintForm: (token, id) => request(`${API_V1_BASE_URL}/blueprints/${id}/form`, { token }),
  createBlueprint: (token, body) => request(`${API_V1_BASE_URL}/blueprints`, { method: "POST", token, body }),
  updateBlueprint: (token, id, body) => request(`${API_V1_BASE_URL}/blueprints/${id}`, { method: "PUT", token, body }),
  deleteBlueprint: (token, id) => request(`${API_V1_BASE_URL}/blueprints/${id}`, { method: "DELETE", token }),
  duplicateBlueprint: (token, id) => request(`${API_V1_BASE_URL}/blueprints/${id}/duplicate`, { method: "POST", token }),
  lookupBarcode: (token, barcode, branchId) => request(`${API_V1_BASE_URL}/products/lookup-barcode`, {
    method: "POST", token, body: { barcode, ...(branchId ? { branch_id: branchId } : {}) },
  }),
  getPosWorkflows: (token, branchId) => request(`${API_V1_BASE_URL}/pos/workflows${queryString({ branch_id: branchId })}`, { token }),
  getSalesWorkflows: (token) => request(`${API_V1_BASE_URL}/sales-workflows`, { token }),
  createSalesWorkflow: (token, body) => request(`${API_V1_BASE_URL}/sales-workflows`, { method: "POST", token, body }),
  updateSalesWorkflow: (token, id, body) => request(`${API_V1_BASE_URL}/sales-workflows/${id}`, { method: "PUT", token, body }),
  deleteSalesWorkflow: (token, id) => request(`${API_V1_BASE_URL}/sales-workflows/${id}`, { method: "DELETE", token }),
  getCustomers: (token, params = {}) => request(`${API_V1_BASE_URL}/customers${queryString(params)}`, { token }),
  getCustomer: (token, id) => request(`${API_V1_BASE_URL}/customers/${id}`, { token }),
  createCustomer: (token, body) => request(`${API_V1_BASE_URL}/customers`, { method: "POST", token, body }),
  updateCustomer: (token, id, body) => request(`${API_V1_BASE_URL}/customers/${id}`, { method: "PUT", token, body }),
  deleteCustomer: (token, id) => request(`${API_V1_BASE_URL}/customers/${id}`, { method: "DELETE", token }),
  getCustomerLedger: (token, id, page = 1) => request(`${API_V1_BASE_URL}/customers/${id}/ledger${queryString({ page })}`, { token }),
  receiveCustomerPayment: (token, id, body) => request(`${API_V1_BASE_URL}/customers/${id}/payments`, { method: "POST", token, body }),
  getExpenses: (token, params = {}) => request(`${API_V1_BASE_URL}/expenses${queryString(params)}`, { token }),
  getExpenseSummary: (token, params = {}) => request(`${API_V1_BASE_URL}/expenses/summary${queryString(params)}`, { token }),
  getExpenseCategories: (token) => request(`${API_V1_BASE_URL}/expense-categories`, { token }),
  createExpenseCategory: (token, body) => request(`${API_V1_BASE_URL}/expense-categories`, { method: "POST", token, body }),
  createExpense: (token, body) => request(`${API_V1_BASE_URL}/expenses`, { method: "POST", token, body }),
  updateExpense: (token, id, body) => request(`${API_V1_BASE_URL}/expenses/${id}`, { method: "POST", token, body }),
  voidExpense: (token, id, reason) => request(`${API_V1_BASE_URL}/expenses/${id}/void`, { method: "POST", token, body: { reason } }),
  getExpenseBudgets: (token, params = {}) => request(`${API_V1_BASE_URL}/expense-budgets${queryString(params)}`, { token }),
  createExpenseBudget: (token, body) => request(`${API_V1_BASE_URL}/expense-budgets`, { method: "POST", token, body }),
  updateExpenseBudget: (token, id, body) => request(`${API_V1_BASE_URL}/expense-budgets/${id}`, { method: "POST", token, body }),
  settleExpenseBudget: (token, id) => request(`${API_V1_BASE_URL}/expense-budgets/${id}/settle`, { method: "POST", token }),
  cancelExpenseBudget: (token, id) => request(`${API_V1_BASE_URL}/expense-budgets/${id}`, { method: "DELETE", token }),
  getBankAccounts: (token, params = {}) => request(`${API_V1_BASE_URL}/bank-accounts${queryString(params)}`, { token }),
  getCashRegisters: (token, params = {}) => request(`${API_V1_BASE_URL}/cash-registers${queryString(params)}`, { token }),
  createCashRegister: (token, body) => request(`${API_V1_BASE_URL}/cash-registers`, { method: "POST", token, body }),
  getCashRegister: (token, id) => request(`${API_V1_BASE_URL}/cash-registers/${id}`, { token }),
  openCashRegister: (token, id, opening_balance) => request(`${API_V1_BASE_URL}/cash-registers/${id}/open`, { method: "POST", token, body: { opening_balance } }),
  closeCashRegister: (token, id, body) => request(`${API_V1_BASE_URL}/cash-registers/${id}/close`, { method: "POST", token, body }),
  getCashRegisterTransactions: (token, id) => request(`${API_V1_BASE_URL}/cash-registers/${id}/transactions`, { token }),
  addCashRegisterTransaction: (token, id, body) => request(`${API_V1_BASE_URL}/cash-registers/${id}/transactions`, { method: "POST", token, body }),
  getCashRegisterAudit: (token, params = {}) => request(`${API_V1_BASE_URL}/cash-registers/audit-log${queryString(params)}`, { token }),
  quotePrice: (token, body) => request(`${API_V1_BASE_URL}/pos/price-quote`, { method: "POST", token, body }),
  completeSale: (token, body) => request(`${API_V1_BASE_URL}/pos/sales`, { method: "POST", token, body }),
  getSalesOverview: (token, params = {}) => request(`${API_V1_BASE_URL}/sales/overview${queryString(params)}`, { token }),
  getSales: (token, params = {}) => request(`${API_V1_BASE_URL}/sales${queryString(params)}`, { token }),
  getSale: (token, id) => request(`${API_V1_BASE_URL}/sales/${id}`, { token }),
  voidSale: (token, id, reason) => request(`${API_V1_BASE_URL}/sales/${id}/void`, { method: "POST", token, body: { reason } }),
  getReceipts: (token, params = {}) => request(`${API_V1_BASE_URL}/receipts${queryString(params)}`, { token }),
  getReceipt: (token, id) => request(`${API_V1_BASE_URL}/receipts/${id}`, { token }),
  logReceiptPrint: (token, id, action = "print") => request(`${API_V1_BASE_URL}/receipts/${id}/print-log`, { method: "POST", token, body: { action } }),
  getReturns: (token, params = {}) => request(`${API_V1_BASE_URL}/returns${queryString(params)}`, { token }),
  getReturn: (token, id) => request(`${API_V1_BASE_URL}/returns/${id}`, { token }),
  createReturn: (token, body) => request(`${API_V1_BASE_URL}/returns`, { method: "POST", token, body }),
  updateReturn: (token, id, body) => request(`${API_V1_BASE_URL}/returns/${id}`, { method: "PUT", token, body }),
  deleteReturn: (token, id) => request(`${API_V1_BASE_URL}/returns/${id}`, { method: "DELETE", token }),
  getRefunds: (token, returnId) => request(`${API_V1_BASE_URL}/returns/${returnId}/refunds`, { token }),
  getRefundPreview: (token, returnId) => request(`${API_V1_BASE_URL}/returns/${returnId}/refunds/preview`, { token }),
  processRefund: (token, returnId, body) => request(`${API_V1_BASE_URL}/returns/${returnId}/refunds`, { method: "POST", token, body }),
  // Attendance: self-service
  getAttendanceMe: (token) => request(`${API_V1_BASE_URL}/attendance/me`, { token }),
  getAttendanceHistory: (token, params = {}) => request(`${API_V1_BASE_URL}/attendance/me/history${queryString(params)}`, { token }),
  getMyShifts: (token) => request(`${API_V1_BASE_URL}/attendance/shifts/my`, { token }),
  validateAttendanceQr: (token, qrToken) => request(`${API_V1_BASE_URL}/attendance/qr/validate`, { method: "POST", token, body: { token: qrToken } }),
  recordAttendanceQr: (token, body) => request(`${API_V1_BASE_URL}/attendance/qr/record`, { method: "POST", token, body }),
  // Attendance: manager
  getAttendanceDashboard: (token, params = {}) => request(`${API_V1_BASE_URL}/attendance/dashboard${queryString(params)}`, { token }),
  getAttendanceDaily: (token, params = {}) => request(`${API_V1_BASE_URL}/attendance/daily${queryString(params)}`, { token }),
  getAttendanceAudit: (token, params = {}) => request(`${API_V1_BASE_URL}/attendance/audit${queryString(params)}`, { token }),
  createManualAttendance: (token, body) => request(`${API_V1_BASE_URL}/attendance/manual`, { method: "POST", token, body }),
  getAttendanceSession: (token, id) => request(`${API_V1_BASE_URL}/attendance/sessions/${id}`, { token }),
  getAttendanceSessionHistory: (token, id) => request(`${API_V1_BASE_URL}/attendance/sessions/${id}/history`, { token }),
  correctAttendanceEvent: (token, eventId, body) => request(`${API_V1_BASE_URL}/attendance/events/${eventId}/corrections`, { method: "POST", token, body }),
  // Attendance: QR management
  getQrSettings: (token) => request(`${API_V1_BASE_URL}/attendance/qr/settings`, { token }),
  updateQrSettings: (token, body) => request(`${API_V1_BASE_URL}/attendance/qr/settings`, { method: "PUT", token, body }),
  getQrBranches: (token) => request(`${API_V1_BASE_URL}/attendance/qr/branches`, { token }),
  getQrDisplay: (token, branchId) => request(`${API_V1_BASE_URL}/attendance/qr/branches/${branchId}/display`, { token }),
  revokeQr: (token, branchId) => request(`${API_V1_BASE_URL}/attendance/qr/branches/${branchId}/revoke`, { method: "POST", token }),
  getQrActivity: (token, params = {}) => request(`${API_V1_BASE_URL}/attendance/qr/activity${queryString(params)}`, { token }),
  // Attendance: shifts
  getShiftTemplates: (token) => request(`${API_V1_BASE_URL}/attendance/shifts/templates`, { token }),
  createShiftTemplate: (token, body) => request(`${API_V1_BASE_URL}/attendance/shifts/templates`, { method: "POST", token, body }),
  updateShiftTemplate: (token, id, body) => request(`${API_V1_BASE_URL}/attendance/shifts/templates/${id}`, { method: "PUT", token, body }),
  getShiftAssignments: (token, params = {}) => request(`${API_V1_BASE_URL}/attendance/shifts/assignments${queryString(params)}`, { token }),
  assignShifts: (token, body) => request(`${API_V1_BASE_URL}/attendance/shifts/assignments`, { method: "POST", token, body }),
  deleteShiftAssignment: (token, id) => request(`${API_V1_BASE_URL}/attendance/shifts/assignments/${id}`, { method: "DELETE", token }),
  // Leave
  getLeaveTypes: (token) => request(`${API_V1_BASE_URL}/attendance/leave/types`, { token }),
  createLeaveType: (token, body) => request(`${API_V1_BASE_URL}/attendance/leave/types`, { method: "POST", token, body }),
  updateLeaveType: (token, id, body) => request(`${API_V1_BASE_URL}/attendance/leave/types/${id}`, { method: "PUT", token, body }),
  getMyLeave: (token) => request(`${API_V1_BASE_URL}/attendance/leave/my`, { token }),
  createLeaveRequest: (token, body) => request(`${API_V1_BASE_URL}/attendance/leave/requests`, { method: "POST", token, body }),
  createLeaveForStaff: (token, body) => request(`${API_V1_BASE_URL}/attendance/leave/requests/for-staff`, { method: "POST", token, body }),
  cancelLeaveRequest: (token, id) => request(`${API_V1_BASE_URL}/attendance/leave/requests/${id}/cancel`, { method: "POST", token }),
  getLeaveRequests: (token, params = {}) => request(`${API_V1_BASE_URL}/attendance/leave/requests${queryString(params)}`, { token }),
  decideLeaveRequest: (token, id, body) => request(`${API_V1_BASE_URL}/attendance/leave/requests/${id}/decision`, { method: "POST", token, body }),
  revokeLeaveRequest: (token, id, body) => request(`${API_V1_BASE_URL}/attendance/leave/requests/${id}/revoke`, { method: "POST", token, body }),
  // Bank accounts
  storeBankAccount: (token, body) => request(`${API_V1_BASE_URL}/bank-accounts`, { method: "POST", token, body }),
  updateBankAccount: (token, id, body) => request(`${API_V1_BASE_URL}/bank-accounts/${id}`, { method: "PUT", token, body }),
  getBankAccountTransactions: (token, id, params = {}) => request(`${API_V1_BASE_URL}/bank-accounts/${id}/transactions${queryString(params)}`, { token }),
  getBankAuditLog: (token, params = {}) => request(`${API_V1_BASE_URL}/bank-accounts/audit-log${queryString(params)}`, { token }),
  getBankIntegrity: (token) => request(`${API_V1_BASE_URL}/bank-accounts/integrity`, { token }),
  // Subscription and billing
  getSubscription: (token) => request(`${API_V1_BASE_URL}/subscription`, { token }),
  getSubscriptionPayments: (token, page = 1) => request(`${API_V1_BASE_URL}/subscription/payments${queryString({ page })}`, { token }),
  initiateSubscription: (token, plan_id, method) => request(`${API_V1_BASE_URL}/subscription/initiate`, { method: "POST", token, body: { plan_id, method } }),
  scheduleDowngrade: (token, plan_id) => request(`${API_V1_BASE_URL}/subscription/downgrade`, { method: "POST", token, body: { plan_id } }),
  uploadPaymentProof: (token, id, file) => {
    const body = new FormData();
    body.append("proof", file);
    return request(`${API_V1_BASE_URL}/subscription/payments/${id}/proof`, { method: "POST", token, body });
  },
  // Shop settings
  getShopSettings: (token) => request(`${API_V1_BASE_URL}/settings`, { token }),
  updateFeatureSettings: (token, features) => request(`${API_V1_BASE_URL}/settings/features`, { method: "PUT", token, body: features }),
  logout: (token) => request(`${API_V1_BASE_URL}/logout`, { method: "POST", token }),
  authed: (token, path, options = {}) => request(`${API_V1_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`, { ...options, token }),
};

export { API_BASE_URL, API_V1_BASE_URL };
export default apiService;
