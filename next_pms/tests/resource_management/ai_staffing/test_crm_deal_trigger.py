import unittest
from unittest.mock import patch

import frappe
from frappe.tests import IntegrationTestCase
from frappe.utils import add_days, today

from next_pms.resource_management.ai_staffing import crm_xt_installed
from next_pms.resource_management.doc_events import crm_deal
from next_pms.tests.resource_management.ai_staffing.utils import STAGE, make_deal
from next_pms.tests.utils import make_sales_stage

RUN = "next_pms.resource_management.ai_staffing.pipeline.run_staffing"
SYNC = "next_pms.resource_management.ai_staffing.pipeline.sync_project_value"


@unittest.skipUnless(crm_xt_installed(), "frappe_crm_xt is not installed")
class TestCRMDealTrigger(IntegrationTestCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        make_sales_stage(STAGE)

    def setUp(self):
        self.set_enabled(True)
        enqueue = patch("frappe.enqueue")
        self.enqueue = enqueue.start()
        self.addCleanup(enqueue.stop)

    def set_enabled(self, enabled: bool, min_probability: float | None = None):
        settings = frappe.get_single("AI Staffing Settings")
        settings.enabled = enabled
        settings.start_window_days = 30
        settings.min_probability = min_probability
        settings.set("qualifying_stages", [{"sales_stage": STAGE}])
        settings.save()

    def queued(self) -> list[str]:
        """AI staffing jobs only; CRM's own hooks enqueue jobs too."""
        methods = [str(c.args[0] if c.args else c.kwargs.get("method")) for c in self.enqueue.call_args_list]
        return [m for m in methods if m in (RUN, SYNC)]

    def qualifying_deal(self, **values) -> str:
        return make_deal(sales_stage=STAGE, custom_expected_start_date=add_days(today(), 10), **values)

    def test_a_qualifying_deal_is_queued_for_staffing(self):
        deal = self.qualifying_deal()

        self.assertEqual(frappe.db.get_value("AI Staffing Request", deal, "status"), "Pending")
        self.assertEqual(self.queued(), [RUN])
        self.assertEqual(self.enqueue.call_args.kwargs["job_id"], f"ai-staffing::run_staffing::{deal}")

    def test_staffing_runs_on_its_own_queue_when_the_bench_has_one(self):
        with patch.object(crm_deal, "get_queue_list", return_value=["default", "short", "long", "ai_staffing"]):
            self.qualifying_deal()

        self.assertEqual(self.enqueue.call_args.kwargs["queue"], "ai_staffing")

    def test_staffing_falls_back_to_the_long_queue(self):
        with patch.object(crm_deal, "get_queue_list", return_value=["default", "short", "long"]):
            self.qualifying_deal()

        self.assertEqual(self.enqueue.call_args.kwargs["queue"], "long")

    def test_deals_that_do_not_qualify_are_left_alone(self):
        for values in (
            {"sales_stage": "Prospecting", "custom_expected_start_date": add_days(today(), 10)},
            {"sales_stage": STAGE, "custom_expected_start_date": add_days(today(), 31)},
            {"sales_stage": STAGE, "custom_expected_start_date": add_days(today(), -1)},
            {
                "sales_stage": STAGE,
                "custom_expected_start_date": add_days(today(), 10),
                "custom_handover_sheet_link": "",
            },
        ):
            with self.subTest(values=values):
                deal = make_deal(**values)
                self.assertFalse(frappe.db.exists("AI Staffing Request", deal))
        self.assertEqual(self.queued(), [])

    def test_deals_below_the_minimum_probability_are_left_alone(self):
        self.set_enabled(True, min_probability=60)

        below = self.qualifying_deal(probability=59)
        at = self.qualifying_deal(probability=60)

        self.assertFalse(frappe.db.exists("AI Staffing Request", below))
        self.assertEqual(frappe.db.get_value("AI Staffing Request", at, "status"), "Pending")
        self.assertEqual(self.queued(), [RUN])

    def test_raising_the_probability_to_the_minimum_queues_the_deal(self):
        self.set_enabled(True, min_probability=60)
        deal = self.qualifying_deal(probability=40)
        self.assertEqual(self.queued(), [])

        doc = frappe.get_doc("CRM Deal", deal)
        doc.probability = 75
        doc.save(ignore_permissions=True)

        self.assertEqual(frappe.db.get_value("AI Staffing Request", deal, "status"), "Pending")
        self.assertEqual(self.queued(), [RUN])

    def test_an_empty_minimum_probability_ignores_probability(self):
        # CRM swaps a 0 probability for the status's default, which may be 0 too.
        deal = self.qualifying_deal(probability=0)

        self.assertEqual(frappe.db.get_value("AI Staffing Request", deal, "status"), "Pending")
        self.assertEqual(self.queued(), [RUN])

    def test_nothing_runs_while_disabled(self):
        self.set_enabled(False)

        deal = self.qualifying_deal()

        self.assertFalse(frappe.db.exists("AI Staffing Request", deal))
        self.assertEqual(self.queued(), [])

    def test_nothing_runs_without_frappe_crm_xt(self):
        with patch.object(crm_deal, "crm_xt_installed", return_value=False):
            deal = self.qualifying_deal()

        self.assertFalse(frappe.db.exists("AI Staffing Request", deal))
        self.assertEqual(self.queued(), [])

    def test_saving_a_failed_deal_retries_it(self):
        deal = self.qualifying_deal()
        frappe.db.set_value("AI Staffing Request", deal, {"status": "Failed", "error": "sheet not shared"})
        self.enqueue.reset_mock()

        frappe.get_doc("CRM Deal", deal).save(ignore_permissions=True)

        request = frappe.db.get_value("AI Staffing Request", deal, ["status", "error"], as_dict=True)
        self.assertEqual((request.status, request.error), ("Pending", None))
        self.assertEqual(self.queued(), [RUN])

    def test_an_allocated_deal_only_syncs_a_changed_value(self):
        deal = self.qualifying_deal()
        frappe.db.set_value("AI Staffing Request", deal, "status", "Allocated")
        self.enqueue.reset_mock()

        doc = frappe.get_doc("CRM Deal", deal)
        doc.save(ignore_permissions=True)
        self.assertEqual(self.queued(), [])

        doc.expected_deal_value = 52000
        doc.save(ignore_permissions=True)
        self.assertEqual(self.queued(), [SYNC])
