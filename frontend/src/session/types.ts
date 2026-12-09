import type { Capabilities } from "./capabilities";

/** A Frappe role name, e.g. `"Projects Manager"`. */
export type Role = string;

export type WorkingFrequency = "Per Day" | "Per Week";

/** Response of `next_pms.timesheet.api.app.get_data`. */
export interface AppData {
  roles: Role[];
  capabilities: Capabilities;
  currencies: string[];
  has_business_unit: boolean;
  has_industry: boolean;
  /** Whether Employee has `custom_reporting_manager` (from another app). */
  has_reporting_manager?: boolean;
  /** Whether Leave Application has `custom_first_halfsecond_half` (from another app). */
  has_leave_half_field?: boolean;
  /** Whether the Slack app and the PM report LLM settings are present. */
  can_generate_pm_reports?: boolean;
  /** Earliest date the user may still log their own time for; `null` without an employee record. */
  backdate_restricted_before: string | null;
}

/** Response of `next_pms.timesheet.api.employee.get_data`. */
export interface EmployeeData {
  /** `null` when the user has no linked Employee record. */
  employee: string | null;
  employee_name: string | null;
  employee_working_detail: {
    working_hour: number;
    working_frequency: WorkingFrequency;
  };
  /** Employee ID of the reporting manager. */
  employee_report_to: string | null;
}
