#!/bin/sh
# Starts Playwright's Firefox under its own app name, for local runs on macOS.
#
# On macOS 27, Firefox started from a terminal cannot use its app-data folder
# (~/Library/Application Support/Firefox): it stops with "Could not find
# profile folder", even with its own -profile. Under another app name it uses
# another folder and starts. playwright.config.ts uses this script as Firefox's
# executable and puts the real one in LEVIT_FIREFOX.
# https://github.com/microsoft/playwright/issues/42768
set -eu

firefox="${LEVIT_FIREFOX:?LEVIT_FIREFOX must name the Firefox of Playwright}"
if [ ! -x "$firefox" ]; then
  echo "No Firefox at $firefox. Run: npx playwright install firefox" >&2
  exit 1
fi
resources="$(dirname "$firefox")/../Resources"
# Firefox takes the folder of the -app file as its app folder, so the renamed
# copy sits in the app folder, next to the app's resources.
ini="$resources/browser/levit-application.ini"
# Written aside and moved into place, so browsers starting together never read
# a half-written file.
sed -e 's/^Name=.*/Name=PlaywrightFirefox/' -e 's/^Vendor=.*/Vendor=Playwright/' \
  "$resources/application.ini" > "$ini.$$"
mv -f "$ini.$$" "$ini"
# -app must come first.
exec "$firefox" -app "$ini" "$@"
