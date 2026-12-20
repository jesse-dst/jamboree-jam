#!/bin/bash
# Deploy Jamboree Jam to Cloudflare Pages. Needs Node and a Cloudflare login (npx wrangler login once).
set -e
cd "$(dirname "$0")"
PROJECT=jamboree-jam
npx -y wrangler@latest pages project create "$PROJECT" --production-branch main 2>/dev/null || true
npx -y wrangler@latest pages deploy . --project-name "$PROJECT" --branch main --commit-dirty=true
echo "Live at: https://$PROJECT.pages.dev"
