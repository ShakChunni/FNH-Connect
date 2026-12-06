/** HSI has its own ledger; its departments are not General filter choices. */
export function isGeneralCashDepartment(departmentName: string): boolean {
  return !/\b(?:hsi|infertility)\b/i.test(departmentName);
}

export function isGeneralAdmissionDepartment(departmentName: string): boolean {
  return isGeneralCashDepartment(departmentName) && departmentName.trim().toLowerCase() !== "pathology";
}
