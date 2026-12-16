/** One leave type's allocation, as HRMS's `get_leave_details` returns it. */
export interface LeaveAllocation {
  total_leaves: number;
  expired_leaves: number;
  leaves_taken: number;
  leaves_pending_approval: number;
  /** Allocated less taken and expired leaves; pending applications aren't subtracted. */
  remaining_leaves: number;
}

export interface LeaveBalanceRow {
  leaveType: string;
  allocated: number;
  used: number;
  pendingApproval: number;
  available: number;
}

function round(value: number) {
  return Math.round(value * 100) / 100;
}

/** The balance of each allocated leave type, in the order HRMS returns them. */
export function leaveBalanceRows(
  allocations: Record<string, LeaveAllocation> | undefined,
): LeaveBalanceRow[] {
  return Object.entries(allocations ?? {})
    .filter(([, allocation]) => allocation.total_leaves > 0)
    .map(([leaveType, allocation]) => ({
      leaveType,
      allocated: allocation.total_leaves,
      used: allocation.leaves_taken,
      pendingApproval: allocation.leaves_pending_approval,
      // Starting from remaining_leaves keeps expired carry-forward leaves out of
      // the balance; without expiries it equals allocated − used − pending.
      available: round(
        allocation.remaining_leaves - allocation.leaves_pending_approval,
      ),
    }));
}
