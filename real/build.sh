#!/bin/sh
# Assemble the realistic version. Needs ../housefight.wasm (sh ../build.sh) and npm install.
set -eu
cd "$(dirname "$0")"; MODULES=${MODULES:-$(cd .. && pwd)/node_modules}
cp "$MODULES"/three/build/three.module.min.js "$MODULES"/three/build/three.core.min.js .
NODE_PATH=$MODULES "$MODULES"/.bin/esbuild web/extras.js --bundle --format=esm --minify --external:./three.module.min.js --alias:three/examples="$MODULES/three/examples" --alias:three=./three.module.min.js --outfile=extras.min.js --log-level=warning
node -e '
const fs=require("fs"),r=f=>fs.readFileSync(f,"utf8"),b="../web/";
const js=[r(b+"1-kit.js").replace(/function rbox\([\s\S]*?\n}\n/,"function rbox(w, h, d, r = .03) { return new X.RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)) }\n"),r(b+"2-things.js").match(/const (NAMES|R|DUST|NOISE) = .*/g).join("\n"),r("web/2-things.js"),r("web/3-house.js"),r("web/4-people.js"),r(b+"5-sound.js"),r(b+"6-main.js").replace("hit[2], -.92, p)","hit[2], -.76, p)"),r("web/7-stage.js"),r("web/8-voice.js")].join("\n");
const wasm=fs.readFileSync("../housefight.wasm").toString("base64");
fs.writeFileSync("index.html",r(b+"index.src.html").replace("Cartoon look","Realistic look").replace("#d9785f","#2b2320").replace(/(<dt>E<\/dt>[^\n]*?<\/dl>)/,"$1<p class=\"credit\">People and motion capture: Microsoft Rocketbox (MIT). Sofa and plant: Darmstadt Graphics Group (CC BY 4.0). <a href=\"CREDITS.txt\">All credits</a></p>").replace("<circle id=\"ring\"","<g id=\"hitmark\" style=\"opacity:0\" stroke=\"#fff\" stroke-width=\"3\" stroke-linecap=\"round\"><path d=\"M20 20l6 6M44 20l-6 6M20 44l6-6M44 44l-6-6\"/></g><circle id=\"ring\"").replace("</style>",()=>r("web/style.css")+"</style>\n<link rel=\"icon\" href=\"data:,\">").replace(/family=Lilita[^"]*?&display/,"family=Barlow+Condensed:wght@700&family=Barlow:wght@500;600&display").replace("__WASM__",()=>wasm).replace("__JS__",()=>js));
'
for n in room things max mia; do base64 < assets/$n.glb | tr -d "\n" > assets/$n.txt; done
node -e '
const fs=require("fs"),L=JSON.parse(fs.readFileSync("voices/lines.json","utf8")),d="assets/sound/",o={};
const words=t=>t.replace(/\[[^\]]*\]\s*/g,"");
if(fs.existsSync(d))for(const f of fs.readdirSync(d).sort()){const k=f.replace(/\.mp3$/,""),m=k.match(/^(max|mia)_(.+)_(\d+)$/);o[k]={b:fs.readFileSync(d+f).toString("base64"),t:m&&words(L[m[1]][m[2]][m[3]-1])}}
fs.writeFileSync("assets/sounds.txt",JSON.stringify(o))'
