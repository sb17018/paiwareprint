# Connecting Jira Cloud with GitHub (`paiwearprint`)

To connect Jira Cloud with GitHub, install the free official **GitHub for Atlassian** app. This syncs your branches, commits, pull requests, and GitHub Actions deployments directly into your `paiwearprint` (`PWP`) tickets.

---

## Step 1: Install the App in Jira

1. Open your Jira workspace and go to **Apps** (top navigation bar) > **Explore more apps**.
2. Search for **GitHub for Atlassian** and click **Get it now**.
3. Once installed, click **Get started**. *(If you skip this screen, go to **Apps** > **Manage your apps** > **GitHub for Atlassian** > **Configure**).*

---

## Step 2: Connect Your GitHub Account or Organization

1. Click **Continue** and select **GitHub Cloud**.
2. Sign in to GitHub and authorize Atlassian when prompted.
3. Choose the GitHub account or organization hosting your `paiwearprint` repository and click **Install**.
4. Select whether to grant access to **All repositories** or **Only select repositories** (pick `paiwearprint`), then confirm.
5. You will be redirected back to Jira—click **Connect** next to your organization to finish linking.

---

## Step 3: Link Code to Your `PWP` Tickets

Once connected, Jira automatically detects issue keys (like `PWP-6` or `PWP-11`) in your Git workflow:

* **Branch Names:** Create branches containing the issue key:
  ```bash
  git checkout -b feat/PWP-6-cielab-quantization
  ```
* **Commit Messages:** Include the key in your commit message to attach the commit to the ticket:
  ```bash
  git commit -m "PWP-6 implement CIELAB k-means spot color clustering"
  ```
* **Pull Requests:** Include `PWP-6` in the PR title to display live PR build and review statuses inside the Jira issue panel.

---

## Step 4: Automate Ticket Transitions (Optional)

You can set up Jira Automation rules so tickets move across your board automatically without manual updates:

1. Go to **Project settings** > **Automation** > **Templates** (or **Library**).
2. Enable rules under the **DevOps** category:
   * *When a branch is created* → Move issue from **To Do** to **In Progress**.
   * *When a pull request is merged* → Move issue to **Done**.

> **Tip for Smart Commits:** If you want to transition tickets or add comments straight from commit messages (e.g., `git commit -m "PWP-7 #done #comment added choke erosion"`), ensure your local `git config user.email` matches your Jira account email.