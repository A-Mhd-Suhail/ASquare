#!/bin/bash
# Double-click this file to answer the questions that let Google Gemini speak for the teacher.
cd "$(dirname "$0")" || exit 1
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
node scripts/gemini-setup.mjs
echo
read -r -p "Press Return to close this window. "
