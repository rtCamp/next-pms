import frappe

from next_pms.install import create_default_time_report_frequencies
from next_pms.setup import install


def execute():
    install()
    create_default_time_report_frequencies()

    project = frappe.qb.DocType("Project")
    frappe.qb.update(project).set(project.collect_progress, 0).where(project.collect_progress == 1).run()
    frappe.qb.update(project).set(project.custom_time_report_frequency, "Weekly").where(
        project.frequency == "Weekly"
    ).run()
