import type { FilterField } from "@/components/Filter";
import { hasProjectField } from "@/utils/boot";
import { BILLING_TYPE_OPTIONS } from "./constants";

const EQUALITY_OPERATORS = [
  { label: "Equals", value: "=" },
  { label: "Not Equals", value: "!=" },
];

const EMPLOYEE_LIST_METHOD =
  "next_pms.timesheet.api.employee.get_employee_list";

function linkField(
  name: string,
  label: string,
  link: FilterField["link"],
): FilterField {
  return { name, label, type: "link", link, operators: EQUALITY_OPERATORS };
}

function employeeField(
  name: string,
  label: string,
  args?: Record<string, unknown>,
): FilterField {
  return linkField(name, label, {
    doctype: "Employee",
    labelField: "employee_name",
    valueField: "user_id",
    customMethod: { method: EMPLOYEE_LIST_METHOD, args },
  });
}

const FILTER_FIELDS: FilterField[] = [
  linkField("name", "Project", {
    doctype: "Project",
    labelField: "project_name",
  }),
  employeeField("custom_project_manager", "Project Manager", {
    roles: ["Projects Manager"],
  }),
  linkField("custom_business_unit", "Business Unit", {
    doctype: "Business Unit",
  }),
  linkField("project_type", "Project Type", { doctype: "Project Type" }),
  {
    name: "custom_billing_type",
    label: "Billing type",
    type: "select",
    options: BILLING_TYPE_OPTIONS,
    operators: EQUALITY_OPERATORS,
  },
  linkField("custom_industry", "Industry", { doctype: "Industry Type" }),
  linkField("customer", "Customer", {
    doctype: "Customer",
    labelField: "customer_name",
  }),
  employeeField("custom_engineering_manager", "Engineering Manager"),
  employeeField("custom_account_manager_", "Account Manager"),
  linkField("custom_host", "Host", { doctype: "Host" }),
  // A child-table filter with != would still match projects that also have the value.
  {
    name: "delivery_accelerators",
    label: "Delivery Accelerator",
    type: "link",
    link: { doctype: "Delivery Accelerator" },
    operators: [{ label: "Equals", value: "=" }],
  },
  linkField("tag", "Tags", { doctype: "Tag" }),
];

/** Filter fields that come from other apps; offered only where the site has them. */
const OPTIONAL_FILTER_FIELDS = new Set([
  "custom_business_unit",
  "custom_industry",
  "custom_account_manager_",
]);

/** The Projects Filter's fields, without the optional ones this site lacks. */
export function projectFilterFields(
  hasField: (fieldname: string) => boolean = hasProjectField,
): FilterField[] {
  return FILTER_FIELDS.filter(
    (field) => !OPTIONAL_FILTER_FIELDS.has(field.name) || hasField(field.name),
  );
}
