"""Register a stub assets.json entry for every Vue Component island the CI site uses.

Since frappe v16.65, saving a Custom Field re-validates the doctype's fields, and a
Vue Component field fails unless its island is in sites/assets/assets.json. CI skips
asset builds, so ERPNext's and HRMS's islands are never registered. Tests never render
them, so a stub entry is enough.

Run from the bench's sites directory with the bench's python:
    ../env/bin/python register_island_stubs.py <site>
Then run `bench --site <site> clear-cache`: assets.json is cached in Redis.
"""

import json
import os
import sys

import frappe


def island_names() -> set[str]:
    names = set()
    for doctype in ("DocField", "Custom Field"):
        names.update(frappe.get_all(doctype, filters={"fieldtype": "Vue Component"}, pluck="options"))
    return {name for name in names if name}


def main(site: str) -> None:
    frappe.init(site, sites_path=".")
    frappe.connect()
    try:
        names = island_names()
    finally:
        frappe.destroy()

    path = os.path.join("assets", "assets.json")
    os.makedirs("assets", exist_ok=True)
    assets = {}
    if os.path.exists(path):
        with open(path) as f:
            assets = json.load(f)

    # frappe reads an island's app from its URL (/assets/<app>/...), or from its name
    # for a page island (<app>.page.<page>); either way the app is the name's first part.
    for name in sorted(names):
        assets.setdefault(f"{name}.island.js", f"/assets/{name.split('.')[0]}/dist/js/{name}.island.js")
        print(f"registered island {name}")

    with open(path, "w") as f:
        json.dump(assets, f, indent=4)


if __name__ == "__main__":
    main(sys.argv[1])
