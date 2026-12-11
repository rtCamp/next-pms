frappe.listview_settings["AI Staffing Request"] = {
  add_fields: ["status", "partly_staffed"],
  get_indicator(doc) {
    if (doc.status === "Allocated" && doc.partly_staffed) {
      return [__("Partly Staffed"), "orange", "partly_staffed,=,1"];
    }
    const colors = {
      Pending: "gray",
      "In Progress": "blue",
      Allocated: "green",
      Failed: "red",
    };
    return [__(doc.status), colors[doc.status], `status,=,${doc.status}`];
  },
};
