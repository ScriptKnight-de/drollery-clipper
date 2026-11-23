#!/bin/sh
# Makes the toolbar icons from src/icons/icon.svg (needs rsvg-convert). The PNGs are committed, so this is only for changing the icon.
set -e
cd "$(dirname "$0")/.."
for size in 16 32 48 128; do rsvg-convert -w "$size" -h "$size" src/icons/icon.svg -o "src/icons/icon-$size.png"; done
