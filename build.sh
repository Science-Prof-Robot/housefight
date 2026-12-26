#!/bin/sh
# Check, test and compile the Blood rules, then put them in one web page.
set -eu
cd "$(dirname "$0")/game"
blood check && blood test
blood build housefight --cdylib --target wasm32-unknown-unknown -o ../housefight.wasm
cd ../web
node -e '
const fs=require("fs");
const js=fs.readdirSync(".").filter(f=>/^\d.*\.js$/.test(f)).sort().map(f=>fs.readFileSync(f,"utf8")).join("\n");
const wasm=fs.readFileSync("../housefight.wasm").toString("base64");
fs.writeFileSync("../index.html",fs.readFileSync("index.src.html","utf8").replace("__WASM__",()=>wasm).replace("__JS__",()=>js));
'
