"""Custom Fields and Property Setters that next_pms adds to other apps' doctypes.

They live in custom_fields.json and property_setters.json next to this file and are applied on
install and on every migrate. Add or change a field there, with its module; don't export fixtures.
"""

import json
from pathlib import Path

import frappe
from frappe.custom.doctype.custom_field.custom_field import create_custom_fields

SETUP_DIR = Path(__file__).parent


def install():
    install_custom_fields()
    install_property_setters()


def install_custom_fields():
    custom_fields = {}
    for doctype, fields in _load("custom_fields.json").items():
        # CRM Deal exists only when CRM is installed; after_app_install adds it later.
        if not frappe.db.exists("DocType", doctype):
            continue
        # System generated rows survive Customize Form's "Reset to Defaults".
        custom_fields[doctype] = [{**df, "is_system_generated": 1} for df in fields if _target_exists(df)]

    # A site can already hold a link to a missing doctype on these doctypes (our Slack field from before
    # this check, or another app's field), and saving any field there validates them all. Skip that check
    # so migrate doesn't fail on it, as the fixture import this replaces did.
    in_fixtures = frappe.flags.in_fixtures
    frappe.flags.in_fixtures = True
    try:
        create_custom_fields(custom_fields, update=True)
    finally:
        frappe.flags.in_fixtures = in_fixtures


def install_property_setters():
    for ps in _load("property_setters.json"):
        if not frappe.db.exists("DocType", ps["doctype"]):
            continue

        name = f"{ps['doctype']}-{ps['fieldname'] or 'main'}-{ps['property']}"
        current = frappe.db.get_value(
            "Property Setter", name, ["value", "property_type", "module", "is_system_generated"], as_dict=True
        )
        if current and current == {
            "value": ps["value"],
            "property_type": ps["property_type"],
            "module": ps["module"],
            "is_system_generated": 1,
        }:
            continue

        frappe.make_property_setter(
            {
                "doctype": ps["doctype"],
                "doctype_or_field": "DocType" if ps.get("for_doctype") else "DocField",
                "fieldname": ps["fieldname"],
                "property": ps["property"],
                "value": ps["value"],
                "property_type": ps["property_type"],
            },
            validate_fields_for_doctype=False,
            module=ps["module"],
        )


def _target_exists(df):
    """False for a Link or Table field whose doctype isn't installed, e.g. Project.custom_slack_channel_slug
    → Slack Channel without frappe_slack_connector. A dangling link breaks Customize Form on that doctype.
    after_app_install adds the field when its app arrives."""
    if df.get("fieldtype") not in ("Link", "Table", "Table MultiSelect"):
        return True
    return bool(frappe.db.exists("DocType", df["options"]))


def _load(filename):
    return json.loads((SETUP_DIR / filename).read_text(encoding="utf-8"))
