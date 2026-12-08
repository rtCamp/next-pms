## Contribution Guide

We accept contributions in the form of Issues & Pull Requests. To create a Pull Request, you need a local dev setup. Follow the guide below:

1. Install the app along with its dependencies.

```bash
bench get-app erpnext --branch version-16
bench get-app hrms --branch version-16
bench get-app frappe_gmail_thread https://github.com/rtCamp/frappe-gmail-thread --branch develop
bench get-app frappe_comment_xt https://github.com/rtCamp/frappe-comment-xt --branch develop
bench get-app frappe_slack_connector https://github.com/rtCamp/frappe-slack-connector --branch develop
bench get-app next_pms https://github.com/rtCamp/next-pms --branch develop

bench --site [site-name] install-app erpnext hrms frappe_gmail_thread frappe_comment_xt frappe_slack_connector next_pms

bench --site [site-name] migrate
```

`frappe_comment_xt` is optional. Without it, Customer Feedback comments have no replies.

2. Set up [pre-commit](https://pre-commit.com/) in the app.

```bash
pre-commit install
```

3. Open Pull Request to the `develop` branch. For branch names and commit messages, follow the guidelines at: https://www.conventionalcommits.org/en/v1.0.0/

4. The app's What's new page shows the notes of each published GitHub release that has a `**Release date:**` line. Releases without one, such as auto-generated changelogs, are left out. Sites fetch the notes during `bench migrate`, so publish the release on GitHub before updating sites.

For local development, check out our dev-tool for seamlessly building Frappe apps: [frappe-manager](https://github.com/rtCamp/Frappe-Manager)

## Security Disclosures

For security disclosures, please avoid opening a public issue. Report them via sys@rtcamp.com. Refer to [Security](SECURITY.md) for more details.
