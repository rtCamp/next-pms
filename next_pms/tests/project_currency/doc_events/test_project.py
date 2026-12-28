import frappe
import frappe.share
from frappe.tests import IntegrationTestCase

from next_pms.setup import install_custom_fields
from next_pms.tests.utils import make_sales_stage, make_tech_stack, make_test_employee


class TestProjectTechStack(IntegrationTestCase):
    @staticmethod
    def new_project(billing_type, tech_stack=None):
        return frappe.get_doc(
            {
                "doctype": "Project",
                "project_name": f"Tech Stack {frappe.generate_hash(length=8)}",
                "custom_billing_type": billing_type,
                "tech_stack": tech_stack or [],
            }
        )

    def test_new_billable_project_requires_tech_stack(self):
        for billing_type in ("Fixed Cost", "Retainer", "Time and Material"):
            with self.subTest(billing_type=billing_type), self.assertRaises(frappe.ValidationError):
                self.new_project(billing_type).insert(ignore_permissions=True)

    def test_new_billable_project_with_tech_stack_saves(self):
        project = self.new_project("Fixed Cost", make_tech_stack()).insert(ignore_permissions=True)
        self.assertEqual([row.technology for row in project.tech_stack], ["Frappe"])

    def test_new_non_billable_project_does_not_require_tech_stack(self):
        self.new_project("Non-Billable").insert(ignore_permissions=True)

    def test_existing_billable_project_without_tech_stack_can_be_edited(self):
        project = self.new_project("Fixed Cost", make_tech_stack()).insert(ignore_permissions=True)
        frappe.db.delete("Tech Stack Item", {"parenttype": "Project", "parent": project.name})

        project.reload()
        project.notes = "Edited before backfill"
        project.save(ignore_permissions=True)

    def test_switching_to_billable_requires_tech_stack(self):
        project = self.new_project("Non-Billable").insert(ignore_permissions=True)
        project.reload()

        project.custom_billing_type = "Retainer"
        with self.assertRaises(frappe.ValidationError):
            project.save(ignore_permissions=True)

        project.reload()
        project.custom_billing_type = "Retainer"
        project.extend("tech_stack", make_tech_stack())
        project.save(ignore_permissions=True)


class TestProjectTechStackFromDeal(IntegrationTestCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        if not frappe.db.exists("DocType", "CRM Deal") or not frappe.get_meta("Project").has_field("custom_deal"):
            raise cls.skipTest(cls, "CRM is not installed")
        install_custom_fields()
        make_sales_stage()

    def new_deal(self, *technologies):
        rows = [row for technology in technologies for row in make_tech_stack(technology)]
        return frappe.get_doc({"doctype": "CRM Deal", "tech_stack": rows}).insert(ignore_permissions=True)

    def new_project(self, deal, **values):
        return frappe.get_doc(
            {
                "doctype": "Project",
                "project_name": f"Tech Stack Deal {frappe.generate_hash(length=8)}",
                "custom_billing_type": "Fixed Cost",
                "custom_deal": deal.name,
                **values,
            }
        )

    def test_setup_adds_tech_stack_to_crm_deal(self):
        self.assertEqual(frappe.get_meta("CRM Deal").get_field("tech_stack").options, "Tech Stack Item")

    def test_project_from_deal_gets_deal_tech_stack(self):
        project = self.new_project(self.new_deal("Frappe")).insert(ignore_permissions=True)
        self.assertEqual([row.technology for row in project.tech_stack], ["Frappe"])

    def test_project_tech_stack_is_not_overwritten_by_deal(self):
        project = self.new_project(self.new_deal("Frappe"), tech_stack=make_tech_stack("Drupal"))
        project.insert(ignore_permissions=True)
        self.assertEqual([row.technology for row in project.tech_stack], ["Drupal"])

    def test_billable_project_from_deal_without_tech_stack_is_rejected(self):
        with self.assertRaises(frappe.ValidationError):
            self.new_project(self.new_deal()).insert(ignore_permissions=True)


class TestProjectManagerRoles(IntegrationTestCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.no_role_user = "manager-role-warning-plain@example.com"
        cls.projects_user = "manager-role-warning-projects-user@example.com"
        cls.system_manager = "manager-role-warning-system-manager@example.com"
        for email in (cls.no_role_user, cls.projects_user, cls.system_manager):
            if not frappe.db.exists("User", email):
                frappe.get_doc({"doctype": "User", "email": email, "first_name": email.split("@")[0]}).insert(
                    ignore_permissions=True
                )
        frappe.get_doc("User", cls.projects_user).add_roles("Projects User")
        frappe.get_doc("User", cls.system_manager).add_roles("System Manager")

    @staticmethod
    def new_project(**managers):
        return frappe.get_doc(
            {
                "doctype": "Project",
                "project_name": f"Manager Role {frappe.generate_hash(length=8)}",
                "custom_billing_type": "Non-Billable",
                **managers,
            }
        )

    def test_engineering_manager_needs_no_role(self):
        project = self.new_project(custom_engineering_manager=self.no_role_user).insert(ignore_permissions=True)
        self.assertEqual(project.custom_engineering_manager, self.no_role_user)

    def test_project_manager_without_projects_user_is_rejected(self):
        with self.assertRaisesRegex(frappe.ValidationError, "Projects User"):
            self.new_project(custom_project_manager=self.no_role_user).insert(ignore_permissions=True)

    def test_projects_user_can_be_the_project_manager(self):
        project = self.new_project(custom_project_manager=self.projects_user).insert(ignore_permissions=True)
        self.assertEqual(project.custom_project_manager, self.projects_user)

    def test_system_manager_without_projects_user_can_be_every_manager(self):
        for fieldname in ("custom_project_manager", "custom_engineering_manager"):
            with self.subTest(fieldname=fieldname):
                project = self.new_project(**{fieldname: self.system_manager}).insert(ignore_permissions=True)
                self.assertEqual(project.get(fieldname), self.system_manager)

    def test_manager_with_the_role_saves(self):
        project = self.new_project(custom_engineering_manager=self.projects_user).insert(ignore_permissions=True)
        self.assertEqual(project.custom_engineering_manager, self.projects_user)

    def test_existing_under_roled_manager_does_not_block_other_edits(self):
        project = self.new_project().insert(ignore_permissions=True)
        frappe.db.set_value("Project", project.name, "custom_project_manager", self.no_role_user)

        project = frappe.get_doc("Project", project.name)
        project.notes = "Edited while the manager lacks the role"
        project.save(ignore_permissions=True)


class TestProjectDeliveryAccelerators(IntegrationTestCase):
    def setUp(self):
        for name in ("Test Accelerator A", "Test Accelerator B"):
            if not frappe.db.exists("Delivery Accelerator", name):
                frappe.get_doc({"doctype": "Delivery Accelerator", "accelerator_name": name}).insert(
                    ignore_permissions=True
                )

    def test_duplicate_delivery_accelerators_are_saved_once(self):
        rows = ["Test Accelerator A", "Test Accelerator B", "Test Accelerator A"]
        project = frappe.get_doc(
            {
                "doctype": "Project",
                "project_name": f"Delivery Accelerators {frappe.generate_hash(length=8)}",
                "custom_billing_type": "Non-Billable",
                "delivery_accelerators": [{"delivery_accelerator": name} for name in rows],
            }
        ).insert(ignore_permissions=True)

        project.append("delivery_accelerators", {"delivery_accelerator": "Test Accelerator B"})
        project.save(ignore_permissions=True)

        saved = frappe.get_all(
            "Project Delivery Accelerator",
            filters={"parenttype": "Project", "parent": project.name},
            fields=["delivery_accelerator", "idx"],
            order_by="idx",
        )
        self.assertEqual(
            [(row.delivery_accelerator, row.idx) for row in saved],
            [("Test Accelerator A", 1), ("Test Accelerator B", 2)],
        )


class TestProjectMemberSharing(IntegrationTestCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.users = [f"project-member-share-{index}@example.com" for index in range(4)]
        for email in cls.users:
            if not frappe.db.exists("User", email):
                frappe.get_doc({"doctype": "User", "email": email, "first_name": email.split("@")[0]}).insert(
                    ignore_permissions=True
                )
            frappe.get_doc("User", email).add_roles("Projects User")
        cls.billing_user = cls.users[3]
        cls.billing_employee = frappe.db.get_value("Employee", {"user_id": cls.billing_user}) or make_test_employee(
            user_id=cls.billing_user
        )

    @staticmethod
    def new_project(billing_type="Non-Billable", **values):
        return frappe.get_doc(
            {
                "doctype": "Project",
                "project_name": f"Member Share {frappe.generate_hash(length=8)}",
                "custom_billing_type": billing_type,
                "tech_stack": [] if billing_type == "Non-Billable" else make_tech_stack(),
                **values,
            }
        )

    @staticmethod
    def shared_users(project):
        return sorted(
            frappe.get_all(
                "DocShare",
                filters={"share_doctype": "Project", "share_name": project.name, "read": 1},
                pluck="user",
            )
        )

    def test_new_project_is_shared_with_its_managers_for_every_billing_type(self):
        pm, lead = self.users[:2]
        for billing_type in ("Non-Billable", "Fixed Cost", "Retainer", "Time and Material"):
            with self.subTest(billing_type=billing_type):
                project = self.new_project(
                    billing_type, custom_project_manager=pm, custom_engineering_manager=lead
                ).insert(ignore_permissions=True)
                self.assertEqual(self.shared_users(project), sorted([pm, lead]))

    def test_new_project_is_shared_with_its_account_manager(self):
        if not frappe.get_meta("Project").has_field("custom_account_manager_"):
            self.skipTest("The Account Manager field isn't installed")
        project = self.new_project(custom_account_manager_=self.users[2]).insert(ignore_permissions=True)
        self.assertEqual(self.shared_users(project), [self.users[2]])

    def test_billing_team_is_shared_whatever_the_billing_type(self):
        project = self.new_project("Fixed Cost").insert(ignore_permissions=True)
        project.append("custom_project_billing_team", {"employee": self.billing_employee, "valid_from": "2026-01-01"})
        project.save(ignore_permissions=True)
        self.assertEqual(self.shared_users(project), [self.billing_user])

    def test_changing_the_manager_keeps_the_previous_one_shared(self):
        old_pm, new_pm = self.users[:2]
        project = self.new_project(custom_project_manager=old_pm).insert(ignore_permissions=True)

        project.custom_project_manager = new_pm
        project.save(ignore_permissions=True)

        self.assertEqual(self.shared_users(project), sorted([old_pm, new_pm]))

    def test_saving_again_creates_no_duplicate_shares(self):
        pm = self.users[0]
        project = self.new_project(custom_project_manager=pm, custom_engineering_manager=pm).insert(
            ignore_permissions=True
        )
        project.notes = "Saved again"
        project.save(ignore_permissions=True)

        self.assertEqual(
            frappe.db.count("DocShare", {"share_doctype": "Project", "share_name": project.name, "user": pm}), 1
        )

    def test_an_existing_share_is_left_as_it_is(self):
        pm = self.users[0]
        project = self.new_project().insert(ignore_permissions=True)
        frappe.share.add_docshare("Project", project.name, user=pm, write=1, flags={"ignore_share_permission": True})

        project.custom_project_manager = pm
        project.save(ignore_permissions=True)

        shares = frappe.get_all(
            "DocShare", filters={"share_doctype": "Project", "share_name": project.name}, fields=["user", "write"]
        )
        self.assertEqual([(share.user, share.write) for share in shares], [(pm, 1)])

    def test_disabled_users_are_not_shared(self):
        pm, lead = self.users[:2]
        frappe.db.set_value("User", pm, "enabled", 0)
        self.addCleanup(frappe.db.set_value, "User", pm, "enabled", 1)

        project = self.new_project(custom_project_manager=pm, custom_engineering_manager=lead).insert(
            ignore_permissions=True
        )

        self.assertEqual(self.shared_users(project), [lead])

    def test_unrelated_save_does_not_reshare_a_removed_member(self):
        pm = self.users[0]
        project = self.new_project(custom_project_manager=pm).insert(ignore_permissions=True)
        frappe.share.remove("Project", project.name, pm)

        project.reload()
        project.notes = "Unrelated edit"
        project.save(ignore_permissions=True)

        self.assertEqual(self.shared_users(project), [])
