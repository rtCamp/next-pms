import frappe


def get_user_emails(users) -> dict[str, str]:
    """Map each user ID to the user's email address, in one query.

    A user ID is not an email address: from Frappe v17 a new user's ID is random. Users
    without an email, and IDs that are not users, are left out.

    Args:
        users: User IDs, such as `Employee.user_id`, `owner` or a Link to User.

    Returns:
        `{user ID: email}`.
    """
    users = list({user for user in users if user})
    if not users:
        return {}
    return {
        user.name: user.email
        for user in frappe.get_all("User", filters={"name": ["in", users]}, fields=["name", "email"])
        if user.email
    }
