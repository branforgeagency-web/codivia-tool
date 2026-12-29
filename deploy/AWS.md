# Moving both Codivia backends from Render to AWS ECS

Region: Mumbai (`ap-south-1`). Each backend is one ECS Express Mode service; both share one load balancer.

| Repository | Service | Deploys on push to | Settings (Secrets Manager) |
|---|---|---|---|
| codivia-tool (`backend/`) | `codivia-tool-api` | `rebuild` | `codivia/codivia-tool-api` |
| codivia-home (`server/`) | `codivia-home-api` | `dev` | `codivia/codivia-home-api` |

## 1. First deploy (Render keeps running)

1. AWS Console, region Mumbai, open **CloudShell**. Upload `deploy/aws-setup.sh`, then `bash aws-setup.sh`.
2. Save each backend's live environment variables as `tool.env` and `home.env` (from the current host, not the local `.env`), upload them, then:
   ```
   bash aws-setup.sh env tool tool.env
   bash aws-setup.sh env home home.env
   rm tool.env home.env
   ```
   `PORT` and `NODE_ENV` are left out on purpose: the Dockerfile sets them.
3. GitHub, in both repositories: Settings > Secrets and variables > Actions > Variables > `AWS_ACCOUNT_ID` (printed in step 1).
4. MongoDB Atlas > Network Access: `0.0.0.0/0` must be allowed (the servers' IP addresses change).
5. Push both branches. The API address is in the summary of each GitHub Actions run.
6. CloudShell: `bash aws-setup.sh timeout`. Without it, an AI analysis longer than 60 seconds fails.
7. Open `<address>/health` for both: it must answer `200`.

## 2. Switch over

`TOOL` / `HOME` = the new addresses, both ending in `/api/v1`.

| Where | Setting | New value |
|---|---|---|
| Secret `codivia/codivia-tool-api` | `HOME_API_URL` | `HOME` |
| Secret `codivia/codivia-home-api` | `CODIVIA_TOOL_API_URL` | `TOOL` |
| AWS Amplify (codivia-tool frontend) | `VITE_API_BASE_URL`, then redeploy | `TOOL` |
| Host of the codivia-home website | `VITE_API_BASE_URL`, then redeploy | `HOME` |
| Razorpay > Webhooks | Webhook URL (same secret) | `HOME/payment/webhook` |
| ThoughtFlows backend | Codivia API address | `TOOL` |

`CORS_ORIGIN` (tool) and `CLIENT_URL` (home) must list the live website addresses. After changing a secret, deploy again.

Check sign-in, a payment, an upload, an email and an AI analysis. Then suspend the Render services, and delete them after a few quiet days.

## 3. Day to day

- **Deploy:** push to the branch above. A release that fails its health check does not replace the running one.
- **Change a setting:** edit the secret in Secrets Manager (Mumbai), then GitHub > Actions > last run > Re-run all jobs. Give a removed setting no key at all, not an empty value.
- **Logs:** ECS > Clusters > default > the service > Logs.
- **Go back:** GitHub > Actions > an older run > Re-run all jobs.
- **One server each:** sign-in and upload limits are counted in memory. Raise `max-task-count` in the workflow only after moving them to a shared store.
- **Seeds** run from a developer machine. The CMS fee files (`src/data/RVU*`) are not in the image.
