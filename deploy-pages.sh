#!/bin/bash
# Deploy the hub to Cloudflare Pages (moshe-apps.pages.dev).
# GitHub Pages stays the mirror: big APKs (>25MB) are excluded from Pages
# and are served on moshe-apps.pages.dev by functions/apks/[name].js, which streams them from the mirror.
set -e
REPO="$(cd "$(dirname "$0")" && pwd)"
STAGE=/tmp/cfdeploy
rm -rf "$STAGE"; mkdir -p "$STAGE"
rsync -a --exclude=.git --exclude=deploy-pages.sh --exclude=functions \
  --exclude=apks/Lookout-2.0.6.apk --exclude=apks/Grab-0.2.7.apk --exclude=apks/QuickChat-0.4.4.apk --exclude=apks/QuickChat-0.5.0-test.apk --exclude=apks/QuickChat-0.5.1.apk --exclude=apks/SignalMeter-1.0.0.apk --exclude=apks/SignalMeter-1.0.1.apk \
  "$REPO/" "$STAGE/"
# Pages Functions (proxy for APKs over the 25MB cap) live in functions/; wrangler reads them from the cwd.
PROJ=/tmp/cfproj; rm -rf "$PROJ"; mkdir -p "$PROJ"; cp -r "$REPO/functions" "$PROJ/functions"
cp -r /downloads/site-work/cf/node_modules "$PROJ/node_modules" 2>/dev/null || true
cd "$PROJ"
export CLOUDFLARE_API_TOKEN=$(cat /home/sandbox/.vault/cloudflare-api-token-agent-7efc89/password)
export CLOUDFLARE_ACCOUNT_ID=b5e2db63fbd264ae41f31834baf25c16
npx wrangler pages deploy "$STAGE" --project-name moshe-apps --branch main --commit-dirty=true
