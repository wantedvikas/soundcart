#!/bin/sh
# Builds ../racer.wasm. Set BLOOD to the compiler and BLOOD_WASM_LD to a wasm-ld.
set -eu
cd "$(dirname "$0")"
B="${BLOOD:-blood}"; DB="${BLOOD_DB:-${TMPDIR:-/tmp}/racer-store}"
node pack.mjs
"$B" --db "$DB" test
"$B" --db "$DB" build racer.root -o ../racer.wasm --cdylib --target wasm32-unknown-unknown --opt z
node trim.mjs
