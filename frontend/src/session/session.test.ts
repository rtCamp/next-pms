import { describe, expect, it, vi } from "vitest";
import { useSession } from "./session";
import type { AppData } from "./types";

const fake = vi.hoisted(() => ({
  calls: new Map<string, { data: unknown }>(),
}));

vi.mock("frappe-ui", async (importOriginal) => {
  const { reactive } = await import("vue");
  return {
    ...(await importOriginal<typeof import("frappe-ui")>()),
    useCall: ({ url }: { url: string }) => {
      const call = reactive({
        data: null as unknown,
        error: null,
        loading: false,
        fetch: async () => {},
        submit: async () => null,
      });
      fake.calls.set(url, call);
      return call;
    },
  };
});

const APP_URL = "/api/v2/method/next_pms.timesheet.api.app.get_data";
const APP_DATA: AppData = {
  roles: [],
  capabilities: {},
  currencies: [],
  has_business_unit: false,
  has_industry: false,
  has_reporting_manager: false,
  has_leave_half_field: false,
  can_generate_pm_reports: false,
  backdate_restricted_before: null,
};

describe("useSession optional-app flags", () => {
  const session = useSession();
  const setAppData = (data: AppData | null) => {
    fake.calls.get(APP_URL)!.data = data;
  };

  it("are false before get_data has answered", () => {
    setAppData(null);
    expect(session.hasReportingManager).toBe(false);
    expect(session.hasLeaveHalfField).toBe(false);
    expect(session.canGeneratePmReports).toBe(false);
  });

  it("are false when get_data says so", () => {
    setAppData(APP_DATA);
    expect(session.hasReportingManager).toBe(false);
    expect(session.hasLeaveHalfField).toBe(false);
    expect(session.canGeneratePmReports).toBe(false);
  });

  it("follow get_data's flags", () => {
    setAppData({
      ...APP_DATA,
      has_business_unit: true,
      has_reporting_manager: true,
      has_leave_half_field: true,
      can_generate_pm_reports: true,
    });
    expect(session.hasBusinessUnit).toBe(true);
    expect(session.hasReportingManager).toBe(true);
    expect(session.hasLeaveHalfField).toBe(true);
    expect(session.canGeneratePmReports).toBe(true);
  });
});
