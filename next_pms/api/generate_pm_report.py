import json
import time

import frappe
import requests
from frappe import _
from frappe.utils import getdate
from frappe.utils.password import get_decrypted_password

from next_pms.permissions.capabilities import require_capability

INITIAL_DELAY = 30
POLL_INTERVAL = 15
MAX_POLL_DURATION = 840
MAX_OUTPUT_RETRIES = 5
COMPLETION_POLL_INTERVAL = 30


class PMReportConfigurationError(frappe.ValidationError):
    http_status_code = 500


def get_llm_urls() -> tuple[str, str] | None:
    # URLs are configured in site_config.json:
    summarize_url = frappe.conf.get("llm_summarize_url")
    status_url = frappe.conf.get("llm_status_url")
    if not summarize_url or not status_url:
        frappe.log_error(
            "LLM URLs are not configured. Please set `llm_summarize_url` and `llm_status_url` in site config.",
            "PM Report — Config Error",
        )
        return None
    return summarize_url, status_url


def is_pm_report_configured() -> bool:
    """Whether PM reports can be generated here: the Slack app is installed and the LLM service and its
    API key are configured. Checked quietly, without the config-error logs of the helpers below."""
    return bool(
        frappe.db.exists("DocType", "Slack Channel")
        and frappe.conf.get("llm_summarize_url")
        and frappe.conf.get("llm_status_url")
        and get_decrypted_password(
            "Timesheet Settings", "Timesheet Settings", "pm_report_api_key", raise_exception=False
        )
    )


def get_api_key() -> str | None:
    api_key = get_decrypted_password(
        "Timesheet Settings", "Timesheet Settings", "pm_report_api_key", raise_exception=False
    )
    if isinstance(api_key, str):
        api_key = api_key.strip()
    if not api_key:
        frappe.log_error(
            "PM Report API key is not configured. Please set it in Timesheet Settings.",
            "PM Report — Config Error",
        )
        return None
    return api_key


@frappe.whitelist(methods=["POST"])
def generate_pm_report(
    project: str,
    from_date: str | None = None,
    to_date: str | None = None,
    previous_doc_url: str | None = None,
    selected_repo: str | None = None,
    selected_board: str | None = None,
) -> dict:
    require_capability("project_admin")
    frappe.has_permission("Project", doc=project, ptype="write", throw=True)

    urls = get_llm_urls()
    if not urls:
        frappe.throw(
            _("LLM service URLs are not configured"),
            exc=PMReportConfigurationError,
        )
    LLM_SUMMARIZE_URL = urls[0]

    api_key = get_api_key()
    if not api_key:
        frappe.throw(
            _("PM Report API key is not configured"),
            exc=PMReportConfigurationError,
        )

    project_doc = frappe.get_doc("Project", project)

    # Validations
    if not project_doc.get("custom_enable_project_report_generation"):
        frappe.throw(_("Report generation is not enabled for this project."))
    if not project_doc.get("custom_slack_channel_slug"):
        frappe.throw(_("Please add a Slack Channel Slug before generating."))
    if not from_date or not to_date:
        frappe.throw(_("Report dates are missing. Please select a Report Duration."))

    if getdate(from_date) > getdate(to_date):
        frappe.throw(_("From Date cannot be after To Date."))

    drive_link = project_doc.get("custom_project_drive_link") or ""
    if not drive_link or len(drive_link) < 8:
        frappe.throw(_("Please add a valid Report Drive Link before generating."))

    payload = {
        "llm_model_overrides": {
            "provider": "google_genai",
            "model": "gemini-2.5-flash",
            "temperature": 0.7,
        },
        "project_metadata": {
            "start_date": from_date,
            "end_date": to_date,
            "project_status": project_doc.get("custom_project_rag_status") or "Green",
            "project_name": project_doc.get("project_name") or "",
            "drive_link": drive_link,
        },
        **({"previous_doc_url": previous_doc_url} if previous_doc_url else {}),
        "user_metadata": {
            "user_name": frappe.utils.get_fullname(frappe.session.user),
            # A user ID is not an email address: from Frappe v17 a new user's ID is random
            "user_email": frappe.get_cached_value("User", frappe.session.user, "email"),
        },
        "github_metadata": get_github_metadata(project_doc, selected_repo=selected_repo, selected_board=selected_board),
        "slack_metadata": {"channel_slug": project_doc.get("custom_slack_channel_slug") or ""},
        "hours_breakdown": get_hours_breakdown(project, from_date, to_date),
    }

    response = None
    try:
        response = requests.post(
            LLM_SUMMARIZE_URL,
            headers={"Content-Type": "application/json", "x-api-key": api_key},
            data=json.dumps(payload),
            timeout=60,
        )
        response.raise_for_status()

        result = response.json()
        run_ids = result.get("run_ids", [])

        if not run_ids:
            frappe.throw(_("No run ID returned from PM Report API."))

        run_id = run_ids[0]

        save_report_to_child_table(
            project=project,
            run_id=run_id,
            date_range=f"{from_date} to {to_date}",
        )

        frappe.enqueue(
            "next_pms.api.generate_pm_report.check_and_save_report",
            project=project,
            run_id=run_id,
            user=frappe.session.user,
            from_date=from_date,
            to_date=to_date,
            queue="long",
            timeout=900,
        )

        return {"status": "triggered"}

    except requests.exceptions.Timeout:
        frappe.throw(_("LLM API timed out. Please try again."))

    except requests.exceptions.RequestException as e:
        error_detail = ""
        try:
            error_detail = response.json() if response else "No response"
        except Exception:
            error_detail = response.text if response else "No response"

        frappe.log_error(
            f"Error: {e!s}\nResponse: {error_detail}\nPayload: {json.dumps(payload, indent=2)}",
            "PM Report — API Error",
        )
        frappe.throw(_("Failed to trigger PM Report: {0}").format(str(e)))


def check_and_save_report(project, run_id, user, from_date, to_date):
    output_retry_count = 0

    time.sleep(INITIAL_DELAY)
    poll_start = time.time()

    api_key = get_api_key()
    if not api_key:
        err_msg = _("PM Report is not configured correctly. Please contact your system administrator.")
        update_report_row(
            project,
            run_id,
            status="Failed",
            generated_on=frappe.utils.now(),
            failure_reason=err_msg,
        )
        _notify(
            project,
            user,
            error=err_msg,
            run_id=run_id,
            status="Failed",
        )
        return

    urls = get_llm_urls()
    if not urls:
        err_msg = _("PM Report is not configured correctly. Please contact your system administrator.")
        update_report_row(
            project,
            run_id,
            status="Failed",
            generated_on=frappe.utils.now(),
            failure_reason=err_msg,
        )
        _notify(
            project,
            user,
            error=err_msg,
            run_id=run_id,
            status="Failed",
        )
        return
    LLM_STATUS_URL = urls[1]

    while True:
        elapsed = time.time() - poll_start

        # Timeout check
        if elapsed >= MAX_POLL_DURATION:
            frappe.log_error(f"run_id: {run_id} | project: {project}", "PM Report — Poll Timeout")
            err_msg = _("Polling timed out after 10 minutes.")
            update_report_row(
                project,
                run_id,
                status="Failed",
                generated_on=frappe.utils.now(),
                failure_reason=err_msg,
            )
            _notify(project, user, error=err_msg, run_id=run_id, status="Failed")
            return

        try:
            response = requests.get(f"{LLM_STATUS_URL}/{run_id}", headers={"x-api-key": api_key}, timeout=30)
            response.raise_for_status()
            raw_json = response.json()

            if not raw_json:
                time.sleep(POLL_INTERVAL)
                continue

            # Support both array response {"data": [{...}]} and direct dict {...}
            if isinstance(raw_json, dict) and "data" in raw_json and isinstance(raw_json["data"], list):
                if not raw_json["data"]:
                    time.sleep(POLL_INTERVAL)
                    continue
                run = raw_json["data"][0]
            elif isinstance(raw_json, dict):
                run = raw_json
            else:
                time.sleep(POLL_INTERVAL)
                continue

            status_raw = run.get("status") or ""
            status_lower = status_raw.lower()
            is_terminal = run.get("is_terminal", status_lower in ("completed", "failed", "cancelled"))
            output = run.get("output") if isinstance(run.get("output"), dict) else {}

            if status_lower == "completed":
                document_url = run.get("document_url") or output.get("document_url")
                if document_url:
                    # Update row with actual URL and datetime
                    update_report_row(
                        project=project,
                        run_id=run_id,
                        report_link=document_url,
                        generated_on=frappe.utils.now(),
                        status="Done",
                        failure_reason="",
                    )
                    _notify(project, user, doc_link=document_url, run_id=run_id, status="Done")
                    return
                else:
                    output_retry_count += 1
                    if output_retry_count >= MAX_OUTPUT_RETRIES:
                        err_msg = _("Process completed but no document was generated.")
                        update_report_row(
                            project=project,
                            run_id=run_id,
                            status="Failed",
                            generated_on=frappe.utils.now(),
                            failure_reason=err_msg,
                        )
                        _notify(project, user, error=err_msg, run_id=run_id, status="Failed")
                        return
                    time.sleep(COMPLETION_POLL_INTERVAL)
                    continue

            elif status_lower in ("failed", "cancelled") or is_terminal:
                # Inngest proxy returns formatted message directly on the root
                failure_reason = run.get("message")

                if not failure_reason:
                    error_info = run.get("error") if isinstance(run.get("error"), dict) else {}
                    user_msg = error_info.get("user_message") or ""
                    action = error_info.get("action") or ""
                    if user_msg and action:
                        failure_reason = f"{user_msg} {action}".strip()
                    elif user_msg:
                        failure_reason = user_msg
                    else:
                        failure_reason = _("Report generation failed. Event ID: {0}").format(run_id)

                tech_detail = (
                    (run.get("error") or {}).get("technical_detail")
                    if isinstance(run.get("error"), dict)
                    else failure_reason
                )

                frappe.log_error(
                    f"run_id: {run_id} | status: {status_raw}\n"
                    f"Reason: {failure_reason}\nTechnical Detail: {tech_detail}",
                    "PM Report — Failed/Cancelled",
                )
                update_report_row(
                    project=project,
                    run_id=run_id,
                    status="Failed",
                    generated_on=frappe.utils.now(),
                    failure_reason=failure_reason,
                )
                _notify(
                    project,
                    user,
                    error=failure_reason,
                    run_id=run_id,
                    status="Failed",
                )
                return

            # "Running" / "Pending" → continue polling

        except Exception:
            frappe.log_error(frappe.get_traceback(), "PM Report — Poll Exception")

        time.sleep(POLL_INTERVAL)


def save_report_to_child_table(project, run_id, date_range):
    try:
        project_doc = frappe.get_doc("Project", project)
        project_doc.append(
            "custom_project_reports",
            {
                "run_id": run_id,
                "date_range": date_range,
                "status": "Generating",
            },
        )
        project_doc.save(ignore_permissions=True)
        frappe.db.commit()
    except Exception:
        frappe.log_error(frappe.get_traceback(), "PM Report — Save Error")
        raise


# update_report_row — match by run_id field
def update_report_row(project, run_id, report_link=None, generated_on=None, status=None, failure_reason=None):
    try:
        project_doc = frappe.get_doc("Project", project)
        for row in project_doc.custom_project_reports:
            if row.run_id == run_id:
                if report_link is not None:
                    row.report_link = report_link
                if generated_on is not None:
                    row.generated_on = generated_on
                if status is not None:
                    row.status = status
                if failure_reason is not None:
                    row.failure_reason = failure_reason
                break
        project_doc.save(ignore_permissions=True)
        frappe.db.commit()
    except Exception:
        frappe.log_error(frappe.get_traceback(), "PM Report — Update Row Error")


@frappe.whitelist()
def resync_report(project: str, run_id: str) -> dict:
    """Poll for document_url for a completed run"""
    require_capability("project_admin")
    frappe.has_permission("Project", doc=project, ptype="write", throw=True)

    api_key = get_api_key()
    if not api_key:
        frappe.throw(_("PM Report is not configured. Please contact your system administrator."))

    urls = get_llm_urls()
    if not urls:
        frappe.throw(_("PM Report is not configured. Please contact your system administrator."))
    LLM_STATUS_URL = urls[1]

    project_doc = frappe.get_doc("Project", project)
    matching_row = next(
        (row for row in project_doc.custom_project_reports if row.run_id == run_id and row.status == "Completed"),
        None,
    )
    if not matching_row:
        frappe.throw(_("Invalid run ID or report is not in a resyncable state."))

    RESYNC_POLL_INTERVAL = 10
    RESYNC_MAX_DURATION = 120  # 2 minutes max

    poll_start = time.time()

    try:
        while True:
            elapsed = time.time() - poll_start

            if elapsed >= RESYNC_MAX_DURATION:
                return {"status": "timeout"}

            response = requests.get(
                f"{LLM_STATUS_URL}/{run_id}",
                headers={"x-api-key": api_key},
                timeout=30,
            )
            response.raise_for_status()
            raw_json = response.json()

            if not raw_json:
                time.sleep(RESYNC_POLL_INTERVAL)
                continue

            if isinstance(raw_json, dict) and "data" in raw_json and isinstance(raw_json["data"], list):
                if not raw_json["data"]:
                    time.sleep(RESYNC_POLL_INTERVAL)
                    continue
                run = raw_json["data"][0]
            elif isinstance(raw_json, dict):
                run = raw_json
            else:
                time.sleep(RESYNC_POLL_INTERVAL)
                continue

            status_raw = run.get("status") or ""
            status_lower = status_raw.lower()
            is_terminal = run.get("is_terminal", status_lower in ("completed", "failed", "cancelled"))
            output = run.get("output") if isinstance(run.get("output"), dict) else {}

            if status_lower == "completed":
                document_url = run.get("document_url") or output.get("document_url")
                if document_url:
                    update_report_row(
                        project=project,
                        run_id=run_id,
                        report_link=document_url,
                        generated_on=frappe.utils.now(),
                        status="Done",
                        failure_reason="",
                    )
                    return {"status": "success", "document_url": document_url}

                # Not ready yet — keep polling
                time.sleep(RESYNC_POLL_INTERVAL)
                continue

            # If Failed/Cancelled during resync
            if status_lower in ("failed", "cancelled") or is_terminal:
                failure_reason = run.get("message")
                if not failure_reason:
                    error_info = run.get("error") if isinstance(run.get("error"), dict) else {}
                    user_msg = error_info.get("user_message") or ""
                    action = error_info.get("action") or ""
                    if user_msg and action:
                        failure_reason = f"{user_msg} {action}".strip()
                    elif user_msg:
                        failure_reason = user_msg
                    else:
                        failure_reason = _("Report generation failed. Event ID: {0}").format(run_id)

                update_report_row(
                    project=project,
                    run_id=run_id,
                    status="Failed",
                    generated_on=frappe.utils.now(),
                    failure_reason=failure_reason,
                )
                return {"status": "failed", "failure_reason": failure_reason}

            time.sleep(RESYNC_POLL_INTERVAL)

    except Exception:
        frappe.log_error(frappe.get_traceback(), "PM Report — Resync Error")
        frappe.throw(_("Failed to resync report. Please try again."))


def _notify(project, user, doc_link=None, error=None, run_id=None, status=None):
    """Send persistent notification to NextPMS Notifications and realtime notification to frontend"""
    resolved_status = status or ("Done" if doc_link else "Failed")
    _send_pms_notification(
        project=project,
        user=user,
        status=resolved_status,
        document_url=doc_link,
        failure_reason=error,
    )

    message = {"project": project}
    if doc_link:
        message["doc_link"] = doc_link
    if error:
        message["error"] = error
    if run_id:
        message["run_id"] = run_id
    if status:
        message["status"] = status
    frappe.publish_realtime(event="pm_report_ready", message=message, user=user, after_commit=True)


def _send_pms_notification(project, user, status, document_url=None, failure_reason=None):
    """Send persistent notification to NextPMS Notifications for the frontend sidebar tray"""
    try:
        if not user or not frappe.db.exists("User", user):
            return

        project_name = frappe.db.get_value("Project", project, "project_name") or project
        if status in ("Done", "Completed"):
            title = _("PM Report Ready: {0}").format(project_name)
            label = _("PM report for {0} has been generated successfully.").format(project_name)
            url = f"/next-pms/projects/{project}?tab=reports"
        else:
            title = _("PM Report Failed: {0}").format(project_name)
            reason = failure_reason or _("Report generation failed for {0}.").format(project_name)
            label = reason[:137] + "..." if len(reason) > 140 else reason
            url = f"/next-pms/projects/{project}?tab=reports"

        frappe.get_doc(
            {
                "doctype": "NextPMS Notifications",
                "user": user,
                "title": title,
                "label": label,
                "linked_doctype": "Project",
                "linked_document": project,
                "url": url,
            }
        ).insert(ignore_permissions=True)
    except Exception:
        frappe.log_error(frappe.get_traceback(), "PM Report — Notification Error")


def get_github_metadata(project_doc, selected_repo: str | None = None, selected_board: str | None = None):
    repos = project_doc.get("custom_project_repository_connections") or []
    allowed_repos = [r.get("github_repository") for r in repos]
    if selected_repo:
        if selected_repo not in allowed_repos:
            frappe.throw(_("Selected repository is not linked to this project."))
        repo_url = selected_repo
    elif repos:
        repo_url = repos[0].get("github_repository") or ""
    else:
        repo_url = ""

    if repo_url:
        parts = repo_url.rstrip("/").split("/")
        repo_name = parts[-1] if len(parts) >= 1 else project_doc.get("project_name")
        owner_name = parts[-2] if len(parts) >= 2 else "rtCamp"
    else:
        repo_name = project_doc.get("project_name") or ""
        owner_name = "rtCamp"

    project_board = ""
    if selected_board:
        project_board = selected_board
    elif repo_url:
        try:
            repo_doc = frappe.get_doc("GitHub Repository", repo_url)
            boards = repo_doc.get("project_boards") or []
            if boards:
                project_board = boards[0].board_name
        except Exception:
            pass

    if not project_board:
        project_board = project_doc.get("project_name") or ""

    return {
        "repo_name": repo_name,
        "owner_name": owner_name,
        "project_board": project_board,
    }


def get_hours_breakdown(project, from_date, to_date):
    """
    Fetch timesheet hours grouped by task for the report period (billable hours only).
    """
    try:
        # Fetch all billable timesheet details for this project in date range
        timesheet_details = frappe.db.get_all(
            "Timesheet Detail",
            filters={
                "project": project,
                "from_time": [
                    "between",
                    [f"{from_date} 00:00:00", f"{to_date} 23:59:59"],
                ],
                "docstatus": ["in", [0, 1]],
                "is_billable": 1,
            },
            fields=["task", "hours"],
        )

        if not timesheet_details:
            return []

        # Group billable hours by task ID
        task_map = {}
        for entry in timesheet_details:
            task_id = entry.get("task")
            if task_id:
                task_map[task_id] = task_map.get(task_id, 0.0) + (entry.get("hours") or 0)

        if not task_map:
            return []

        # Fetch only billable tasks matching the timesheets
        task_data = frappe.db.get_all(
            "Task",
            filters={"name": ["in", list(task_map.keys())], "custom_is_billable": 1},
            fields=["name", "subject"],
        )
        task_titles = {t["name"]: t["subject"] for t in task_data}

        breakdown = []
        for task_id, title in task_titles.items():
            hours = round(task_map[task_id], 2)
            if hours > 0:
                breakdown.append(
                    {
                        "task_title": title,
                        "hours_consumed": hours,
                    }
                )

        return breakdown

    except Exception:
        frappe.log_error(frappe.get_traceback(), "PM Report — Hours Breakdown Error")
        return []


def _is_valid_document_url(url: str) -> bool:
    """
    Validate that the document URL is from an expected domain
    """
    from urllib.parse import urlparse

    if not url:
        return False

    try:
        parsed = urlparse(url)
        allowed_domains = [
            "docs.google.com",
        ]
        return parsed.scheme in ("https",) and any(
            parsed.netloc == domain or parsed.netloc.endswith(f".{domain}") for domain in allowed_domains
        )
    except Exception:
        return False


@frappe.whitelist()
def get_repository_project_boards(repository: str | None = None) -> list[str]:
    if not repository:
        return []

    try:
        repo_doc = frappe.get_doc("GitHub Repository", repository, check_permission=True)
        return [b.board_name for b in repo_doc.get("project_boards") or [] if b.board_name]
    except frappe.PermissionError:
        raise
    except Exception:
        return []
