frappe.ui.form.on("AI Staffing Request", {
  refresh(frm) {
    const summary = frm.doc.summary || "";
    const $wrapper = frm.get_field("summary_html").$wrapper;
    $wrapper.html(
      summary ? frappe.markdown(frappe.utils.escape_html(summary)) : "",
    );
    $wrapper.css("overflow-x", "auto");
    $wrapper.find("table").addClass("table table-bordered table-sm");

    const unfilled = JSON.parse(frm.doc.unfilled_roles || "[]");
    if (frm.doc.partly_staffed && unfilled.length) {
      const roles = unfilled
        .map((row) =>
          __("{0} ({1} of {2} filled)", [
            frappe.utils.escape_html(row.role),
            row.filled,
            row.needed,
          ]),
        )
        .join(", ");
      frm.dashboard.set_headline_alert(
        __("Partly staffed. Unfilled roles: {0}", [roles]),
        "orange",
      );
    }
  },
});
