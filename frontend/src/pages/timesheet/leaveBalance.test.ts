import { describe, expect, it } from "vitest";
import { leaveBalanceRows, type LeaveAllocation } from "./leaveBalance";

function allocation(values: Partial<LeaveAllocation>): LeaveAllocation {
  return {
    total_leaves: 0,
    expired_leaves: 0,
    leaves_taken: 0,
    leaves_pending_approval: 0,
    remaining_leaves: 0,
    ...values,
  };
}

describe("leaveBalanceRows", () => {
  it("subtracts used and pending leaves from the allocation", () => {
    expect(
      leaveBalanceRows({
        "Casual Leave": allocation({
          total_leaves: 12,
          leaves_taken: 5,
          leaves_pending_approval: 1,
          remaining_leaves: 7,
        }),
      }),
    ).toEqual([
      {
        leaveType: "Casual Leave",
        allocated: 12,
        used: 5,
        pendingApproval: 1,
        available: 6,
      },
    ]);
  });

  it("leaves expired leaves out of the available balance", () => {
    const [row] = leaveBalanceRows({
      "Privilege Leave": allocation({
        total_leaves: 15,
        expired_leaves: 4,
        leaves_taken: 3,
        leaves_pending_approval: 2,
        remaining_leaves: 8,
      }),
    });
    expect(row.available).toBe(6);
  });

  it("rounds away floating point noise from half days", () => {
    const [row] = leaveBalanceRows({
      "Sick Leave": allocation({
        total_leaves: 6,
        leaves_taken: 1.1,
        leaves_pending_approval: 0.2,
        remaining_leaves: 4.9,
      }),
    });
    expect(row.available).toBe(4.7);
  });

  it("skips leave types with no allocation", () => {
    expect(
      leaveBalanceRows({ "Comp Off": allocation({ total_leaves: 0 }) }),
    ).toEqual([]);
    expect(leaveBalanceRows(undefined)).toEqual([]);
  });
});
