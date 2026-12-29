#!/usr/bin/env bash
# One-time AWS setup for both Codivia backends (codivia-tool and codivia-home). Run it in AWS CloudShell.
#   bash aws-setup.sh                      create the roles and image repositories (safe to run again)
#   bash aws-setup.sh env tool tool.env    save the tool backend's settings in Secrets Manager
#   bash aws-setup.sh env home home.env    save the website backend's settings in Secrets Manager
#   bash aws-setup.sh timeout              after the first deploy: let long requests (AI analysis) finish
set -euo pipefail

export AWS_REGION=ap-south-1 AWS_DEFAULT_REGION=ap-south-1 AWS_PAGER=""
GITHUB_OWNER=branforgeagency-web
IDLE_SECONDS=240 # the backends keep connections open for 250 s: that must stay the longer one

app_of() { case "$1" in tool) echo codivia-tool-api ;; home) echo codivia-home-api ;; *) echo "Use tool or home" >&2; exit 1 ;; esac; }

role() { # name, trust policy
  if aws iam get-role --role-name "$1" >/dev/null 2>&1; then
    aws iam update-assume-role-policy --role-name "$1" --policy-document "$2"
  else
    aws iam create-role --role-name "$1" --assume-role-policy-document "$2" >/dev/null
  fi
  echo "role        $1"
}

service_trust() { echo '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"'"$1"'"},"Action":"sts:AssumeRole"}]}'; }

setup() {
  local account oidc managed=arn:aws:iam::aws:policy/service-role
  account=$(aws sts get-caller-identity --query Account --output text)
  oidc="arn:aws:iam::$account:oidc-provider/token.actions.githubusercontent.com"

  role codivia-ecs-execution "$(service_trust ecs-tasks.amazonaws.com)"
  aws iam attach-role-policy --role-name codivia-ecs-execution --policy-arn $managed/AmazonECSTaskExecutionRolePolicy
  aws iam put-role-policy --role-name codivia-ecs-execution --policy-name read-settings --policy-document \
    '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Action":"secretsmanager:GetSecretValue","Resource":"arn:aws:secretsmanager:'$AWS_REGION:$account':secret:codivia/*"}]}'

  role codivia-ecs-infrastructure "$(service_trust ecs.amazonaws.com)"
  aws iam attach-role-policy --role-name codivia-ecs-infrastructure --policy-arn $managed/AmazonECSInfrastructureRoleforExpressGatewayServices

  aws iam get-open-id-connect-provider --open-id-connect-provider-arn "$oidc" >/dev/null 2>&1 ||
    aws iam create-open-id-connect-provider --url https://token.actions.githubusercontent.com --client-id-list sts.amazonaws.com >/dev/null

  github_role codivia-tool-api codivia-tool rebuild "$account" "$oidc"
  github_role codivia-home-api codivia-home dev "$account" "$oidc"

  echo
  echo "Done. In both GitHub repositories add the Actions variable AWS_ACCOUNT_ID = $account"
}

github_role() { # app, repository, branch, account, oidc provider: only that branch can deploy, and only its own app's image and settings
  local app=$1 repo=$2 ref="ref:refs/heads/$3" account=$4 oidc=$5
  aws ecr describe-repositories --repository-names "$app" >/dev/null 2>&1 ||
    aws ecr create-repository --repository-name "$app" --image-scanning-configuration scanOnPush=true >/dev/null
  aws ecr put-lifecycle-policy --repository-name "$app" --lifecycle-policy-text \
    '{"rules":[{"rulePriority":1,"selection":{"tagStatus":"any","countType":"imageCountMoreThan","countNumber":10},"action":{"type":"expire"}}]}' >/dev/null
  echo "repository  $app"

  # Second form: GitHub adds numeric ids to the names for repositories created or renamed after July 2026.
  role "$app-github-deploy" '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Federated":"'"$oidc"'"},"Action":"sts:AssumeRoleWithWebIdentity","Condition":{"StringEquals":{"token.actions.githubusercontent.com:aud":"sts.amazonaws.com"},"StringLike":{"token.actions.githubusercontent.com:sub":["repo:'"$GITHUB_OWNER/$repo:$ref"'","repo:'"$GITHUB_OWNER@*/$repo@*:$ref"'"]}}}]}'
  aws iam put-role-policy --role-name "$app-github-deploy" --policy-name deploy --policy-document '{"Version":"2012-10-17","Statement":[
    {"Effect":"Allow","Action":"ecr:GetAuthorizationToken","Resource":"*"},
    {"Effect":"Allow","Action":["ecr:BatchCheckLayerAvailability","ecr:BatchGetImage","ecr:GetDownloadUrlForLayer","ecr:InitiateLayerUpload","ecr:UploadLayerPart","ecr:CompleteLayerUpload","ecr:PutImage"],"Resource":"arn:aws:ecr:'"$AWS_REGION:$account:repository/$app"'"},
    {"Effect":"Allow","Action":"secretsmanager:GetSecretValue","Resource":"arn:aws:secretsmanager:'"$AWS_REGION:$account:secret:codivia/$app"'-*"},
    {"Effect":"Allow","Action":["ecs:CreateCluster","ecs:RegisterTaskDefinition","ecs:CreateExpressGatewayService","ecs:UpdateExpressGatewayService","ecs:DescribeExpressGatewayService","ecs:DescribeClusters","ecs:DescribeServices","ecs:UpdateService","ecs:ListServiceDeployments","ecs:DescribeServiceDeployments"],"Resource":"*"},
    {"Effect":"Allow","Action":"iam:PassRole","Resource":["arn:aws:iam::'"$account"':role/codivia-ecs-execution","arn:aws:iam::'"$account"':role/codivia-ecs-infrastructure"],"Condition":{"StringEquals":{"iam:PassedToService":["ecs.amazonaws.com","ecs-tasks.amazonaws.com"]}}}
  ]}'
}

save_env() { # tool|home, .env file
  local app name
  app=$(app_of "$1"); name="codivia/$app"
  json=$(mktemp) # not local: the clean-up below runs after this function has ended
  trap 'rm -f "$json"' EXIT
  python3 - "$1" "$2" > "$json" <<'PY'
import json, re, sys

app, path = sys.argv[1:]
values = {}
for line in open(path, encoding="utf-8-sig"):
    m = re.match(r"\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$", line)
    if not m:
        continue
    key, value = m.groups()
    quoted = re.match(r"""(['"`])(.*)\1\s*(?:#.*)?$""", value)
    value = quoted.group(2) if quoted else re.sub(r"\s*#.*$", "", value)
    if value and key not in ("PORT", "NODE_ENV"):  # both are set in the Dockerfile
        values[key] = value

required = {
    "tool": ["MONGODB_URL", "JWT_ACCESS_SECRET", "JWT_REFRESH_SECRET", "CORS_ORIGIN"],
    "home": ["MONGODB_URL", "JWT_ACCESS_SECRET", "JWT_REFRESH_SECRET", "CLIENT_URL"],
}[app]
missing = [k for k in required if k not in values]
if missing:
    sys.exit("Not saved. Missing in " + path + ": " + ", ".join(missing))
for key, value in values.items():
    if "localhost" in value or "127.0.0.1" in value:
        print("WARNING: " + key + " still points to localhost", file=sys.stderr)
    if "onrender.com" in value:
        print("WARNING: " + key + " still points to Render", file=sys.stderr)
print("Settings: " + ", ".join(sorted(values)), file=sys.stderr)
json.dump(values, sys.stdout)
PY
  if aws secretsmanager describe-secret --secret-id "$name" >/dev/null 2>&1; then
    aws secretsmanager put-secret-value --secret-id "$name" --secret-string "file://$json" >/dev/null
  else
    aws secretsmanager create-secret --name "$name" --secret-string "file://$json" >/dev/null
  fi
  echo "Saved to $name. Run the deploy again to use it, then delete $2 from CloudShell."
}

raise_timeout() {
  local groups arns
  groups=$(aws ecs describe-services --cluster default --services codivia-tool-api codivia-home-api \
    --query 'services[].loadBalancers[].targetGroupArn' --output text)
  [ -n "$groups" ] && [ "$groups" != None ] && arns=$(aws elbv2 describe-target-groups --target-group-arns $groups \
    --query 'TargetGroups[].LoadBalancerArns[]' --output text | tr '\t' '\n' | sort -u) || arns=
  if [ -z "$arns" ]; then
    echo "Load balancer not found. Set it by hand: EC2 > Load Balancers > (the Express one) > Attributes > Idle timeout = $IDLE_SECONDS" >&2
    exit 1
  fi
  for arn in $arns; do
    aws elbv2 modify-load-balancer-attributes --load-balancer-arn "$arn" --attributes Key=idle_timeout.timeout_seconds,Value=$IDLE_SECONDS >/dev/null
    echo "Idle timeout $IDLE_SECONDS s: $arn"
  done
}

case "${1:-setup}" in
  setup) setup ;;
  env) [ $# -eq 3 ] || { echo "Usage: bash aws-setup.sh env tool|home file.env" >&2; exit 1; }; save_env "$2" "$3" ;;
  timeout) raise_timeout ;;
  *) sed -n '2,7p' "$0"; exit 1 ;;
esac
