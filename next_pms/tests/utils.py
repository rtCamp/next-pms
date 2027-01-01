import frappe
from erpnext import get_default_company
from frappe.utils import add_days, nowdate


def make_holiday_list(name, from_date=None, to_date=None, holiday_dates=None):
    if from_date is None:
        from_date = add_days(nowdate(), -10)

    if to_date is None:
        to_date = nowdate()

    frappe.delete_doc_if_exists("Holiday List", name, force=1)
    return frappe.get_doc(
        {
            "doctype": "Holiday List",
            "holiday_list_name": name,
            "from_date": from_date,
            "to_date": to_date,
            "holidays": holiday_dates,
        }
    ).insert()


def make_employee(user, company=None, **kwargs):
    holiday = make_holiday_list(
        "Test Holiday List", from_date=add_days(nowdate(), -365), to_date=add_days(nowdate(), 365)
    )
    if not frappe.db.get_value("User", user):
        frappe.get_doc(
            {
                "doctype": "User",
                "email": user,
                "first_name": user,
                "new_password": "password",
                "send_welcome_email": 0,
                "roles": [{"doctype": "Has Role", "role": "Employee"}],
            }
        ).insert()

    if not frappe.db.get_value("Employee", {"user_id": user}):
        employee = frappe.get_doc(
            {
                "doctype": "Employee",
                "naming_series": "EMP-",
                "first_name": user,
                "company": company or get_default_company(),
                "user_id": user,
                "date_of_birth": "1990-05-08",
                "date_of_joining": "2013-01-01",
                "department": frappe.get_all("Department", fields="name")[0].name,
                "gender": "Female",
                "company_email": user,
                "prefered_contact_email": "Company Email",
                "prefered_email": user,
                "status": "Active",
                "employment_type": "Intern",
                "ctc": 100000,
                "salary_currency": "INR",
                "holiday_list": holiday.name,
            }
        )
        if kwargs:
            employee.update(kwargs)
        employee.insert()
        return employee.name
    else:
        employee = frappe.get_doc("Employee", {"employee_name": user})
        employee.update(kwargs)
        employee.status = "Active"
        employee.save()
        return employee.name


def make_tech_stack(technology="Frappe"):
    if not frappe.db.exists("Technology", technology):
        frappe.get_doc({"doctype": "Technology", "technology_name": technology}).insert(ignore_permissions=True)
    return [{"technology": technology}]


def make_sales_stage(stage="Prospecting"):
    """A fresh site has no Sales Stages, and frappe_crm_xt gives every new CRM Deal "Prospecting"."""
    if not frappe.db.exists("Sales Stage", stage):
        frappe.get_doc({"doctype": "Sales Stage", "stage_name": stage}).insert(ignore_permissions=True)
    return stage


def assign_empty_holiday_list(employee, name="Test Empty Holiday List"):
    """Pin an employee to a holiday list that holds no holidays.

    Allocations skip the days an employee is unavailable, so a fixture that asserts hours or
    cost totals would otherwise depend on whatever the company default holiday list happens to
    carry — Independence Day alone moves every figure. Assigned through Holiday List
    Assignment, which is how HRMS resolves an employee's list.
    """
    if not frappe.db.exists("Holiday List", name):
        frappe.get_doc(
            {
                "doctype": "Holiday List",
                "holiday_list_name": name,
                "from_date": "2020-01-01",
                "to_date": "2035-12-31",
            }
        ).insert(ignore_permissions=True)

    frappe.db.set_value("Employee", employee, "holiday_list", name)

    if frappe.db.exists("Holiday List Assignment", {"assigned_to": employee, "holiday_list": name, "docstatus": 1}):
        return

    frappe.get_doc(
        {
            "doctype": "Holiday List Assignment",
            "applicable_for": "Employee",
            "assigned_to": employee,
            "holiday_list": name,
            "from_date": "2020-01-01",
        }
    ).insert(ignore_permissions=True).submit()


def assign_holiday_list(employee, holiday_list, from_date):
    """Make `holiday_list` the one HRMS resolves for `employee` from `from_date` on.

    frappe_hrms_xt assigns the list `make_employee` sets when the employee is inserted, starting
    on that list's own start date, which moves with today. Cancel every other assignment of the
    employee so that one can neither share `from_date` nor start after it and win.
    """
    for name in frappe.get_all(
        "Holiday List Assignment",
        filters={"assigned_to": employee, "holiday_list": ("!=", holiday_list), "docstatus": 1},
        pluck="name",
    ):
        frappe.get_doc("Holiday List Assignment", name).cancel()

    if frappe.db.exists(
        "Holiday List Assignment",
        {"assigned_to": employee, "holiday_list": holiday_list, "from_date": from_date, "docstatus": 1},
    ):
        return

    frappe.get_doc(
        {
            "doctype": "Holiday List Assignment",
            "applicable_for": "Employee",
            "assigned_to": employee,
            "holiday_list": holiday_list,
            "from_date": from_date,
        }
    ).insert(ignore_permissions=True).submit()


def make_test_employee(**fields):
    """Insert an Employee with only the mandatory fields filled and return its name."""
    if not frappe.db.exists("Gender", "Male"):
        frappe.get_doc({"doctype": "Gender", "gender": "Male"}).insert(ignore_permissions=True)
    employee = frappe.get_doc(
        {
            "doctype": "Employee",
            "first_name": "_Test",
            "last_name": "Employee",
            "gender": "Male",
            "date_of_birth": "1990-05-08",
            "date_of_joining": "2013-01-01",
            "company": get_default_company(),
            "status": "Active",
            **fields,
        }
    )
    return employee.insert(ignore_permissions=True).name
