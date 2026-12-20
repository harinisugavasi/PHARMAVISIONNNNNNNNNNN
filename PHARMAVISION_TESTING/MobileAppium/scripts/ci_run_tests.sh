#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APPIUM_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
APK_PATH="${APK_PATH:-$(cd "${APPIUM_DIR}/../.." && pwd)/mobile/build/app/outputs/flutter-apk/app-debug.apk}"

if [[ -n "${GITHUB_PATH:-}" && -f "${GITHUB_PATH}" ]]; then
  while IFS= read -r p; do
    [[ -n "$p" ]] && export PATH="${p}:${PATH}"
  done < "${GITHUB_PATH}"
fi

cd "${APPIUM_DIR}"

if [[ -f "${APK_PATH}" ]]; then
  echo "Installing APK: ${APK_PATH}"
  adb install -r "${APK_PATH}"
else
  echo "ERROR: APK not found at ${APK_PATH}" >&2
  FALLBACK_REASON="APK not found at ${APK_PATH}" node utils/generateFallbackReport.js
  exit 1
fi

mkdir -p logs reports screenshots

if ! npx appium driver list --installed 2>&1 | grep -qi "uiautomator2"; then
  echo "Installing Appium UiAutomator2 driver..."
  npx appium driver install uiautomator2 >> logs/appium.log 2>&1 || true
fi

echo "Connected Android devices:"
adb devices

npx appium --log-level warn > logs/appium.log 2>&1 &
APPIUM_PID=$!
trap 'kill ${APPIUM_PID} 2>/dev/null || true' EXIT

echo "Waiting for Appium on 127.0.0.1:4723..."
for i in $(seq 1 30); do
  if curl -sf http://127.0.0.1:4723/status >/dev/null 2>&1; then
    echo "Appium is ready."
    break
  fi
  sleep 2
done

if ! curl -sf http://127.0.0.1:4723/status >/dev/null 2>&1; then
  FALLBACK_REASON="Appium failed to start on port 4723" node utils/generateFallbackReport.js
  exit 1
fi

set +e
node node_modules/@wdio/cli/bin/wdio.js run wdio.conf.js
TEST_EXIT=$?
set -e

if [[ ! -f "reports/mobile-appium-report.xlsx" ]]; then
  FALLBACK_REASON="WDIO exited with code ${TEST_EXIT} without writing report" node utils/generateFallbackReport.js
fi

exit ${TEST_EXIT}
