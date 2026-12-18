#!/bin/sh
set -eu
cd "$(dirname "$0")"
npm run bootstrap
if [ "${1:-}" = "--test" ]; then
  npm run setup:browsers
  npm test
fi
