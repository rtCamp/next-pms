<div align="center">
<img src="next_pms/public/next-pms-logo.png" height="128" width="128" alt="Next PMS Logo">
<h2>Next PMS</h2>
<br>
<b>Next PMS</b> is a Frappe app with a modern Vue frontend, built to enhance timesheet, project, and resource management in ERPNext.
</div>
<br>

<p align="center">
  <img alt="Next PMS project overview alongside the leadership dashboard, project calendar, timesheets and allocations" src="next_pms/public/readme/banner.png" />
</p>

<div align="center">
  <a href="https://github.com/rtCamp/next-pms/wiki">Documentation</a>
</div>

## Key Features

1. **Enhanced Timesheets**: Employees log their time for the whole week from a single screen.
2. **Streamlined Project Billing**: Simplifies the billing process by integrating project-specific rates and billing information.
3. **Resource Management**: Easily allocate resources across multiple projects and track the people working on each project and its progress.
4. **Simplified Workflows**: Managers review, approve or reject timesheets, and can add or correct time for the people they manage.
5. **Custom Views**: Save your frequently used filters, ensuring quick access to the most relevant information.
6. **Reports**: Customized reports around resource management, budget burn, timesheets and more.
7. **Project Command Center**: Every project gets its own workspace with Overview, Calendar, Tracking, Risks, Growth, Notes, Email, ToDos and Feedback tabs, bringing budget burn, invoices, milestones and client conversations onto a single page.
8. **Dashboards**: Leadership and manager dashboards for revenue, cost, utilisation and capacity.
9. **Role-based Access**: PMS roles and role profiles decide who can see and change timesheets, projects, allocations and dashboards.
10. **AI Staffing**: Optionally staff qualifying CRM deals with tentative allocations that managers review and approve.

<details>
<summary><b>Screenshots</b></summary>
<br>

<p align="center">
  <img alt="Project overview" src="next_pms/public/readme/project-overview.png" />
  <br>
  <b>Project overview</b>
  <br>
  <em>Every project at a glance - goals, budget burn, team and more in one place.</em>
</p>
<br>

<p align="center">
  <img alt="Project calendar" src="next_pms/public/readme/project-calendar.png" />
  <br>
  <b>Project calendar</b>
  <br>
  <em>Plan milestones and touchpoints on a shared project calendar.</em>
</p>
<br>

<p align="center">
  <img alt="Project tracking" src="next_pms/public/readme/project-tracking.png" />
  <br>
  <b>Project tracking</b>
  <br>
  <em>Track value, burn, profitability and more in real time - no spreadsheets.</em>
</p>
<br>

<p align="center">
  <img alt="Project email" src="next_pms/public/readme/project-email.png" />
  <br>
  <b>Project email</b>
  <br>
  <em>Emails - right where the work happens.</em>
</p>
<br>

<p align="center">
  <img alt="Leadership dashboard" src="next_pms/public/readme/leadership-dashboard.png" />
  <br>
  <b>Leadership dashboard</b>
  <br>
  <em>A leadership cockpit - revenue, cost, utilisation, capacity and more in one view.</em>
</p>
<br>

<p align="center">
  <img alt="Personal timesheet" src="next_pms/public/readme/personal-timesheet.png" />
  <br>
  <b>Personal timesheet</b>
  <br>
  <em>Modern UI for logging time entries.</em>
</p>
<br>

<p align="center">
  <img alt="Team timesheets" src="next_pms/public/readme/team-timesheets.png" />
  <br>
  <b>Team timesheets</b>
  <br>
  <em>Review and approve team timesheets in one click.</em>
</p>
<br>

<p align="center">
  <img alt="Project timesheets" src="next_pms/public/readme/project-timesheets.png" />
  <br>
  <b>Project timesheets</b>
  <br>
  <em>See where every hour goes - by project, member and task.</em>
</p>
<br>

<p align="center">
  <img alt="Team allocations" src="next_pms/public/readme/team-allocations.png" />
  <br>
  <b>Team allocations</b>
  <br>
  <em>Spot free capacity instantly and allocate people in seconds.</em>
</p>

</details>

## Under the Hood

- [**Frappe Framework**](https://github.com/frappe/frappe): A full-stack web application framework written in Python and JavaScript, providing the backend, database layer, user authentication and REST API for Next PMS.
- [**Frappe UI**](https://github.com/frappe/frappe-ui): A Vue 3 component library for building modern single-page applications on top of the Frappe Framework, used for the Next PMS frontend.

## Prerequisites

Next PMS needs these apps on your site:

- [ERPNext](https://github.com/frappe/erpnext) - core ERP for projects, billing, customers and accounting that Next PMS builds on
- [Frappe HR](https://github.com/frappe/hrms) - HRMS for employees, leaves and attendance used by timesheets and resource planning

These apps are optional. Without them Next PMS still works and leaves out the features they add:

- [Frappe Comment XT](https://github.com/rtCamp/frappe-comment-xt) - adds replies to Customer Feedback comments; without it they're flat
- [Frappe Gmail Thread](https://github.com/rtCamp/frappe-gmail-thread) - brings Gmail conversations into the project Email tab
- [Frappe Slack Connector](https://github.com/rtCamp/frappe-slack-connector) - Slack notifications for approvals and leaves, and the Slack channel that project reports are generated for
- [Frappe CRM XT](https://github.com/rtCamp/frappe-crm-xt) - adds the CRM deal fields that AI Staffing reads; needs [Frappe CRM](https://github.com/frappe/crm)

See [Integrations](https://github.com/rtCamp/next-pms/wiki/Integrations) for what each one enables.

## Installation and Setup

1. Get the required apps and Next PMS using the Bench CLI.

   ```bash
   bench get-app erpnext --branch version-16
   bench get-app hrms --branch version-16
   bench get-app next_pms https://github.com/rtCamp/next-pms --branch version-16
   ```

   Get any optional apps you want as well:

   ```bash
   bench get-app frappe_comment_xt https://github.com/rtCamp/frappe-comment-xt --branch version-16
   bench get-app frappe_gmail_thread https://github.com/rtCamp/frappe-gmail-thread --branch version-16
   bench get-app frappe_slack_connector https://github.com/rtCamp/frappe-slack-connector --branch version-16
   bench get-app crm --branch version-16
   bench get-app frappe_crm_xt https://github.com/rtCamp/frappe-crm-xt --branch version-16
   ```

2. Install the apps on your site. Add any optional apps you got to the same command. For CRM XT, list `crm` before `frappe_crm_xt`.

   ```bash
   bench --site [site-name] install-app erpnext hrms next_pms
   ```

3. Migrate the site and restart.

   ```bash
   bench --site [site-name] migrate
   bench restart
   ```

   If you use [frappe-manager](https://github.com/rtCamp/Frappe-Manager), you may need to run `fm restart` to provision the worker queues.

4. Finish the one-time [First-Run Setup](https://github.com/rtCamp/next-pms/wiki/First-Run-Setup) before people start logging time.

See [Installation](https://github.com/rtCamp/next-pms/wiki/Installation) on the wiki for more details.

## Local Development

To set up a development site, follow the steps in [CONTRIBUTING.md](./CONTRIBUTING.md).

For local development, check out our dev-tool for seamlessly building Frappe apps: [frappe-manager](https://github.com/rtCamp/Frappe-Manager)

## Contribution Guide

Please read [CONTRIBUTING.md](./CONTRIBUTING.md) for details.

## License

This project is licensed under the [AGPLv3 License](./LICENSE).
