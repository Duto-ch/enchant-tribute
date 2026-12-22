#!/bin/bash
# Builds the Rust rules into game/rules.wasm (committed: GitHub Pages serves game/ without a build step).
# Needs: rustup target add wasm32-unknown-unknown
cd "$(dirname "$0")" && cargo build --release --locked --target wasm32-unknown-unknown && cp target/wasm32-unknown-unknown/release/rules.wasm ../game/rules.wasm && ls -l ../game/rules.wasm
