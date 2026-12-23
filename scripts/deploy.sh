#!/usr/bin/env bash
set -euo pipefail

PROJECT_ID="${PROJECT_ID:-lunar-truck-04flp}"
SERVICE_NAME="${SERVICE_NAME:-jin-qu-cai-ge-wang}"
REGION="${REGION:-asia-south1}"

echo "Deploying ${SERVICE_NAME} to Cloud Run (${PROJECT_ID} / ${REGION})..."

CLOUDSDK_CORE_INTERACTIVE_UX_STYLE=OFF gcloud alpha run deploy "${SERVICE_NAME}" \
  --project="${PROJECT_ID}" \
  --source . --no-build --base-image=nodejs22 --run-upload \
  --region="${REGION}" --allow-unauthenticated \
  --max=1 --no-cpu-boost \
  --labels=managed-by=antigravity --quiet

echo "Done!"
