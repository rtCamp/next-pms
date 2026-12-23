from next_pms.install import create_notification_templates


def execute() -> None:
    """Installing the app marks its patches as done without running them, so sites that started on a
    later version never got these templates. They stay unselected in Timesheet Settings, so the
    upgrade doesn't start sending emails."""
    create_notification_templates()
