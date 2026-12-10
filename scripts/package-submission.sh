#!/usr/bin/env bash
# Packages the repository for submission.
#
# The archive holds exactly the files git tracks or would track, so it carries
# no .env, no .git directory, no virtualenv, no node_modules, no build output
# and no macOS resource forks. Pass a name to change the archive's filename.
#
#   ./scripts/package-submission.sh "Northside Clinic"
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$root"

name="${1:-healthcare-dashboard}"
archive="$root/$name.zip"
rm -f "$archive"

# -X leaves out extended attributes, which is what creates the __MACOSX entries.
git ls-files -z --cached --others --exclude-standard | xargs -0 zip -qX "$archive"

printf 'Wrote %s\n' "$archive"
unzip -l "$archive" | tail -1
