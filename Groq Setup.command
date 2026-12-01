#!/bin/bash
# Double-click this file to answer the questions that switch on the Groq AI teacher.
cd "$(dirname "$0")" || exit 1
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
node scripts/groq-setup.mjs
echo
read -r -p "Press Return to close this window. "
