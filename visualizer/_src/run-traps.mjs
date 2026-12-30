#!/usr/bin/env node
/**
 * Valentine self-test. Not the shop tool. Run from repo:
 *   node visualizer/_src/run-traps.mjs
 * Uses system Chrome against a local static server of visualizer/.
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const VIZ = path.resolve(__dirname, "..");
const ROOT = path.resolve(VIZ, "..");
const results = [];
function rec(id, ok, detail) {
  results.push({ id, ok, detail: String(detail || "") });
  console.log(`${ok ? "PASS" : "FAIL"}  ${id}  ${detail || ""}`);
}

const PLATES = {
  "durango_front.png": "01bddafae607ecb12221e7b1b4fe2fed72bd0eae99b23abc2e04fdf4339fecc3",
  "durango_right.png": "413b56eb4e909d21d832d7aae46499b9f9ef4ba0dcb33ba416de2d7400c58a07",
  "durango_rear.png": "c4eabbf1e566689b92ec8779a6004136882c8128636fffa9ca6905e8b2eb9177",
  "durango_rear_open.png": "36b21bda34aaf842bbb3a47387665a1e9ff6999e2a34f4e837686311938719d2",
  "durango_left.png": "8abc54e8d007fa3096acac73a6b6c81884e5edd9688ca6f2da01a5848c798acd",
  "durango_hero.png": "a06b6bda7638ea2bbacda566d3b45a34482e3a07e4645baa0fab7a050c22c31d",
};

/* Every Durango / Silverado / F-150 plate as of PR #2 head f56452a. */
const EXISTING_PLATES = {
  "durango_front.png": "01bddafae607ecb12221e7b1b4fe2fed72bd0eae99b23abc2e04fdf4339fecc3",
  "durango_front_black.png": "76d9630e54e48fdc84d075b29ef17aa913c1a14af044ec17d3d203a4e9db8da9",
  "durango_hero.png": "a06b6bda7638ea2bbacda566d3b45a34482e3a07e4645baa0fab7a050c22c31d",
  "durango_hero_black.png": "abe3654a0f0dadc8e0d2873d018afa2dead3d2e5a5c217a827083d99bdb43b75",
  "durango_left.png": "8abc54e8d007fa3096acac73a6b6c81884e5edd9688ca6f2da01a5848c798acd",
  "durango_left_black.png": "7dcfa6910a5697c902d598a5c173aa41f7c1cbadd3f7eb1ee278b133ba6eba1d",
  "durango_rear.png": "c4eabbf1e566689b92ec8779a6004136882c8128636fffa9ca6905e8b2eb9177",
  "durango_rear_black.png": "aa48258ec1fc3032b30db916cb8467ac0f8dee20fc9f4b08fe2a3744c14553a5",
  "durango_rear_open.png": "36b21bda34aaf842bbb3a47387665a1e9ff6999e2a34f4e837686311938719d2",
  "durango_rear_open_black.png": "f88409bdfa06fe0df67ebb6d1c62d3a2ad5d19eeb181990901040e62e6891146",
  "durango_right.png": "413b56eb4e909d21d832d7aae46499b9f9ef4ba0dcb33ba416de2d7400c58a07",
  "durango_right_black.png": "affff75063611cb69a31886d4f3872f7f0ae68c880f024406c27fd2c7fda7141",
  "f150_front.png": "d288a9faa2b1d48c1e9f654eabcfbdc3150fbba58949539bb05041e203b47d58",
  "f150_front_black.png": "4d97a67d39287a3c88a9addbe62c60d4391a1a5d16cfb1f4b590c0d9b9c70225",
  "f150_left.png": "0727ca95c877219f9dc24719064523c0b74993cfcb6745a56841bc56ff1795d9",
  "f150_left_black.png": "be4bfff0268221613c7c6cc5fcdbabcf59991b6a9477ea4a3956e6d3751a5170",
  "f150_rear.png": "912d99892139d5c2bfa5b901579f92936457a04e46730f3781f49ff2a9a42d7d",
  "f150_rear_black.png": "483e24d6fdbeb07f8276a955e22ed5bacba4a780bea371057f9f008401a70400",
  "f150_right.png": "a5728480b3a6e986ea0163752f9014a84317220a190704b9c863edefc354994c",
  "f150_right_black.png": "02c6a432f5923cabd777e43c9a7b5ee50df293b4005802e0e905d2033ee4e986",
  "silverado_front.png": "a03b88f03e6b72f0010eee78bb30dcffb231a5c157d8219ef6ee184bbab4821b",
  "silverado_front_black.png": "c8476c6dad642b14b1a3acaed87be33d4651986fba346eebaf8c7ccd8882d86f",
  "silverado_left.png": "4e2021a33ac80e667cfdc3e2cc1aba97b71789eeb55897745888cb6819b750aa",
  "silverado_left_black.png": "6a40b28e10f25a52b098f50d58b458f9c175f87ddf0b9f12b40bb8b52de3ccbd",
  "silverado_rear.png": "335cbebf504aabee11baca2a9c42f6a13949cd5130e40bb1c7b79d266178f1b3",
  "silverado_rear_black.png": "645d2efa5b6fa1b5abd02ef2b4c2ab8c0e7cd17487e1eecfaee4d834c8ecd712",
  "silverado_right.png": "365b43023f82f585c03f4277a2904d40f3f5a24e90a2928297d869c80be6cf55",
  "silverado_right_black.png": "8ceabd6b820d467519235f08f59c63eb1f8ddaee53ed111c9739fe277d853e40",
};

/* PIU white plates, byte-copied from 9z2zc74skw-dev/piu-lighting-visualizer@b95061d client/public/. */
const PIU_SOURCE_PLATES = {
  "piu_front.png": "b1251abfc0aa138d63e5e791131933ef480fed70f48de2d0cf28c804950edb84",
  "piu_rear.png": "3474d652ac45f4c9308d3f28d325cbe928717e9c509738fa5859fb195a901eb4",
  "piu_rear_open.png": "e75e8c2969316846a85ad85119b1a83a2c1d1e58346dac550d5928c661febf85",
  "piu_left.png": "402e940f8b476a46674ccd3e0cdf777bb626cc4ca8a8a5b73d2ff48b52a4ded8",
  "piu_right.png": "fd1a51afd0da8bd40760209cab3534677998afed31841ea783f4a3ddbf1c799a",
  "piu_hero.png": "6d4a66dd62b0eb8412651c278232f8ba6036922ee669661f0dc506994e6b6c3b",
};

const PIU_VIEW_IDS = ["front", "rear", "rear_open", "left", "right", "hero"];

/* Plate-fraction points on glass and on tire/wheel, per PIU file (unmirrored). */
const PIU_SAMPLES = {
  front: { glass: [[0.50, 0.26], [0.36, 0.28]], tire: [[0.115, 0.78], [0.885, 0.78]] },
  rear: { glass: [[0.50, 0.27], [0.38, 0.28]], tire: [[0.125, 0.79], [0.875, 0.79]] },
  rear_open: { glass: [[0.50, 0.41], [0.40, 0.42]], tire: [[0.205, 0.86], [0.795, 0.86]] },
  left: { glass: [[0.42, 0.36], [0.60, 0.36]], tire: [[0.22, 0.64], [0.73, 0.64]] },
  right: { glass: [[0.42, 0.36], [0.60, 0.36]], tire: [[0.20, 0.64], [0.73, 0.64]] },
  hero: { glass: [[0.48, 0.30], [0.66, 0.30]], tire: [[0.53, 0.70], [0.83, 0.63]] },
};

function sha256(p) {
  return crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex");
}

function mime(p) {
  if (p.endsWith(".html")) return "text/html; charset=utf-8";
  if (p.endsWith(".json")) return "application/json";
  if (p.endsWith(".png")) return "image/png";
  if (p.endsWith(".js") || p.endsWith(".mjs")) return "text/javascript";
  if (p.endsWith(".css")) return "text/css";
  return "application/octet-stream";
}

function startServer() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const u = decodeURIComponent((req.url || "/").split("?")[0]);
      let rel = u === "/" ? "/index.html" : u;
      const fp = path.normalize(path.join(VIZ, rel));
      if (!fp.startsWith(VIZ)) { res.writeHead(403); res.end(); return; }
      fs.readFile(fp, (err, buf) => {
        if (err) { res.writeHead(404); res.end("404 " + rel); return; }
        res.writeHead(200, { "content-type": mime(fp), "cache-control": "no-store" });
        res.end(buf);
      });
    });
    srv.listen(0, "127.0.0.1", () => resolve(srv));
  });
}

function sideGlassLedCounts() {
  /* Mid-cabin upper glass / B-pillar. OEM tail is outboard; this band must stay 0. */
  const plates = [
    "durango_left.png", "durango_left_black.png",
    "durango_right.png", "durango_right_black.png",
  ].map((n) => path.join(VIZ, n)).filter((p) => fs.existsSync(p));
  const py = [
    "from PIL import Image",
    "import json, sys",
    "out=[]",
    "for p in sys.argv[1:]:",
    "    im=Image.open(p).convert('RGBA'); w,h=im.size; px=im.load(); n=0",
    "    y0,y1,x0,x1=(int(h*0.325), int(h*0.420), int(w*0.32), int(w*0.62))",
    "    for y in range(y0, y1):",
    "        for x in range(x0, x1):",
    "            r,g,b,a=px[x,y]",
    "            if a<40: continue",
    "            mx=max(r,g,b); mn=min(r,g,b)",
    "            if mx<110 or mx-mn<80: continue",
    "            red=r>150 and r>b+55 and r>g+35",
    "            blu=b>150 and b>r+55 and b>g+20",
    "            if red or blu: n+=1",
    "    out.append({'file':p.rsplit('/',1)[-1],'led':n,'w':w,'h':h})",
    "print(json.dumps(out))",
  ].join("\n");
  const r = spawnSync("python3", ["-c", py, ...plates], { encoding: "utf8", maxBuffer: 4 * 1024 * 1024 });
  if (r.status !== 0) return { ok: false, err: (r.stderr || r.stdout || "python fail").slice(0, 240) };
  try {
    const rows = JSON.parse(r.stdout || "[]");
    const maxLed = rows.reduce((m, x) => Math.max(m, x.led || 0), 0);
    return { ok: true, maxLed, detail: rows.map((x) => x.file + "=" + x.led).join(" ") };
  } catch (e) {
    return { ok: false, err: String(e.message || e) };
  }
}

function bPillarRedCount(imgPath) {
  /* Screenshot of #stage. Fail a compact red scrap in the side-glass / B-pillar band. */
  if (!imgPath || !fs.existsSync(imgPath)) return { ok: false, n: -1, err: "missing " + imgPath };
  const py = [
    "from PIL import Image",
    "import sys",
    "im=Image.open(sys.argv[1]).convert('RGB')",
    "w,h=im.size; px=im.load(); n=0",
    "x0,x1,y0,y1=int(w*0.32),int(w*0.62),int(h*0.375),int(h*0.430)",
    "for y in range(y0,y1):",
    "    for x in range(x0,x1):",
    "        r,g,b=px[x,y]; mx=max(r,g,b); mn=min(r,g,b)",
    "        if mx<110 or mx-mn<80: continue",
    "        if r>150 and r>b+55 and r>g+35: n+=1",
    "print(n)",
  ].join("\n");
  const r = spawnSync("python3", ["-c", py, imgPath], { encoding: "utf8" });
  if (r.status !== 0) return { ok: false, n: -1, err: (r.stderr || r.stdout || "python fail").slice(0, 200) };
  const n = Number.parseInt(String(r.stdout || "").trim(), 10);
  if (Number.isNaN(n)) return { ok: false, n: -1, err: "parse " + String(r.stdout).slice(0, 80) };
  return { ok: n <= 15, n };
}

function plateLedCounts() {
  /* Front + Hero roof-contact band only. Rear CHMSL / taillights are OEM red, not ALGT. */
  const plates = [
    "durango_front.png", "durango_front_black.png",
    "durango_hero.png", "durango_hero_black.png",
  ].map((n) => path.join(VIZ, n)).filter((p) => fs.existsSync(p));
  const py = [
    "from PIL import Image",
    "import json, sys",
    "out=[]",
    "for p in sys.argv[1:]:",
    "    im=Image.open(p).convert('RGB'); w,h=im.size; px=im.load(); n=0",
    "    y0,y1,x0,x1=(int(h*0.228), int(h*0.268), int(w*0.22), int(w*0.78))",
    "    for y in range(y0, y1):",
    "        for x in range(x0, x1):",
    "            r,g,b=px[x,y]; mx=max(r,g,b); mn=min(r,g,b)",
    "            if mx<110 or mx-mn<80: continue",
    "            red=r>150 and r>b+55 and r>g+35",
    "            blu=b>150 and b>r+55 and b>g+20",
    "            if red or blu: n+=1",
    "    out.append({'file':p.rsplit('/',1)[-1],'led':n,'w':w,'h':h})",
    "print(json.dumps(out))",
  ].join("\n");
  const r = spawnSync("python3", ["-c", py, ...plates], { encoding: "utf8", maxBuffer: 4 * 1024 * 1024 });
  if (r.status !== 0) return { ok: false, err: (r.stderr || r.stdout || "python fail").slice(0, 240) };
  try {
    const rows = JSON.parse(r.stdout || "[]");
    const maxLed = rows.reduce((m, x) => Math.max(m, x.led || 0), 0);
    return { ok: true, maxLed, detail: rows.map((x) => x.file + "=" + x.led).join(" ") };
  } catch (e) {
    return { ok: false, err: String(e.message || e) };
  }
}

function fxLookScan() {
  /* HEAD 200 is not a look check. Fail 623-byte / square product-card thumbs. */
  const py = [
    "from PIL import Image",
    "import os, json, sys",
    "fx=sys.argv[1]",
    "rows=[]; fail=[]",
    "for n in sorted(os.listdir(fx)):",
    "    if not n.startswith('fx_dyna') or not n.endswith('.png'): continue",
    "    p=os.path.join(fx,n); sz=os.path.getsize(p)",
    "    im=Image.open(p).convert('RGBA'); w,h=im.size; px=im.load()",
    "    corners=[px[0,0][3], px[w-1,0][3], px[0,h-1][3], px[w-1,h-1][3]]",
    "    asp=w/max(h,1.0)",
    "    if '1ft' in n: asp_ok=10.5<=asp<=14.5",
    "    elif '2ft' in n: asp_ok=21<=asp<=26",
    "    elif '5ft' in n: asp_ok=52<=asp<=61",
    "    elif '6ft' in n: asp_ok=63<=asp<=73",
    "    else: asp_ok=asp>=10",
    "    yellow=0; opaque=0",
    "    for y in range(h):",
    "        for x in range(w):",
    "            r,g,b,a=px[x,y]",
    "            if a>200: opaque+=1",
    "            if a>200 and r>180 and g>150 and b<110: yellow+=1",
    "    yf=yellow/max(opaque,1)",
    "    ok=(sz>8000 and asp_ok and h<=90 and w>=400 and max(corners)<16 and yf<0.12)",
    "    rows.append({'file':n,'bytes':sz,'w':w,'h':h,'asp':round(asp,2),'cornerA':corners,'yellow':yellow,'yf':round(yf,4),'ok':ok})",
    "    if not ok: fail.append(n+' sz='+str(sz)+' '+str(w)+'x'+str(h)+' yf='+str(round(yf,4))+' cA='+str(max(corners)))",
    "print(json.dumps({'ok':len(fail)==0 and len(rows)>=8,'n':len(rows),'fail':fail,'minBytes':min((r['bytes'] for r in rows), default=0),'maxH':max((r['h'] for r in rows), default=0)}))",
  ].join("\n");
  const r = spawnSync("python3", ["-c", py, path.join(VIZ, "fx")], { encoding: "utf8", maxBuffer: 2 * 1024 * 1024 });
  if (r.status !== 0) return { ok: false, detail: (r.stderr || r.stdout || "python fail").slice(0, 240) };
  try {
    const j = JSON.parse(r.stdout || "{}");
    return { ok: !!j.ok, detail: JSON.stringify(j) };
  } catch (e) {
    return { ok: false, detail: String(e.message || e) };
  }
}

function catalogFxLookScan() {
  /* Catalog lighting SKUs must wire photographic piu art, not CGI thumbs. */
  const html = fs.readFileSync(path.join(VIZ, "index.html"), "utf8");
  const py = [
    "from PIL import Image",
    "import os, json, sys, re",
    "fx, html_path = sys.argv[1], sys.argv[2]",
    "html=open(html_path).read()",
    "need=[('MPS63U-RBW','fx_mps63_rb.png'),('MPS123U-RBW','fx_mps123_rb.png'),",
    "      ('SIFMJS','fx_ils_rb.png'),('XSM2-BRW-US','fx_xsm2_rb.png'),",
    "      ('416309-RBW-SMK','fx_round_smk_rb.png'),('MPSW9-BW','fx_mpsw9_rb.png'),",
    "      ('DYNA-1','fx_dyna_1ft_rb.png'),('STICK-RB','fx_stick_rb.png'),",
    "      ('ALGT53JX-P3LB','fx_algt_max.png')]",
    "fail=[]; rows=[]",
    "banned=['fx_mps_wide','fx_mps_small','fx_round_smk.png']",
    "for b in banned:",
    "    if b=='fx_round_smk.png':",
    "        if re.search(r'fx:\"fx_round_smk\\.png\"', html): fail.append('catalog still wires CGI fx_round_smk.png')",
    "    elif b in html: fail.append('catalog still mentions '+b)",
    "for sku, name in need:",
    "    if 'fx:\"'+name+'\"' not in html and \"fx:'\"+name+\"'\" not in html:",
    "        fail.append(sku+' not wired to '+name); continue",
    "    p=os.path.join(fx,name)",
    "    if not os.path.exists(p): fail.append('missing '+name); continue",
    "    sz=os.path.getsize(p); im=Image.open(p).convert('RGBA'); w,h=im.size; px=im.load()",
    "    corners=[px[0,0][3], px[w-1,0][3], px[0,h-1][3], px[w-1,h-1][3]]",
    "    ok=sz>8000 and w>=120 and h>=40 and max(corners)<16",
    "    rows.append({'file':name,'bytes':sz,'w':w,'h':h,'ok':ok})",
    "    if not ok: fail.append(name+' sz='+str(sz)+' '+str(w)+'x'+str(h)+' cA='+str(max(corners)))",
    "print(json.dumps({'ok':len(fail)==0,'fail':fail,'n':len(rows)}))",
  ].join("\n");
  const r = spawnSync("python3", ["-c", py, path.join(VIZ, "fx"), path.join(VIZ, "index.html")], {
    encoding: "utf8",
    maxBuffer: 2 * 1024 * 1024,
  });
  if (r.status !== 0) return { ok: false, detail: (r.stderr || r.stdout || "python fail").slice(0, 240) };
  try {
    const j = JSON.parse(r.stdout || "{}");
    return { ok: !!j.ok, detail: JSON.stringify(j) };
  } catch (e) {
    return { ok: false, detail: String(e.message || e) };
  }
}

function mpsw9WhiteScan() {
  /* Pixels outside the lit lens. Housing is the dark bezel; flood from the image
     edge through everything that is not housing. White LED cores sit inside that
     ring and do not count. Fail if more than 5% of opaque pixels out there are
     near-white (all RGB > 220) or the light-gray datasheet surround (sat < 40
     and every channel > 120 — the leftover block sits near 150, so a pure >220
     test would miss it). */
  const py = [
    "from PIL import Image",
    "import os, json, sys",
    "fx=sys.argv[1]",
    "names=['fx_mpsw9_rb.png','fx_mpsw9_bw.png','fx_mpsw9_rw.png','fx_mpsw9_rbw.png']",
    "rows=[]; fail=[]",
    "for n in names:",
    "    p=os.path.join(fx,n)",
    "    if not os.path.exists(p):",
    "        fail.append('missing '+n); continue",
    "    im=Image.open(p).convert('RGBA'); w,h=im.size; px=im.load()",
    "    housing=[[False]*w for _ in range(h)]",
    "    opaque=0",
    "    for y in range(h):",
    "        for x in range(w):",
    "            r,g,b,a=px[x,y]",
    "            if a<20: continue",
    "            opaque+=1",
    "            lum=(r+g+b)/3.0; sat=max(r,g,b)-min(r,g,b)",
    "            if lum<95 and sat<80: housing[y][x]=True",
    "    dil=[[False]*w for _ in range(h)]",
    "    for y in range(h):",
    "        for x in range(w):",
    "            if not housing[y][x]: continue",
    "            for dy in (-1,0,1):",
    "                for dx in (-1,0,1):",
    "                    yy=y+dy; xx=x+dx",
    "                    if 0<=yy<h and 0<=xx<w: dil[yy][xx]=True",
    "    outside=[[False]*w for _ in range(h)]",
    "    stack=[(x,0) for x in range(w)]+[(x,h-1) for x in range(w)]+[(0,y) for y in range(h)]+[(w-1,y) for y in range(h)]",
    "    while stack:",
    "        x,y=stack.pop()",
    "        if x<0 or y<0 or x>=w or y>=h or outside[y][x] or dil[y][x]: continue",
    "        outside[y][x]=True",
    "        stack.append((x+1,y)); stack.append((x-1,y)); stack.append((x,y+1)); stack.append((x,y-1))",
    "    near=0; gray=0",
    "    for y in range(h):",
    "        for x in range(w):",
    "            r,g,b,a=px[x,y]",
    "            if a<20 or not outside[y][x]: continue",
    "            sat=max(r,g,b)-min(r,g,b)",
    "            if r>220 and g>220 and b>220: near+=1",
    "            elif sat<40 and min(r,g,b)>120: gray+=1",
    "    bad=near+gray",
    "    frac=bad/float(max(opaque,1))",
    "    ok=frac<=0.05",
    "    rows.append({'file':n,'w':w,'h':h,'opaque':opaque,'nearWhiteOutside':near,'grayOutside':gray,'frac':round(frac,4),'ok':ok})",
    "    if not ok: fail.append(n+' '+str(round(frac*100,2))+'%')",
    "print(json.dumps({'ok':len(fail)==0 and len(rows)==4,'fail':fail,'rows':rows}))",
  ].join("\n");
  const r = spawnSync("python3", ["-c", py, path.join(VIZ, "fx")], { encoding: "utf8", maxBuffer: 2 * 1024 * 1024 });
  if (r.status !== 0) return { ok: false, detail: (r.stderr || r.stdout || "python fail").slice(0, 400) };
  try {
    const j = JSON.parse(r.stdout || "{}");
    return { ok: !!j.ok, rows: j.rows, fail: j.fail, detail: JSON.stringify(j) };
  } catch (e) {
    return { ok: false, detail: String(e.message || e) };
  }
}

function spriteAlphaFacts(file) {
  const py = [
    "from PIL import Image",
    "import json, sys",
    "im=Image.open(sys.argv[1]).convert('RGBA')",
    "w,h=im.size; px=im.load()",
    "op=[[False]*w for _ in range(h)]",
    "semi=0; opaque=0",
    "red=blue=white=amber=0",
    "for y in range(h):",
    "    for x in range(w):",
    "        r,g,b,a=px[x,y]",
    "        if 10<a<200: semi+=1",
    "        if a>128:",
    "            opaque+=1; op[y][x]=True",
    "            if r>160 and g>120 and g>b+40 and r>b+50: amber+=1",
    "            elif r>180 and g>180 and b>170: white+=1",
    "            elif r>140 and r>g+30 and r>b+30: red+=1",
    "            elif b>140 and b>r+25 and b>g+15: blue+=1",
    "seen=[[False]*w for _ in range(h)]",
    "comps=[]",
    "for y in range(h):",
    "    for x in range(w):",
    "        if not op[y][x] or seen[y][x]: continue",
    "        stack=[(x,y)]; seen[y][x]=True; n=0",
    "        while stack:",
    "            cx,cy=stack.pop(); n+=1",
    "            for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)):",
    "                nx,ny=cx+dx,cy+dy",
    "                if 0<=nx<w and 0<=ny<h and op[ny][nx] and not seen[ny][nx]:",
    "                    seen[ny][nx]=True; stack.append((nx,ny))",
    "        comps.append(n)",
    "gaps=0",
    "x0,x1=int(w*0.08), int(w*0.92)",
    "for x in range(x0,x1):",
    "    runs=0; on=False; cnt=0",
    "    for y in range(h):",
    "        if op[y][x]:",
    "            cnt+=1",
    "            if not on: runs+=1; on=True",
    "        else: on=False",
    "    if runs!=1 or cnt<h*0.85: gaps+=1",
    "fill=opaque/float(max(w*h,1))",
    "print(json.dumps({'w':w,'h':h,'comps':len(comps),'largest':max(comps) if comps else 0,",
    " 'opaque':opaque,'semi':semi,'fill':round(fill,4),'gaps':gaps,",
    " 'red':red,'blue':blue,'white':white,'amber':amber,'asp':round(w/max(h,1),2)}))",
  ].join("\n");
  const r = spawnSync("python3", ["-c", py, file], { encoding: "utf8" });
  if (r.status !== 0) return { ok: false, err: (r.stderr || r.stdout || "python").slice(0, 200) };
  try { return JSON.parse(r.stdout || "{}"); } catch (e) { return { ok: false, err: String(e.message || e) }; }
}

function heroSolidScan() {
  const f = spriteAlphaFacts(path.join(VIZ, "fx", "fx_algt_hero.png"));
  const ok = !!(f && f.comps === 1 && f.fill >= 0.9 && f.gaps === 0
    && f.semi / Math.max(f.opaque, 1) < 0.08
    && f.red >= 20 && f.blue >= 20 && f.w > 200 && f.h >= 12 && f.h <= 80);
  return { ok, detail: f };
}

function rwSpriteColors() {
  const side = spriteAlphaFacts(path.join(VIZ, "fx", "fx_algt_side_rw.png"));
  const pass = spriteAlphaFacts(path.join(VIZ, "fx", "fx_algt_side_r_rw.png"));
  const hero = spriteAlphaFacts(path.join(VIZ, "fx", "fx_algt_hero_rw.png"));
  const ok = !!(side.red >= 15 && side.asp < 6
    && pass.white >= 15 && pass.asp < 6
    && hero.red >= 15 && hero.white >= 15 && hero.comps === 1);
  return { ok, side, pass, hero };
}

function piuGrayScan() {
  /* White vs Carbonized Gray per PIU view, against the committed paint mask. */
  const py = [
    "from PIL import Image",
    "import numpy as np, json, sys",
    "viz=sys.argv[1]; samples=json.loads(sys.argv[2]); out=[]",
    "for v,pts in samples.items():",
    "    w=np.array(Image.open(f'{viz}/piu_{v}.png').convert('RGBA')).astype(int)",
    "    g=np.array(Image.open(f'{viz}/piu_{v}_gray.png').convert('RGBA')).astype(int)",
    "    m=np.array(Image.open(f'{viz}/_src/piu-paint/piu_{v}_paint.png').convert('L')).astype(int)",
    "    H,W=m.shape",
    "    if w.shape!=g.shape or w.shape[:2]!=m.shape:",
    "        out.append({'view':v,'err':'size'}); continue",
    "    diff=(w!=g).any(axis=2)",
    "    full=m>=255",
    "    med=[int(x) for x in np.median(g[full][:,:3],axis=0)] if full.any() else None",
    "    bad=[]",
    "    for kind,arr in pts.items():",
    "        for x,y in arr:",
    "            X,Y=int(x*W),int(y*H); sl=(slice(Y-3,Y+4),slice(X-3,X+4))",
    "            if m[sl].max()>0 or diff[sl].any(): bad.append(kind+'@'+str(x)+','+str(y))",
    "    out.append({'view':v,'paint':int((m>0).sum()),'changed':int(diff.sum()),",
    "        'outside':int((diff&(m==0)).sum()),'alpha':int((w[...,3]!=g[...,3]).sum()),'median':med,'badSamples':bad})",
    "print(json.dumps(out))",
  ].join("\n");
  const r = spawnSync("python3", ["-c", py, VIZ, JSON.stringify(PIU_SAMPLES)], { encoding: "utf8", maxBuffer: 4 * 1024 * 1024 });
  if (r.status !== 0) return { ok: false, err: (r.stderr || r.stdout || "python fail").slice(0, 240) };
  try {
    return { ok: true, rows: JSON.parse(r.stdout || "[]") };
  } catch (e) {
    return { ok: false, err: String(e.message || e) };
  }
}

function piuHatchCutScan() {
  /* Hatch Open cut on the dark stage: transparent corners, no near-white in
     the 1–6 px ring outside the silhouette, cabin/cargo copied unchanged. */
  const py = [
    "from PIL import Image",
    "import numpy as np, json, sys, hashlib",
    "from scipy import ndimage",
    "viz=sys.argv[1]; out=[]",
    "stage=np.array([0x1a,0x1a,0x1e],float)",
    "cabin=[(0.50,0.62),(0.40,0.50),(0.60,0.50),(0.50,0.42),(0.50,0.12),(0.30,0.28),(0.70,0.28)]",
    "for src,cut in (('piu_rear_open.png','piu_rear_open_cut.png'),('piu_rear_open_gray.png','piu_rear_open_cut_gray.png')):",
    "    s=np.array(Image.open(f'{viz}/{src}').convert('RGB')).astype(int)",
    "    im=Image.open(f'{viz}/{cut}')",
    "    if im.mode!='RGBA': out.append({'file':cut,'err':'mode '+im.mode}); continue",
    "    c=np.array(im).astype(int); H,W=c.shape[:2]; a=c[...,3]",
    "    k=16; corners=int((a[:k,:k]>0).sum()+(a[:k,-k:]>0).sum()+(a[-k:,:k]>0).sum()+(a[-k:,-k:]>0).sum())",
    "    sil=a>=128",
    "    d=ndimage.distance_transform_edt(~sil)",
    "    ring=(d>0)&(d<=6)",
    "    comp=c[...,:3]*(a[...,None]/255.0)+stage*(1-a[...,None]/255.0)",
    "    L=comp@np.array([0.299,0.587,0.114])",
    "    interior=(ndimage.distance_transform_edt(a==255)>4)",
    "    diff=interior&(c[...,:3]!=s).any(2)",
    "    bad=[f'{x},{y}' for x,y in cabin if not (a[int(y*H),int(x*W)]==255 and (c[int(y*H),int(x*W),:3]==s[int(y*H),int(x*W)]).all())]",
    "    out.append({'file':cut,'corners':corners,'ring':int(ring.sum()),'ringWhite':int((ring&(L>=200)).sum()),",
    "        'ringMax':int(L[ring].max()) if ring.any() else -1,'interior':int(interior.sum()),'interiorDiff':int(diff.sum()),",
    "        'cabinBad':bad,'alphaSha':hashlib.sha256(a.astype(np.uint8).tobytes()).hexdigest()})",
    "print(json.dumps(out))",
  ].join("\n");
  const r = spawnSync("python3", ["-c", py, VIZ], { encoding: "utf8", maxBuffer: 4 * 1024 * 1024 });
  if (r.status !== 0) return { ok: false, err: (r.stderr || r.stdout || "python fail").slice(0, 240) };
  try {
    return { ok: true, rows: JSON.parse(r.stdout || "[]") };
  } catch (e) {
    return { ok: false, err: String(e.message || e) };
  }
}

function hashTable(table) {
  let ok = true;
  const detail = [];
  for (const [name, expect] of Object.entries(table)) {
    const fp = path.join(VIZ, name);
    const got = fs.existsSync(fp) ? sha256(fp) : "missing";
    if (got !== expect) ok = false;
    detail.push(`${name} ${got === expect ? "unchanged" : "MOVED " + got}`);
  }
  return { ok, detail: detail.join("; ") };
}

function piuStaticTraps(html) {
  rec("T-PIU-DROPDOWN", /<select id="vehicleSelect"[\s\S]*?<option value="piu"[^>]*>[^<]*Police Interceptor Utility[\s\S]*?<\/select>/.test(html),
    "Ford PIU in the vehicle select");
  rec("T-PIU-GRAY-BUTTON", /class="scheme" data-body="gray"[^>]*>Carbonized Gray<\/button>/.test(html), "Carbonized Gray body button present");
  const existing = hashTable(EXISTING_PLATES);
  rec("T-EXISTING-PLATES", existing.ok, Object.keys(EXISTING_PLATES).length + " Durango/Silverado/F-150 plates: " + existing.detail);
  const src = hashTable(PIU_SOURCE_PLATES);
  rec("T-PIU-PLATES-SOURCE", src.ok, "byte-equal to piu-lighting-visualizer@b95061d: " + src.detail);
  const scan = piuGrayScan();
  if (!scan.ok) {
    rec("T-PIU-GRAY-MASK", false, scan.err);
    rec("T-PIU-GRAY-SAMPLES", false, scan.err);
    return;
  }
  const rows = scan.rows;
  const views = rows.map((r) => r.view).sort().join(",");
  const target = [0x5f, 0x62, 0x66];
  const maskOk = views === [...PIU_VIEW_IDS].sort().join(",") && rows.every((r) => !r.err
    && r.paint > 50000 && r.changed > 50000 && r.outside === 0 && r.alpha === 0
    && r.median && r.median.every((c, i) => Math.abs(c - target[i]) <= 6));
  rec("T-PIU-GRAY-MASK", maskOk,
    rows.map((r) => r.err ? `${r.view}:${r.err}` : `${r.view} paint=${r.paint} changed=${r.changed} outsideMask=${r.outside} alphaDiff=${r.alpha} median=${(r.median || []).join("/")}`).join("; "));
  const sampleOk = rows.length === PIU_VIEW_IDS.length && rows.every((r) => !r.err && r.badSamples.length === 0);
  rec("T-PIU-GRAY-SAMPLES", sampleOk,
    sampleOk ? "glass + tire 7×7 samples identical in white and gray, mask 0, on all 6 views"
      : rows.map((r) => `${r.view}:${(r.badSamples || [r.err]).join("|")}`).join("; "));
  const cut = piuHatchCutScan();
  rec("T-PIU-HATCH-CUT", cut.ok && cut.rows.length === 2 && cut.rows.every((r) => !r.err
    && r.corners === 0 && r.ringWhite === 0 && r.ring > 5000 && r.interiorDiff === 0 && r.interior > 500000
    && r.cabinBad.length === 0) && cut.rows[0].alphaSha === cut.rows[1].alphaSha,
    cut.ok ? cut.rows.map((r) => r.err ? `${r.file}:${r.err}` : `${r.file} cornersAlpha>0=${r.corners} ring=${r.ring} ringNearWhiteOnStage=${r.ringWhite} ringMaxLuma=${r.ringMax} interior=${r.interior} interiorDiff=${r.interiorDiff} cabinBad=${r.cabinBad.length}`).join("; ")
      + (cut.rows.length === 2 && cut.rows[0].alphaSha === cut.rows[1].alphaSha ? "; white/gray alpha identical" : "; alpha differs")
      : cut.err);
}

function staticTraps() {
  const html = fs.readFileSync(path.join(VIZ, "index.html"), "utf8");
  rec("T-NO-CLICK-PAIRS", !/CLICK_PAIRS|CLICK_MULTI|TRUCK_CLICKS|TRUCK_MULTI/.test(html), "duplicate click maps absent");
  rec("T-PRINT-LABEL", /id="pdfBtn"[^>]*>Print<\/button>/.test(html) && !/Sign-off/.test(html), "chrome says Print, not Sign-off");
  rec("T-LOAD-WIRED", /id="loadBtn"[^>]*>Load SKUs<\/button>/.test(html) && !/not available|coming soon|disabled title="soon"/i.test(html), "Load SKUs present, no soon");
  rec("T-RBW-VISIBLE", /data-s="rbw"/.test(html) && !/#colorScheme \[data-s="rbw"\]\{display:none/.test(html), "R/B/W control not CSS-hidden");
  rec("T-ONE-ROOF-SKU", (html.match(/ALGT53JX-P3LB/g) || []).length > 0 && !/{sku:"ALGT",/.test(html), "one roof SKU row");
  rec("T-TRUCKS-DROPDOWN", /value="silverado"/.test(html) && /value="f150"/.test(html), "Silverado and F-150 in select");
  rec("T-ASSET-V", /ASSET_V="studio46"/.test(html), "ASSET_V=studio46");
  rec("T-NO-HOME-YANK", !/view\s*=\s*preferView\(/.test(html) && !/view\s*=\s*HOME_VIEW/.test(html) && /Camera stays/.test(html), "clickPlace never assigns camera from HOME_VIEW");
  rec("T-FIRST-PAINT-SRC", /src="durango_front\.png\?v=studio46"/.test(html) && !/ac5173e/.test(html), "first-paint plate uses ?v=studio46");
  rec("T-PACK-STAMP", /id="packStamp"/.test(html) && /pack studio46/.test(html), "header pack stamp present");
  rec("T-NO-SIDE-FALLBACK-STAMP",
    !/if\(stay==="left" \|\| stay==="right"\)/.test(html)
    && !/isRoofBar\(sku\)\?"front"/.test(html)
    && !/purgeOffFrontBars\(/.test(html)
    && /HOME_VIEW is a label only/.test(html),
    "no Left/Right refusal, roof bar not forced to Front, off-front bars not purged");
  rec("T-MPSW9-NOT-WIDE-BAR",
    /sku:"MPSW9-BW"[^}]*fx:"fx_mpsw9_rb\.png",w:2\./.test(html) && !/fx_mps_wide/.test(html)
    && /lenIn:5\.04/.test(html),
    "MPSW9 is the 5.04in pod fx_mpsw9, not fx_mps_wide");
  rec("T-OEM-HIDE-FILE", fs.existsSync(path.join(VIZ, "fx", "oem_hide_durango_front.png")), "Front OEM-hide overlay present");
  rec("T-URL-NO-SEED", !/URLSearchParams/.test(html) && !/location\.search\s*[=.\[]/.test(html), "no URL/hash auto-place");
  rec("T-NO-RESTORE-NODES",
    /Never restore placements/.test(html) && !/nodesByVehicle=s\.nodesByVehicle/.test(html)
    && /removeItem\("iu-visualizer-v1"\)/.test(html) && /assertBareIfEmpty/.test(html),
    "loadState does not rehydrate placements; v1 wiped; empty boot strips sprites");
  const led = plateLedCounts();
  rec("T-BARE-PLATE-PIXELS", !!(led && led.ok && led.maxLed === 0),
    led && led.ok ? ("signed+black plates LED/amber pixels=" + led.maxLed + " " + led.detail) : (led && led.err) || "scan failed");
  const sideGlass = sideGlassLedCounts();
  rec("T-BARE-SIDE-GLASS", !!(sideGlass && sideGlass.ok && sideGlass.maxLed === 0),
    sideGlass && sideGlass.ok ? ("side B-pillar/glass LED pixels=" + sideGlass.maxLed + " " + sideGlass.detail) : (sideGlass && sideGlass.err) || "scan failed");
  rec("T-ARCHIVE-TREE", fs.existsSync(path.join(ROOT, "archive", "README.md"))
    && !fs.existsSync(path.join(ROOT, "compiled-app"))
    && !fs.existsSync(path.join(ROOT, "GitHub-Upload-Small"))
    && !fs.existsSync(path.join(ROOT, "prototypes")), "leftovers parked under archive/");
  rec("T-PAGES-HONEST", !/https:\/\/9z2zc74skw-dev\.github\.io\/Integrity-\//.test(fs.readFileSync(path.join(ROOT, "README.md"), "utf8")), "root README does not promise Pages URL");
  let platesOk = true;
  const plateDetail = [];
  for (const [name, expect] of Object.entries(PLATES)) {
    const got = sha256(path.join(VIZ, name));
    const ok = got === expect;
    if (!ok) platesOk = false;
    plateDetail.push(`${name} ${ok ? "unchanged" : "MOVED " + got}`);
  }
  rec("T-PLATE-HASHES", platesOk, plateDetail.join("; "));
  piuStaticTraps(html);
  const fxLook = fxLookScan();
  rec("T-FX-LOOK", fxLook.ok, fxLook.detail);
  const catLook = catalogFxLookScan();
  rec("T-CATALOG-FX-LOOK", catLook.ok, catLook.detail);
}

async function fetchOk(base, rel) {
  const r = await fetch(base + rel);
  return { rel, status: r.status, ok: r.status === 200 };
}

async function importPuppeteer() {
  const candidates = [
    "puppeteer-core",
    "/tmp/iu-traps/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js",
    "/tmp/iu-traps/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js",
    "/tmp/iu-traps/node_modules/puppeteer-core/lib/cjs/puppeteer/puppeteer-core.js",
  ];
  for (const spec of candidates) {
    try {
      const mod = await import(spec);
      return mod.default || mod;
    } catch {}
  }
  return null;
}

function launchChrome(puppeteer) {
  return puppeteer.launch({
    executablePath: process.env.CHROME || (fs.existsSync("/usr/bin/google-chrome") ? "/usr/bin/google-chrome" : "/usr/local/bin/google-chrome"),
    headless: "new",
    args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage"],
  });
}

/* Fresh page, Ford PIU picked from the real select, every check driven through the UI or __IU_TEST__. */
async function piuRuntime(base) {
  const puppeteer = await importPuppeteer();
  if (!puppeteer) return null;
  const browser = await launchChrome(puppeteer);
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
    await page.goto(base + "/", { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForFunction(() => !!window.__IU_TEST__, { timeout: 10000, polling: 100 });
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => !!window.__IU_TEST__, { timeout: 10000, polling: 100 });
    const waitPlate = () => page.waitForFunction(() => {
      const img = document.getElementById("vehicleImg");
      return !!(img && img.complete && img.naturalHeight > 50 && img.getBoundingClientRect().height > 80);
    }, { timeout: 15000, polling: 100 });
    await waitPlate();
    await page.select("#vehicleSelect", "piu");
    await waitPlate();
    return await page.evaluate((VIEWS) => {
      const T = window.__IU_TEST__;
      const file = () => String(T.plateSrc() || "").split("?")[0].split("/").pop();
      const btn = (c) => document.querySelector('.scheme[data-body="' + c + '"]');
      const count = () => ({ placements: T.placementCount(), lights: T.stageLightCount(), ghosts: T.ghostCount(), overlays: T.overlayCount() });
      const out = {
        selectVal: document.getElementById("vehicleSelect").value,
        views: T.views().map((v) => v.id),
        bare: {}, white: {}, gray: {}, mirrored: {}, ghostBefore: {}, ghostAfter: {},
      };
      VIEWS.forEach((v) => { T.setView(v); out.bare[v] = count(); out.mirrored[v] = T.plateMirrored(); out.white[v] = file(); });
      out.blackDisabled = !!btn("black").disabled;
      btn("gray").click();
      VIEWS.forEach((v) => { T.setView(v); out.gray[v] = file(); });
      out.grayActive = btn("gray").classList.contains("active");
      out.grayBody = T.bodyShown();
      btn("white").click();
      out.whiteBack = file();
      ["rear", "left", "right", "hero"].forEach((v) => { T.setView(v); out.ghostBefore[v] = T.ghostCount(); });
      T.setView("front");
      T.clickPlace("ALGT53JX-P3LB");
      out.afterBarView = T.getView();
      out.frontAfterBar = count();
      ["rear", "left", "right", "hero"].forEach((v) => {
        T.setView(v);
        out.ghostAfter[v] = T.ghostCount();
        out["view_" + v] = T.getView();
      });
      T.resetNodes();
      T.setVehicle("durango");
      out.durango = {
        plate: file(), grayDisabled: !!btn("gray").disabled, blackDisabled: !!btn("black").disabled,
        body: T.bodyShown(), mirroredRight: (T.setView("right"), T.plateMirrored()),
      };
      T.setView("front");
      return out;
    }, PIU_VIEW_IDS);
  } finally {
    await browser.close();
  }
}

function piuRuntimeTraps(r) {
  if (!r) {
    rec("T-PIU-RUNTIME", false, "puppeteer-core not installed");
    return;
  }
  const V = PIU_VIEW_IDS;
  rec("T-PIU-SELECT", r.selectVal === "piu" && r.white.front === "piu_front.png" && V.every((v) => r.views.includes(v)),
    JSON.stringify({ select: r.selectVal, plate: r.white.front, views: r.views }));
  rec("T-PIU-BARE", V.every((v) => {
    const b = r.bare[v] || {};
    return b.placements === 0 && b.lights === 0 && b.ghosts === 0 && b.overlays === 0;
  }), JSON.stringify(r.bare));
  const plateBase = (v) => (v === "rear_open" ? "piu_rear_open_cut" : `piu_${v}`);
  rec("T-PIU-BODY-GRAY", V.every((v) => r.white[v] === `${plateBase(v)}.png` && r.gray[v] === `${plateBase(v)}_gray.png`)
    && r.grayActive && r.grayBody === "gray" && r.whiteBack === "piu_hero.png" && r.blackDisabled,
    JSON.stringify({ white: r.white, gray: r.gray, grayActive: r.grayActive, whiteBack: r.whiteBack, blackDisabled: r.blackDisabled }));
  rec("T-PIU-MIRROR-RIGHT", V.every((v) => r.mirrored[v] === (v === "right")) && r.durango.mirroredRight === false,
    JSON.stringify({ piu: r.mirrored, durangoRight: r.durango.mirroredRight }));
  rec("T-PIU-GHOST-AFTER-FRONT",
    Object.values(r.ghostBefore).every((n) => n === 0) && Object.values(r.ghostAfter).every((n) => n === 1)
    && r.afterBarView === "front" && r.frontAfterBar.lights === 1 && r.frontAfterBar.ghosts === 0,
    JSON.stringify({ before: r.ghostBefore, after: r.ghostAfter, viewAfterClick: r.afterBarView, front: r.frontAfterBar }));
  rec("T-PIU-OTHERS-UNTOUCHED", /^durango_[a-z_]+\.png$/.test(r.durango.plate) && !/_gray/.test(r.durango.plate) && r.durango.grayDisabled && !r.durango.blackDisabled && r.durango.body === "white",
    JSON.stringify(r.durango));
}

async function chromeEval(base, fnBody) {
  const puppeteer = await importPuppeteer();
  if (!puppeteer) {
    rec("T-CHROME-RUNTIME", false, "puppeteer-core not installed");
    return null;
  }
  const browser = await launchChrome(puppeteer);
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
    await page.goto(base + "/", { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForFunction(() => !!window.__IU_TEST__, { timeout: 10000, polling: 100 });
    await page.waitForFunction(() => {
      const img = document.getElementById("vehicleImg");
      return !!(img && img.complete && img.naturalHeight > 50 && img.getBoundingClientRect().height > 80);
    }, { timeout: 15000, polling: 100 });
    const snap = () => page.evaluate(() => {
      const T = window.__IU_TEST__;
      return {
        placements: T.placementCount(),
        lights: T.stageLightCount(),
        ghosts: T.ghostCount(),
        overlays: T.overlayCount(),
        push: T.pushBarOn(),
        dash: T.toggleOn("dashToggle"),
        hatch: T.toggleOn("hatchToggle"),
        pushSw: T.toggleOn("pushBarToggle"),
        pack: T.packStamp(),
        plateSrc: T.plateSrc(),
        asset: T.ASSET_V,
        patchOn: T.platePatchOn(),
      };
    });
    const bareCold = await snap();
    await page.evaluate(() => {
      const poison = JSON.stringify({
        vehicleId: "durango",
        nodesByVehicle: {
          durango: {
            front: [{ id: 99, sku: "ALGT53JX-P3LB", x: 0.5, y: 0.25, scale: 1, rot: 0 }],
            hero: [{ id: 100, sku: "ALGT53JX-P3LB", x: 0.47, y: 0.26, scale: 1, rot: 0 }],
          },
        },
        pushBar: true,
        dashLighting: true,
        rearHatchLights: true,
      });
      localStorage.setItem("iu-visualizer-v1", poison);
      localStorage.setItem("iu-visualizer-v2", poison);
    });
    await page.reload({ waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForFunction(() => !!window.__IU_TEST__, { timeout: 10000, polling: 100 });
    const afterPoison = await snap();

    async function waitPlate() {
      await page.waitForFunction(() => {
        const img = document.getElementById("vehicleImg");
        return !!(img && img.complete && img.naturalHeight > 50 && img.getBoundingClientRect().height > 80);
      }, { timeout: 15000, polling: 100 });
    }
    async function shotStage(tag) {
      const clip = await page.evaluate(() => {
        const r = document.getElementById("stage").getBoundingClientRect();
        return { x: Math.max(0, r.x), y: Math.max(0, r.y), width: Math.max(1, r.width), height: Math.max(1, r.height) };
      });
      const dest = path.join("/tmp", "iu-" + tag + ".png");
      await page.screenshot({ path: dest, clip, type: "png" });
      return dest;
    }
    const DURANGO_VIEWS = ["front", "rear", "rear_open", "left", "right", "hero"];
    const bareViews = {};
    const bareShots = {};
    for (const v of DURANGO_VIEWS) {
      await page.evaluate((v) => {
        const T = window.__IU_TEST__;
        T.resetNodes();
        T.setVehicle("durango");
        T.setView(v);
      }, v);
      await waitPlate();
      bareViews[v] = await page.evaluate(() => {
        const T = window.__IU_TEST__;
        return {
          placements: T.placementCount(),
          lights: T.stageLightCount(),
          ghosts: T.ghostCount(),
          overlays: T.overlayCount(),
          dash: T.toggleOn("dashToggle"),
          hatch: T.toggleOn("hatchToggle"),
          push: T.pushBarOn(),
          audit: T.stageSpriteAudit(),
          view: T.getView(),
        };
      });
      if (v === "left" || v === "right") bareShots[v] = await shotStage("bare-" + v);
    }
    await page.evaluate(() => {
      const T = window.__IU_TEST__;
      T.resetNodes();
      T.setVehicle("durango");
      T.setView("front");
      T.clickPlace("ALGT53JX-P3LB");
      T.setView("left");
    });
    await waitPlate();
    await page.waitForFunction(() => {
      const img = document.querySelector("#stage .ghost-bar img");
      return !!(img && img.complete && img.naturalWidth > 40 && /fx_algt_side\.png/.test(img.getAttribute("src") || ""));
    }, { timeout: 10000, polling: 100 });
    const leftGhostSit = await page.evaluate(async () => {
      const T = window.__IU_TEST__;
      const edge = T.endcapEdge ? await T.endcapEdge() : null;
      return { ghosts: T.ghostCount(), box: T.ghostPlateBox && T.ghostPlateBox(), audit: T.stageSpriteAudit(), edge, contact: T.roofContact && T.roofContact() };
    });
    const leftGhostShot = await shotStage("algt-left");
    await page.evaluate(() => {
      const T = window.__IU_TEST__;
      T.setView("right");
    });
    await waitPlate();
    await page.waitForFunction(() => {
      const img = document.querySelector("#stage .ghost-bar img");
      return !!(img && img.complete && img.naturalWidth > 40 && /fx_algt_side_r\.png/.test(img.getAttribute("src") || ""));
    }, { timeout: 10000, polling: 100 });
    const rightGhostSit = await page.evaluate(async () => {
      const T = window.__IU_TEST__;
      const edge = T.endcapEdge ? await T.endcapEdge() : null;
      return { ghosts: T.ghostCount(), box: T.ghostPlateBox && T.ghostPlateBox(), audit: T.stageSpriteAudit(), edge, contact: T.roofContact && T.roofContact() };
    });
    const rightGhostShot = await shotStage("algt-right");
    /* Durango Rear ghost of the same Front ALGT. Measure before clearAll. */
    await page.evaluate(() => { window.__IU_TEST__.setView("rear"); });
    await waitPlate();
    await page.waitForFunction(() => {
      const img = document.querySelector("#stage .ghost-bar.full img");
      return !!(img && img.complete && img.naturalHeight > 10);
    }, { timeout: 10000, polling: 100 });
    const rearBarSit = await page.evaluate(() => {
      const T = window.__IU_TEST__;
      const box = T.ghostPlateBox && T.ghostPlateBox();
      const lights = Array.prototype.map.call(document.querySelectorAll("#stage .light"), function(el){
        return {
          sku: (el.querySelector("img") && el.querySelector("img").alt) || "",
          top: el.style.top,
          left: el.style.left,
          transform: el.style.transform
        };
      });
      const durango = {
        view: T.getView(),
        ghosts: T.ghostCount(),
        lights: T.stageLightCount(),
        lightNodes: lights,
        box: box,
        spec: T.ghostSpecForView()
      };
      const others = {};
      ["silverado", "f150"].forEach(function(id){
        T.setVehicle(id);
        T.setView("rear");
        others[id] = T.ghostSpecForView();
      });
      T.setVehicle("durango");
      T.setView("rear");
      return { durango: durango, others: others };
    });
    await page.evaluate(() => { window.__IU_TEST__.clearAll(); });
    const afterClearViews = {};
    for (const v of ["left", "right", "front", "hero"]) {
      await page.evaluate((v) => { window.__IU_TEST__.setView(v); }, v);
      await waitPlate();
      afterClearViews[v] = await page.evaluate(() => {
        const T = window.__IU_TEST__;
        return { placements: T.placementCount(), lights: T.stageLightCount(), ghosts: T.ghostCount(), overlays: T.overlayCount(), audit: T.stageSpriteAudit() };
      });
    }
    if (afterClearViews.left) bareShots.leftClear = await shotStage("clear-left");

    const runtime = await page.evaluate(fnBody);
    return {
      bareCold, afterPoison, runtime,
      bareViews, bareShots, leftGhostSit, rightGhostSit, rearBarSit,
      leftGhostShot, rightGhostShot, afterClearViews,
    };
  } finally {
    await browser.close();
  }
}

async function main() {
  staticTraps();
  const heroSolid = heroSolidScan();
  rec("T-HERO-SOLID", heroSolid.ok, JSON.stringify(heroSolid.detail));
  const srv = await startServer();
  const { port } = srv.address();
  const base = `http://127.0.0.1:${port}`;

  const html = fs.readFileSync(path.join(VIZ, "index.html"), "utf8");
  const fxFiles = fs.readdirSync(path.join(VIZ, "fx")).filter((f) => f.endsWith(".png"));
  const heads = [];
  for (const f of fxFiles) heads.push(await fetchOk(base, "/fx/" + f));
  const miss = heads.filter((h) => !h.ok);
  rec("T-FX-HEAD", miss.length === 0, miss.length ? miss.map((m) => m.rel + ":" + m.status).join(",") : heads.length + " fx 200");
  const dynaHeads = heads.filter((h) => /\/fx_dyna/.test(h.rel));
  rec("T-DYNA-HEAD", dynaHeads.length > 0 && dynaHeads.every((h) => h.ok),
    dynaHeads.length === 0 ? "no fx_dyna files" : (dynaHeads.every((h) => h.ok) ? dynaHeads.length + " dyna fx 200" : dynaHeads.filter((h) => !h.ok).map((m) => m.rel + ":" + m.status).join(",")));

  const demo = await fetchOk(base, "/quotes/demo-1236.json");
  rec("T-DEMO-QUOTE-FILE", demo.ok, "quotes/demo-1236.json " + demo.status);

  let runtime;
  try {
    runtime = await chromeEval(base, async () => {
      const T = window.__IU_TEST__;
      const out = {
        asset: T.ASSET_V,
        skus: T.CATALOG.map((c) => c.sku),
        clickPlace: [],
        roof: {},
        schemes: {},
        trucks: {},
        load: {},
        visor: {},
        visorSplit: {},
        toggles: {},
        print: document.getElementById("pdfBtn") && document.getElementById("pdfBtn").textContent.trim(),
        loadLabel: document.getElementById("loadBtn") && document.getElementById("loadBtn").textContent.trim(),
        rbwBtn: !!(document.querySelector('#colorScheme [data-s="rbw"]')),
        rbwHidden: false,
      };
      const rbw = document.querySelector('#colorScheme [data-s="rbw"]');
      if (rbw) out.rbwHidden = getComputedStyle(rbw).display === "none";

      const vehicles = ["durango", "silverado", "f150"];
      const fromViews = ["front", "left", "rear"];
      vehicles.forEach((vid) => {
        T.setVehicle(vid);
        const clicks = T.clickMap();
        const roofY = (T.VEHICLES[vid].defaults && T.VEHICLES[vid].defaults["ALGT53JX-P3LB"] && T.VEHICLES[vid].defaults["ALGT53JX-P3LB"].front[1])
          || (T.DEFAULTS["ALGT53JX-P3LB"].front[1]);
        out.trucks[vid] = {
          roofY,
          frontBarW: T.VEHICLES[vid].frontRoofBarW,
          clickRoofY: clicks["ALGT53JX-P3LB"].front[0][1],
          skuCount: T.CATALOG.filter((c) => clicks[c.sku]).length,
          pushBar: T.VEHICLES[vid].pushBar && T.VEHICLES[vid].pushBar.front,
        };
        fromViews.forEach((v) => {
          T.resetNodes();
          T.setVehicle(vid);
          T.setView(v);
          T.CATALOG.forEach((c) => T.clickPlace(c.sku));
          const bag = T.nodes();
          const counts = {};
          Object.keys(bag).forEach((k) => { counts[k] = bag[k].length; });
          const roof = {};
          Object.keys(bag).forEach((k) => {
            roof[k] = bag[k].filter((n) => T.isRoofBar(n.sku)).map((n) => n.sku);
          });
          out.clickPlace.push({ vid, from: v, counts, roof, total: Object.values(counts).reduce((a, b) => a + b, 0) });
        });
      });
      out.roof = T.roofBarNodes();

      T.resetNodes();
      T.setVehicle("durango");
      T.setView("front");
      T.clickPlace("ALGT53JX-P3LB");
      T.clickPlace("SIFMJS");
      ["rb", "bw", "rw", "rbw"].forEach((s) => {
        T.setScheme(s);
        const files = T.CATALOG.map((c) => T.fxFor(c)).filter(Boolean);
        out.schemes[s] = files;
      });

      T.resetNodes();
      T.setVehicle("durango");
      T.loadSkuList(["ALGT", "SIFMJS", "MPS63", "LIGHTS:MPS123U-RBW-SMK"], "1236");
      out.load = { present: ["ALGT53JX-P3LB", "SIFMJS", "MPS63U-RBW", "MPS123U-RBW"].map((s) => [s, T.skuPresent(s)]), roof: T.roofBarNodes() };

      const sif = T.CATALOG.find((c) => c.sku === "SIFMJS");
      out.visor = { w: sif && sif.w, fx: sif && sif.fx };

      T.resetNodes();
      T.setVehicle("durango");
      T.setView("front");
      T.clickPlace("SIFMJS");
      var sifFront = (T.nodes().front || []).filter(function(n){ return n.sku === "SIFMJS"; });
      var xs = sifFront.map(function(n){ return n.x; }).sort(function(a,b){ return a-b; });
      var vw = (sifFront[0] && sifFront[0].w) || (sif && sif.w) || 0;
      var hw = vw / 200;
      var leftN = sifFront.reduce(function(a,n){ return n.x < a.x ? n : a; }, sifFront[0] || {x:0.5});
      var rightN = sifFront.reduce(function(a,n){ return n.x > a.x ? n : a; }, sifFront[0] || {x:0.5});
      var gap = (sifFront.length >= 2) ? ((rightN.x - hw) - (leftN.x + hw)) : null;
      var sides = sifFront.map(function(n){ return n.side || T.visorSide(n); }).sort();
      var lightCls = Array.prototype.map.call(document.querySelectorAll("#stage .light"), function(el){ return el.className; });
      var partsCount = sifFront.length;
      var dashWhileParts = T.toggleOn("dashToggle");
      T.setOwnedSku("SIFMJS", true);
      var afterOwnOn = (T.nodes().front || []).filter(function(n){ return n.sku === "SIFMJS"; }).length;
      T.setOwnedSku("SIFMJS", false);
      var afterOwnOff = (T.nodes().front || []).filter(function(n){ return n.sku === "SIFMJS"; }).length;
      document.getElementById("dashToggle").click();
      var afterDashOn = (T.nodes().front || []).filter(function(n){ return n.sku === "SIFMJS"; }).length;
      document.getElementById("dashToggle").click();
      var afterDashOff = (T.nodes().front || []).filter(function(n){ return n.sku === "SIFMJS"; }).length;
      out.visorSplit = {
        count: partsCount,
        xs: xs,
        w: vw,
        gap: gap,
        sides: sides,
        lights: lightCls,
        dashWhileParts: dashWhileParts,
        afterOwnOn: afterOwnOn,
        afterOwnOff: afterOwnOff,
        afterDashOn: afterDashOn,
        afterDashOff: afterDashOff,
        centered: xs.length === 1 && Math.abs(xs[0] - 0.5) < 0.04
      };

      T.resetNodes();
      T.setVehicle("durango");
      T.setView("front");
      document.getElementById("dashToggle").click();
      out.toggles.dashOn = T.skuPresent("SIFMJS");
      out.toggles.dashOnCount = (T.nodes().front || []).filter(function(n){ return n.sku === "SIFMJS"; }).length;
      document.getElementById("dashToggle").click();
      out.toggles.dashOff = T.skuPresent("SIFMJS");
      T.setView("rear");
      document.getElementById("hatchToggle").click();
      out.toggles.hatchOn = T.skuPresent("STICK-RB");
      document.getElementById("hatchToggle").click();
      out.toggles.hatchOff = T.skuPresent("STICK-RB");

      T.resetNodes();
      T.setVehicle("durango");
      T.setView("front");
      T.clickPlace("ALGT53JX-P3LB");
      T.setView("hero");
      var img=document.getElementById("vehicleImg");
      var ghost=document.querySelector(".ghost-bar");
      var ir=img&&img.getBoundingClientRect();
      var gr=ghost&&ghost.getBoundingClientRect();
      out.heroSit={
        spec: T.ghostSpecForView && T.ghostSpecForView(),
        origin: ghost&&ghost.style.transformOrigin,
        topPct: ir&&gr? (gr.top-ir.top)/ir.height*100 : null,
        botPct: ir&&gr? (gr.bottom-ir.top)/ir.height*100 : null,
        contact: T.roofContact && T.roofContact()
      };

      T.resetNodes();
      T.setVehicle("durango");
      T.setView("front");
      T.clickPlace("ALGT53JX-P3LB");
      out.oneSku={
        unique:[...new Set(Object.values(T.nodes()).flat().map(function(n){return n.sku;}))],
        placements:T.placementCount(),
        lights:T.stageLightCount()
      };
      T.setView("left");
      out.oneSkuGhostLeft=T.ghostCount();
      T.setView("hero");
      out.oneSkuGhostHero=T.ghostCount();
      T.clearAll();
      T.setView("front");
      out.afterClear={
        placements:T.placementCount(),
        lights:T.stageLightCount(),
        ghosts:T.ghostCount(),
        overlays:T.overlayCount(),
        dash:T.toggleOn("dashToggle"),
        hatch:T.toggleOn("hatchToggle"),
        push:T.pushBarOn()
      };

      const dynaSkus = ["DYNA-1","DYNA-2","DYNA-S","DYNA-X","DR1-RBK-SMK","DR6-RBW"];
      const dynaPlace = {};
      for (const sku of dynaSkus) {
        T.resetNodes();
        T.setVehicle("durango");
        T.setView("front");
        T.clickPlace(sku);
        var bag0 = T.nodes();
        var dest = Object.keys(bag0).find(function(k){
          return (bag0[k] || []).some(function(n){ return n.sku === sku; });
        });
        if(dest) T.setView(dest);
        await new Promise(function(resolve){
          var imgs=[].slice.call(document.querySelectorAll("#stage .light img"));
          var pending=imgs.filter(function(i){ return !i.complete; }).length;
          if(!pending){ resolve(); return; }
          var done=function(){ pending--; if(pending<=0) resolve(); };
          imgs.forEach(function(i){ if(!i.complete){ i.addEventListener("load", done); i.addEventListener("error", done); } });
          setTimeout(resolve, 800);
        });
        const bag = T.nodes();
        const counts = {};
        Object.keys(bag).forEach(function(k){
          counts[k] = (bag[k] || []).filter(function(n){ return n.sku === sku; }).length;
        });
        const total = Object.values(counts).reduce(function(a,b){ return a+b; }, 0);
        const imgs = Array.prototype.map.call(document.querySelectorAll("#stage .light img"), function(img){
          return { src: (img.getAttribute("src")||""), w: img.naturalWidth||0, h: img.naturalHeight||0, complete: !!img.complete, alt: img.alt||"" };
        });
        const light = document.querySelector("#stage .light");
        const lr = light && light.getBoundingClientRect();
        dynaPlace[sku] = {
          counts: counts,
          total: total,
          dynaClass: !!document.querySelector("#stage .light.dyna-stick"),
          imgs: imgs,
          box: lr ? { w: lr.width, h: lr.height, asp: lr.height ? lr.width / lr.height : 0 } : null
        };
      }
      out.dyna = {
        catalog: T.CATALOG.filter(function(c){ return c.dyna || (T.isDyna && T.isDyna(c.sku)); }).map(function(c){ return {sku:c.sku, fx:c.fx, w:c.w}; }),
        place: dynaPlace
      };

      function dockSnap(){
        var dock=document.getElementById("selDock");
        var light=document.querySelector("#stage .light.selected");
        var dr=dock && dock.classList.contains("on") ? dock.getBoundingClientRect() : null;
        var lr=light ? light.getBoundingClientRect() : null;
        var gapAbove = (dr && lr) ? (lr.top - dr.bottom) : null;
        var gapBelow = (dr && lr) ? (dr.top - lr.bottom) : null;
        var dx = (dr && lr) ? Math.abs((dr.left+dr.right)/2 - (lr.left+lr.right)/2) : null;
        return {
          on: !!(dock && dock.classList.contains("on")),
          gapAbove: gapAbove,
          gapBelow: gapBelow,
          dx: dx,
          dockTop: dr && dr.top,
          lightTop: lr && lr.top,
          lightBottom: lr && lr.bottom,
          visor: !!(light && /ils-/.test(light.className))
        };
      }
      T.resetNodes();
      T.setVehicle("durango");
      T.setView("front");
      await new Promise(function(resolve){
        var vimg=document.getElementById("vehicleImg");
        if(vimg && vimg.complete && vimg.naturalHeight>50){ resolve(); return; }
        if(vimg) vimg.addEventListener("load", function(){ resolve(); }, {once:true});
        setTimeout(resolve, 2000);
      });
      T.clickPlace("SIFMJS");
      await new Promise(function(resolve){
        var imgs=[].slice.call(document.querySelectorAll("#stage .light img"));
        var pending=imgs.filter(function(i){ return !i.complete; }).length;
        if(!pending){ resolve(); return; }
        var done=function(){ pending--; if(pending<=0) resolve(); };
        imgs.forEach(function(i){ if(!i.complete) i.addEventListener("load", done); i.addEventListener("error", done); });
        setTimeout(resolve, 1200);
      });
      await new Promise(function(r){ requestAnimationFrame(function(){ requestAnimationFrame(r); }); });
      T.syncSelDock && T.syncSelDock();
      var afterPlaceDock = {
        lights: T.stageLightCount(),
        selected: document.querySelectorAll("#stage .light.selected").length,
        dockOn: !!(document.getElementById("selDock") && document.getElementById("selDock").classList.contains("on")),
        sel: T.getSel ? T.getSel() : null
      };
      var visorEl = document.querySelector("#stage .light.ils-R") || document.querySelector("#stage .light");
      if(visorEl && T.selectById) T.selectById(Number(visorEl.dataset.id));
      T.syncSelDock && T.syncSelDock();
      var before = dockSnap();
      var selEl = document.querySelector("#stage .light.selected");
      var p = (T.nodes().front || []).filter(function(n){ return n.sku==="SIFMJS"; }).pop();
      var moved = { dx:0, dy:0 };
      if(p && selEl){
        var x0=p.x, y0=p.y, dt0=before.dockTop, lt0=before.lightTop;
        p.x=Math.min(0.9, p.x+0.08);
        p.y=Math.min(0.7, p.y+0.10);
        selEl.style.left=(p.x*100)+"%";
        selEl.style.top=(p.y*100)+"%";
        selEl.offsetWidth;
        T.syncSelDock && T.syncSelDock();
        var afterMove = dockSnap();
        moved = {
          lightDx: p.x-x0,
          lightDy: p.y-y0,
          visualLightDy: (afterMove.lightTop!=null && lt0!=null) ? (afterMove.lightTop-lt0) : null,
          dockDy: (afterMove.dockTop!=null && dt0!=null) ? (afterMove.dockTop-dt0) : null,
          after: afterMove
        };
      }
      T.clearAll();
      T.syncSelDock && T.syncSelDock();
      var afterClear = dockSnap();
      out.dock = { before: before, moved: moved, afterClear: afterClear, afterPlace: afterPlaceDock };

      function dockChrome(){
        var dock=document.getElementById("selDock");
        return {
          lights: T.stageLightCount(),
          selected: document.querySelectorAll("#stage .light.selected").length,
          dockOn: !!(dock && dock.classList.contains("on")),
          sel: T.getSel ? T.getSel() : null
        };
      }
      T.resetNodes();
      T.setVehicle("durango");
      T.setView("front");
      T.clickPlace("MPS63U-RBW");
      T.syncSelDock && T.syncSelDock();
      var afterMpsPlace = dockChrome();
      var mpsEl = document.querySelector("#stage .light");
      if(mpsEl && T.selectById) T.selectById(Number(mpsEl.dataset.id));
      T.syncSelDock && T.syncSelDock();
      var afterMpsClick = dockChrome();
      var plate = document.getElementById("plateStack") || document.getElementById("vehicleImg") || document.getElementById("stage");
      plate.dispatchEvent(new MouseEvent("mousedown", { bubbles:true, cancelable:true, view:window }));
      T.syncSelDock && T.syncSelDock();
      var afterMpsEmpty = dockChrome();
      if(mpsEl && T.selectById) T.selectById(Number(mpsEl.dataset.id));
      document.getElementById("clearView").click();
      T.syncSelDock && T.syncSelDock();
      var afterClearView = dockChrome();
      T.clickPlace("MPS63U-RBW");
      if(document.querySelector("#stage .light") && T.selectById){
        T.selectById(Number(document.querySelector("#stage .light").dataset.id));
      }
      T.clearAll();
      T.syncSelDock && T.syncSelDock();
      var afterClearAllDock = dockChrome();
      T.resetNodes();
      T.setVehicle("durango");
      T.setView("front");
      var dropOk = false;
      try{
        var img = document.getElementById("vehicleImg");
        var r = img.getBoundingClientRect();
        var dt = new DataTransfer();
        dt.setData("text/plain", "MPS63U-RBW");
        if(T.setDragSku) T.setDragSku("MPS63U-RBW");
        var dropEv = new DragEvent("drop", {
          bubbles: true,
          cancelable: true,
          clientX: r.left + r.width * 0.50,
          clientY: r.top + r.height * 0.56,
          dataTransfer: dt
        });
        document.getElementById("stage").dispatchEvent(dropEv);
        dropOk = true;
      }catch(err){
        T.clickPlace("MPS63U-RBW");
      }
      T.syncSelDock && T.syncSelDock();
      var afterDrop = dockChrome();
      afterDrop.dropOk = dropOk;
      out.dockRelease = {
        afterClickPlace: afterMpsPlace,
        afterClickLight: afterMpsClick,
        afterEmpty: afterMpsEmpty,
        afterClearView: afterClearView,
        afterClearAll: afterClearAllDock,
        afterDrop: afterDrop
      };

      function stayProbe(from, sku){
        T.resetNodes();
        T.setVehicle("durango");
        T.setView(from);
        T.clickPlace(sku);
        var bag = T.nodes();
        var on = {};
        Object.keys(bag).forEach(function(k){
          on[k] = (bag[k]||[]).filter(function(n){ return n.sku===sku; }).length;
        });
        var total = Object.keys(on).reduce(function(a,k){ return a+(on[k]||0); }, 0);
        return { from: from, after: T.getView(), on: on, total: total, sku: sku };
      }
      out.stayView = {
        mpsw9Left: stayProbe("left", "MPSW9-BW"),
        mpsw9Hero: stayProbe("hero", "MPSW9-BW"),
        mpsw9Front: stayProbe("front", "MPSW9-BW"),
        mpsw9Right: stayProbe("right", "MPSW9-BW"),
        mps63Front: stayProbe("front", "MPS63U-RBW"),
        xsm2Rear: stayProbe("rear", "XSM2-BRW-US"),
        bumperFront: stayProbe("front", "416309-RBW-SMK"),
        algtLeft: stayProbe("left", "ALGT53JX-P3LB"),
        sifLeft: stayProbe("left", "SIFMJS"),
        sifFront: stayProbe("front", "SIFMJS"),
        homeMpsw9: T.HOME_VIEW && T.HOME_VIEW["MPSW9-BW"],
        homeMir: T.HOME_VIEW && T.HOME_VIEW["BRACKETS:FPIU20MIR"],
        mpsw9Fx: (T.CATALOG.find(function(c){ return c.sku==="MPSW9-BW"; })||{}).fx
      };
      T.resetNodes();
      T.setVehicle("durango");
      T.setView("left");
      T.clickPlace("MPSW9-BW");
      await new Promise(function(resolve){
        var imgs=[].slice.call(document.querySelectorAll("#stage .light img"));
        var pending=imgs.filter(function(i){ return !i.complete; }).length;
        if(!pending){ resolve(); return; }
        var done=function(){ pending--; if(pending<=0) resolve(); };
        imgs.forEach(function(i){ if(!i.complete){ i.addEventListener("load", done); i.addEventListener("error", done); } });
        setTimeout(resolve, 800);
      });
      var part = T.CATALOG.find(function(c){ return c.sku==="MPSW9-BW"; }) || {};
      var el = document.querySelector("#stage .light");
      var img = el && el.querySelector("img");
      var br = el && el.getBoundingClientRect();
      out.stayView.mpsw9Pod = {
        w: part.w,
        fx: part.fx,
        boxW: br && Math.round(br.width),
        boxH: br && Math.round(br.height),
        nw: img && img.naturalWidth,
        nh: img && img.naturalHeight,
        src: img && (img.getAttribute("src")||"")
      };
      function frontFallback(sku){
        T.resetNodes();
        T.setVehicle("durango");
        T.setView("front");
        T.clickPlace(sku);
        var bag = T.nodes();
        return {
          after: T.getView(),
          onFront: (bag.front || []).filter(function(n){ return n.sku === sku; }).length,
          lights: T.stageLightCount()
        };
      }
      out.frontFallback = {
        algt: frontFallback("ALGT53JX-P3LB"),
        sif: frontFallback("SIFMJS"),
        mps63: frontFallback("MPS63U-RBW"),
        bumper: frontFallback("416309-RBW-SMK"),
        xsm2: frontFallback("XSM2-BRW-US"),
        dr6: frontFallback("DR6-RBW"),
        stick: frontFallback("STICK-RB")
      };
      const anyBad = [];
      let anyN = 0;
      ["durango", "silverado", "f150", "piu"].forEach(function(vid){
        T.setVehicle(vid);
        const viewIds = T.views().map(function(v){ return v.id; });
        viewIds.forEach(function(v){
          T.CATALOG.forEach(function(c){
            T.resetNodes();
            T.setVehicle(vid);
            T.setView(v);
            T.clickPlace(c.sku, 0.5, 0.5);
            const bag = T.nodes();
            const onView = ((bag[v] || []).filter(function(n){ return n.sku === c.sku; })).length;
            const elsewhere = Object.keys(bag).some(function(k){
              return k !== v && (bag[k] || []).some(function(n){ return n.sku === c.sku; });
            });
            anyN++;
            if(T.getView() !== v || onView < 1 || elsewhere || T.stageLightCount() < 1){
              anyBad.push({ vid: vid, view: v, after: T.getView(), sku: c.sku, onView: onView, elsewhere: elsewhere, lights: T.stageLightCount() });
            }
          });
        });
      });
      out.anyLight = { n: anyN, bad: anyBad.slice(0, 12), badN: anyBad.length };

      /* T-DEFAULT-RB: every catalog SKU on every view, scheme forced by the Red/Blue button. */
      document.querySelector('#colorScheme [data-s="rb"]').click();
      function sampleRb(img){
        var w0=img.naturalWidth||1, h0=img.naturalHeight||1;
        var w,h;
        if(w0/h0>8){ w=240; h=6; }
        else { w=Math.min(120, w0); h=Math.max(4, Math.round(h0*(w/w0))); }
        var c=document.createElement("canvas");
        c.width=w; c.height=h;
        var ctx=c.getContext("2d",{willReadFrequently:true});
        ctx.drawImage(img,0,0,w,h);
        var data=ctx.getImageData(0,0,w,h).data;
        var op=0, pastel=0, red=0, blue=0, i, r, g, b, a, pink, ice;
        for(i=0;i<data.length;i+=4){
          r=data[i]; g=data[i+1]; b=data[i+2]; a=data[i+3];
          if(a<40) continue;
          op++;
          pink=r>180 && g>150 && b>140 && r>=b && r>g-10;
          ice=b>180 && r>140 && g>150;
          if(pink||ice) pastel++;
          if(r>120 && r>g+35 && r>b+35) red++;
          else if(b>120 && b>r+30 && b>g+15) blue++;
        }
        return {op:op, pastel:pastel, frac:op?+(pastel/op).toFixed(3):1, red:red, blue:blue, wh:w+"x"+h};
      }
      function fileOf(src){ return String(src||"").split("?")[0].split("/").pop(); }
      var rbBad=[];
      var rbChecked=0;
      var rbSamples={};
      var rbVehicles=["durango","silverado","f150","piu"];
      for(var rvi=0;rvi<rbVehicles.length;rvi++){
        var rbVid=rbVehicles[rvi];
        T.setVehicle(rbVid);
        var rbViews=T.views().map(function(v){ return v.id; });
        for(var rvj=0;rvj<rbViews.length;rvj++){
          var rbView=rbViews[rvj];
          for(var rci=0;rci<T.CATALOG.length;rci++){
            var rbPart=T.CATALOG[rci];
            T.resetNodes();
            T.setVehicle(rbVid);
            T.setView(rbView);
            T.clickPlace(rbPart.sku, 0.5, 0.5);
            rbChecked++;
            var expectFx=(T.fxFor(rbPart)||"").split("?")[0].split("/").pop();
            var rbImgs=document.querySelectorAll("#stage .light img");
            if(T.getScheme()!=="rb" || T.getView()!==rbView || !rbImgs.length){
              rbBad.push(rbVid+"/"+rbView+"/"+rbPart.sku+" miss");
              continue;
            }
            var srcOk=true;
            var firstImg=rbImgs[0];
            Array.prototype.forEach.call(rbImgs, function(im){
              if(fileOf(im.getAttribute("src"))!==expectFx) srcOk=false;
            });
            if(!srcOk){
              rbBad.push(rbVid+"/"+rbView+"/"+rbPart.sku+" src="+fileOf(firstImg.getAttribute("src"))+" expect="+expectFx);
              continue;
            }
            var colorFx=rbPart.fx==="fx_algt_max.png" || /_rb\./.test(rbPart.fx||"");
            if(!colorFx){
              if(/_(rw|bw|rbw)\./.test(expectFx)) rbBad.push(rbPart.sku+" hardware took a scheme file");
              continue;
            }
            if(/_(rw|bw|rbw)\./.test(expectFx)){
              rbBad.push(rbPart.sku+" rb button served "+expectFx);
              continue;
            }
            if(!rbSamples[expectFx]){
              if(!firstImg.complete || !firstImg.naturalWidth){
                await new Promise(function(resolve){
                  var done=function(){ resolve(); };
                  firstImg.addEventListener("load", done);
                  firstImg.addEventListener("error", done);
                  setTimeout(resolve, 2000);
                });
              }
              rbSamples[expectFx]=sampleRb(firstImg);
            }
            var sm=rbSamples[expectFx];
            var sideEnd = expectFx==="fx_algt_side.png" || expectFx==="fx_algt_side_r.png";
            var sideOk = sideEnd && sm && sm.frac<=0.20 && (
              (expectFx==="fx_algt_side.png" && sm.red>=20) ||
              (expectFx==="fx_algt_side_r.png" && sm.blue>=20)
            );
            if(!(sm && sm.frac<=0.20 && (sideOk || (!sideEnd && sm.red>=20 && sm.blue>=20)))){
              rbBad.push(rbPart.sku+" wash "+JSON.stringify(sm));
            }
          }
        }
      }
      T.resetNodes();
      T.setVehicle("durango");
      T.setView("front");
      document.querySelector('#colorScheme [data-s="rb"]').click();
      T.clickPlace("ALGT53JX-P3LB");
      function sampleBar(img){
        if(!img || !img.naturalWidth) return {red:0, blue:0, white:0, amber:0, op:0};
        var w=160, h=Math.max(8, Math.round(img.naturalHeight*(160/img.naturalWidth)));
        var c=document.createElement("canvas");
        c.width=w; c.height=h;
        var ctx=c.getContext("2d",{willReadFrequently:true});
        ctx.drawImage(img,0,0,w,h);
        var data=ctx.getImageData(0,0,w,h).data;
        var red=0, blue=0, white=0, amber=0, op=0, i, r, g, b, a;
        for(i=0;i<data.length;i+=4){
          r=data[i]; g=data[i+1]; b=data[i+2]; a=data[i+3];
          if(a<40) continue;
          op++;
          if(r>160 && g>120 && g>b+40 && r>b+50) amber++;
          else if(r>180 && g>180 && b>170) white++;
          else if(r>140 && r>g+30 && r>b+30) red++;
          else if(b>140 && b>r+25 && b>g+15) blue++;
        }
        return {red:red, blue:blue, white:white, amber:amber, op:op};
      }
      function waitImg(im){
        if(!im || (im.complete && im.naturalWidth)) return Promise.resolve();
        return new Promise(function(resolve){
          var done=function(){ resolve(); };
          im.addEventListener("load", done);
          im.addEventListener("error", done);
          setTimeout(resolve, 2000);
        });
      }
      async function capFill(v){
        T.setView(v);
        var im=document.querySelector("#stage .ghost-bar img");
        await waitImg(im);
        var box=im&&im.getBoundingClientRect();
        var plate=document.getElementById("vehicleImg").getBoundingClientRect();
        var px=sampleBar(im);
        return {
          src:fileOf(im&&im.getAttribute("src")),
          wPct:box&&plate.width?+(box.width/plate.width*100).toFixed(2):0,
          svg:!!document.querySelector("#stage .endcap-lens"),
          red:px.red, blue:px.blue, white:px.white, amber:px.amber
        };
      }
      var leftCap=await capFill("left");
      var rightCap=await capFill("right");
      var heroCap=await capFill("hero");
      T.resetNodes();
      T.setView("left");
      T.clickPlace("DR6-RBW", 0.5, 0.42);
      T.clickPlace("XSM2-BRW-US", 0.78, 0.40);
      T.clickPlace("ALGT53JX-P3LB", 0.5, 0.3);
      document.querySelector('#colorScheme [data-s="rw"]').click();
      var rwSrcs=Array.prototype.map.call(document.querySelectorAll("#stage .light img"), function(im){ return fileOf(im.getAttribute("src")); });
      await Promise.all(Array.prototype.map.call(document.querySelectorAll("#stage .light img"), waitImg));
      var rwBar=sampleBar(document.querySelector("#stage .light.roof-photo img")||document.querySelector("#stage .light img"));
      var rwXsm=null;
      Array.prototype.forEach.call(document.querySelectorAll("#stage .light img"), function(im){
        if(/fx_xsm2_rw/.test(im.getAttribute("src")||"")) rwXsm=sampleBar(im);
      });
      document.querySelector('#colorScheme [data-s="rb"]').click();
      var rbSrcs=Array.prototype.map.call(document.querySelectorAll("#stage .light img"), function(im){ return fileOf(im.getAttribute("src")); });
      T.resetNodes();
      T.setView("front");
      T.clickPlace("ALGT53JX-P3LB");
      var frontAlgt=fileOf((document.querySelector("#stage .light img")||{}).getAttribute && document.querySelector("#stage .light img").getAttribute("src"));
      /* James: a Left DynaFlare must not draw on 3/4, Right, or Rear. */
      T.resetNodes();
      T.setVehicle("durango");
      T.setView("left");
      T.clickPlace("DR6-RBW", 0.5, 0.42);
      var stay={};
      ["left","hero","right","rear","front"].forEach(function(v){
        T.setView(v);
        stay[v]={nodes:(T.nodes()[v]||[]).length, lights:document.querySelectorAll("#stage .light").length, skus:(T.nodes()[v]||[]).map(function(n){return n.sku;})};
      });
      /* Full-length side bar, not the beacon stub. */
      T.resetNodes();
      T.setView("left");
      T.clickPlace("ALGT53JX-P3LB");
      var sideLight=document.querySelector("#stage .light");
      var sideImg=sideLight&&sideLight.querySelector("img");
      var sidePlate=document.getElementById("vehicleImg").getBoundingClientRect();
      var sideBox=sideLight&&sideLight.getBoundingClientRect();
      var sidePlace={
        src:fileOf(sideImg&&sideImg.getAttribute("src")),
        wPct:sideBox&&sidePlate.width?+(sideBox.width/sidePlate.width*100).toFixed(2):0,
        nodes:(T.nodes().left||[]).length,
        other:(T.nodes().hero||[]).length+(T.nodes().right||[]).length+(T.nodes().front||[]).length
      };
      async function placedSeat(v){
        T.resetNodes();
        T.setView(v);
        T.clickPlace("ALGT53JX-P3LB");
        await waitImg(document.getElementById("vehicleImg"));
        await waitImg(document.querySelector("#stage .light.roof-photo img"));
        await new Promise(function(res){ requestAnimationFrame(function(){ requestAnimationFrame(res); }); });
        return T.placedBarContact();
      }
      var placedSeatLeft=await placedSeat("left");
      var placedSeatRight=await placedSeat("right");
      var placedSeatHero=await placedSeat("hero");
      /* Rocker snap row on the side plates. */
      T.setView("left");
      var rockL=T.snapTo(0.50, 0.555, false, null, "DR6-RBW");
      T.setView("right");
      var rockR=T.snapTo(0.50, 0.568, false, null, "DR6-RBW");
      var rockNames={
        left:(T.mounts().left||[]).filter(function(m){return /rocker/i.test(m[2]||"");}).map(function(m){return m[1];}),
        right:(T.mounts().right||[]).filter(function(m){return /rocker/i.test(m[2]||"");}).map(function(m){return m[1];})
      };
      out.defaultRb={
        checked:rbChecked,
        badN:rbBad.length,
        bad:rbBad.slice(0, 8),
        samples:rbSamples,
        leftCap:leftCap,
        rightCap:rightCap,
        heroCap:heroCap,
        rwSrcs:rwSrcs,
        rbSrcs:rbSrcs,
        rwBar:rwBar,
        rwXsm:rwXsm,
        frontAlgt:frontAlgt,
        stay:stay,
        sidePlace:sidePlace,
        placedSeat:{left:placedSeatLeft, right:placedSeatRight, hero:placedSeatHero},
        rockL:rockL,
        rockR:rockR,
        rockNames:rockNames,
        scheme:T.getScheme()
      };
      T.resetNodes();
      T.setVehicle("durango");
      T.setScheme("rb");
      var sideExpect = [
        ["front", {half:"R"}, "driver", "red"],
        ["front", {half:"L"}, "passenger", "blue"],
        ["front", {x:0.75}, "driver", "red"],
        ["front", {x:0.25}, "passenger", "blue"],
        ["rear", {half:"L"}, "driver", "red"],
        ["rear", {half:"R"}, "passenger", "blue"],
        ["rear", {x:0.25}, "driver", "red"],
        ["rear", {x:0.75}, "passenger", "blue"],
        ["left", {x:0.5}, "driver", "red"],
        ["right", {x:0.5}, "passenger", "blue"],
        ["hero", {half:"R"}, "driver", "red"],
        ["hero", {half:"L"}, "passenger", "blue"]
      ];
      out.rbSides = sideExpect.map(function(row){
        var got = T.rbSide(row[0], row[1]);
        return {view:row[0], spec:row[1], side:got.side, color:got.color, ok:got.side===row[2] && got.color===row[3]};
      });
      out.rbSidesOk = out.rbSides.every(function(r){ return r.ok; });
      T.setView("front");
      return out;
    });
    rec("T-CHROME-RUNTIME", !!(runtime && runtime.runtime), runtime ? "evaluated" : "no runtime");
    rec("T-RB-SIDES", !!(runtime && runtime.runtime && runtime.runtime.rbSidesOk),
      JSON.stringify((runtime && runtime.runtime && runtime.runtime.rbSides) || null));
  } catch (e) {
    rec("T-CHROME-RUNTIME", false, e && e.message);
    finish(srv);
    return;
  }

  if (runtime && runtime.bareCold) {
    var bareOk = function(s){
      return s && s.placements===0 && s.lights===0 && s.ghosts===0 && s.overlays===0
        && !s.push && !s.dash && !s.hatch && !s.pushSw;
    };
    rec("T-BARE-DEFAULT", bareOk(runtime.bareCold) && bareOk(runtime.afterPoison),
      JSON.stringify({cold:runtime.bareCold, afterPoison:runtime.afterPoison}));
    rec("T-COLD-NO-SPRITE",
      bareOk(runtime.bareCold) && runtime.bareCold.asset==="studio46"
        && /pack studio46/.test(runtime.bareCold.pack||"")
        && /studio46/.test(runtime.bareCold.plateSrc||""),
      JSON.stringify({pack:runtime.bareCold.pack, src:runtime.bareCold.plateSrc, asset:runtime.bareCold.asset}));
    rec("T-OEM-HIDE-ON", !!(runtime.bareCold && runtime.bareCold.patchOn),
      JSON.stringify({patchOn:runtime.bareCold && runtime.bareCold.patchOn}));
  }

  if (runtime && runtime.bareViews) {
    const views = Object.keys(runtime.bareViews);
    const leak = views.filter((v) => {
      const s = runtime.bareViews[v];
      return !s || s.placements !== 0 || s.lights !== 0 || s.ghosts !== 0 || s.overlays !== 0
        || s.dash || s.hatch || s.push
        || (s.audit && ((s.audit.lights || []).length || (s.audit.ghosts || []).length));
    });
    rec("T-BARE-EVERY-VIEW", leak.length === 0,
      leak.length ? JSON.stringify(leak.map((v) => [v, runtime.bareViews[v]])) : views.join(","));
  }
  if (runtime && runtime.afterClearViews) {
    const leak = Object.keys(runtime.afterClearViews).filter((v) => {
      const s = runtime.afterClearViews[v];
      return !s || s.placements !== 0 || s.lights !== 0 || s.ghosts !== 0 || s.overlays !== 0
        || (s.audit && ((s.audit.lights || []).length || (s.audit.ghosts || []).length));
    });
    rec("T-CLEAR-EVERY-VIEW", leak.length === 0,
      leak.length ? JSON.stringify(runtime.afterClearViews) : "front/left/right/hero empty after Clear All");
  }
  if (runtime && runtime.bareShots) {
    const leftBare = bPillarRedCount(runtime.bareShots.left);
    const rightBare = bPillarRedCount(runtime.bareShots.right);
    const leftClear = bPillarRedCount(runtime.bareShots.leftClear);
    rec("T-BARE-SIDE-LOOK",
      !!(leftBare.ok && rightBare.ok && leftClear.ok),
      JSON.stringify({ left: leftBare, right: rightBare, leftClear: leftClear }));
    const leftGhostPx = bPillarRedCount(runtime.leftGhostShot);
    const rightGhostPx = bPillarRedCount(runtime.rightGhostShot);
    rec("T-GHOST-NOT-IN-GLASS",
      !!(leftGhostPx.ok && rightGhostPx.ok),
      JSON.stringify({ left: leftGhostPx, right: rightGhostPx }));
  }
  if (runtime && runtime.leftGhostSit) {
    const lg = runtime.leftGhostSit.box || {};
    const rg = (runtime.rightGhostSit && runtime.rightGhostSit.box) || {};
    rec("T-GHOST-SIDE-SIT",
      runtime.leftGhostSit.ghosts >= 1 && runtime.rightGhostSit && runtime.rightGhostSit.ghosts >= 1
      && lg.spec && lg.spec.sit === "bottom" && lg.spec.y <= 34.2 && lg.spec.y >= 31.5
      && /100%/.test(lg.origin || "")
      && lg.botPct != null && Math.abs(lg.botPct - lg.spec.y) <= 2.5
      && lg.botPct <= 35 && lg.botPct >= 31
      && rg.spec && rg.spec.sit === "bottom" && rg.spec.y <= 36 && rg.spec.y >= 33
      && rg.botPct != null && Math.abs(rg.botPct - rg.spec.y) <= 2.5
      && rg.botPct <= 37 && rg.botPct >= 32,
      JSON.stringify({ left: runtime.leftGhostSit, right: runtime.rightGhostSit }));
    /* Drawn end-on housing. Width tracks bar depth, not the 53" run.
       Not a crop: no bar-sprite image, rounded shell, no hard outer wall. */
    const hexRgb = (hex) => {
      const m = /^#([0-9a-f]{6})$/i.exec(hex || "");
      if (!m) return null;
      const n = parseInt(m[1], 16);
      return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
    };
    const endFacts = (sit, end) => {
      const box = (sit && sit.box) || {};
      const spec = box.spec || {};
      const dom = box.dom || {};
      const edge = (sit && sit.edge) || {};
      const boxIn = (spec.tallIn || 0) + (spec.feetIn || 0);
      const depthRatio = boxIn ? spec.depthIn / boxIn : 0;
      const lenRatio = boxIn ? spec.lenIn / boxIn : 0;
      const px = box.pxRatio || 0;
      const rgb = hexRgb(dom.lens);
      const colorOk = !!(rgb && (end === "L"
        ? rgb.r > 180 && rgb.r > rgb.b + 40
        : rgb.b > 180 && rgb.b > rgb.r + 40));
      const depthOk = spec.depthIn >= 9 && spec.depthIn <= 13
        && spec.lenIn >= 48 && spec.lenIn <= 60
        && spec.tallIn >= 2.2 && spec.tallIn <= 3.4
        && depthRatio > 2.2 && depthRatio < 6
        && lenRatio > 12
        && px > 0
        && Math.abs(px - depthRatio) / depthRatio < 0.18
        && px < lenRatio * 0.45
        && Math.abs((box.wPct || 0) - (spec.w || 0)) < 0.5;
      const notSprite = !!(dom.drawn && !dom.sprite
        && (dom.bg === "none" || dom.bg === "")
        && (!dom.imgs || dom.imgs.length === 0)
        && dom.overflow !== "hidden"
        && !(box.sample && box.sample.imgW > (box.sample.boxW || 1) * 2));
      const rounded = dom.rxRatio >= 0.45
        && edge.ok === true && edge.hard === false
        && edge.outerL <= 12 && edge.outerR <= 12
        && edge.innerL > edge.outerL + 6
        && edge.innerR > edge.outerR + 6;
      return {
        end: spec.end, kind: spec.kind,
        wPct: box.wPct, hPct: box.hPct, px: +px.toFixed(3),
        depthRatio: +depthRatio.toFixed(3), lenRatio: +lenRatio.toFixed(3),
        lens: dom.lens, bg: dom.bg, sprite: dom.sprite, imgs: dom.imgs,
        overflow: dom.overflow, rxRatio: dom.rxRatio, drawn: dom.drawn,
        edge, colorOk, depthOk, notSprite, rounded,
        placed: !!(spec.kind === "endcap" && spec.end === end && /endcap/.test(box.cls || "")),
      };
    };
    const leftFacts = endFacts(runtime.leftGhostSit, "L");
    const rightFacts = endFacts(runtime.rightGhostSit, "R");
    const photoBar = (sit) => {
      const box = (sit && sit.box) || {};
      const dom = box.dom || {};
      const spec = box.spec || {};
      return {
        kind: spec.kind, w: spec.w, wPct: box.wPct, hPct: box.hPct,
        src: (dom.imgs || []).join(" "), drawn: dom.drawn, sprite: dom.sprite,
        imgW: box.sample && box.sample.imgW
      };
    };
    const leftPhoto = photoBar(runtime.leftGhostSit);
    const rightPhoto = photoBar(runtime.rightGhostSit);
    const endSpan = (p) => !!(p && p.kind === "end" && p.w > 3 && p.w < 8
      && p.wPct > 3 && p.wPct < 8 && p.hPct > 0.4 && p.hPct < 4
      && !p.drawn && p.sprite);
    rec("T-SIDE-BAR-FULL",
      endSpan(leftPhoto) && endSpan(rightPhoto)
      && /fx_algt_side\.png/.test(leftPhoto.src) && /fx_algt_side_r\.png/.test(rightPhoto.src)
      && leftPhoto.wPct < 8 && rightPhoto.wPct < 8,
      JSON.stringify({ left: leftPhoto, right: rightPhoto }));
    rec("T-SIDE-BAR-PHOTO",
      leftPhoto.sprite && rightPhoto.sprite
      && leftPhoto.imgW > 24 && leftPhoto.imgW < 120
      && rightPhoto.imgW > 24 && rightPhoto.imgW < 120
      && !/endcap/.test((runtime.leftGhostSit.box && runtime.leftGhostSit.box.cls) || ""),
      JSON.stringify({ left: leftPhoto, right: rightPhoto }));
    const leftDom = (runtime.leftGhostSit.box && runtime.leftGhostSit.box.dom) || {};
    const rightDom = (runtime.rightGhostSit.box && runtime.rightGhostSit.box.dom) || {};
    const mirrored = /scaleX\(-1\)/.test(
      ((runtime.rightGhostSit.audit && runtime.rightGhostSit.audit.ghosts) || [])
        .map((g) => g.transform || "").join(" ")
    );
    rec("T-SIDE-END-ONLY",
      endSpan(leftPhoto) && endSpan(rightPhoto)
      && leftPhoto.wPct < 12 && rightPhoto.wPct < 12
      && /fx_algt_side\.png/.test(leftDom.imgs && leftDom.imgs.join(" "))
      && /fx_algt_side_r\.png/.test(rightDom.imgs && rightDom.imgs.join(" "))
      && !mirrored
      && leftPhoto.src !== rightPhoto.src,
      JSON.stringify({ left: leftPhoto, right: rightPhoto, mirrored }));
    const gapOk = (c) => !!(c && c.ok && c.maxGap != null && c.maxGap <= 1);
    const leftC = runtime.leftGhostSit.contact;
    const rightC = runtime.rightGhostSit.contact;
    const heroC = runtime.runtime && runtime.runtime.heroSit && runtime.runtime.heroSit.contact;
    const heroBehind = !!(heroC && heroC.apillar != null && heroC.frontX >= heroC.apillar);
    rec("T-ROOF-CONTACT",
      gapOk(leftC) && gapOk(rightC) && gapOk(heroC) && heroBehind,
      JSON.stringify({
        left: leftC && { maxGap: leftC.maxGap, minGap: leftC.minGap, frontX: leftC.frontX },
        right: rightC && { maxGap: rightC.maxGap, minGap: rightC.minGap, frontX: rightC.frontX },
        hero: heroC && { maxGap: heroC.maxGap, minGap: heroC.minGap, frontX: heroC.frontX, apillar: heroC.apillar },
      }));
  }

  {
    const rear = runtime && runtime.rearBarSit;
    const d = (rear && rear.durango) || {};
    const box = d.box || {};
    const spec = box.spec || d.spec || {};
    const o = (rear && rear.others) || {};
    const s = o.silverado || {};
    const f = o.f150 || {};
    const oldCenter = (sp) => sp.kind === "full" && sp.x === 50 && sp.y === 20 && !sp.sit;
    /* 858px body = 76". Trap places the Durango 42.4" front bar. */
    const formulaW = +((858 / 1024) * 100 * (42.4 / 76)).toFixed(3);
    const expectW = formulaW;
    const specOk = spec.w != null && Math.abs(spec.w - formulaW) <= 0.001;
    const widthOk = expectW > 0 && box.wPct != null && Math.abs(box.wPct - expectW) / expectW <= 0.05;
    const aspect = 101 / 2076;
    const ratio = (box.wPct && box.hPct) ? box.hPct / box.wPct : 0;
    const heightOk = ratio > 0 && Math.abs(ratio - aspect) / aspect <= 0.12;
    const onRoof = !!(rear
      && d.view === "rear" && d.ghosts >= 1 && d.lights === 0
      && box.botPct != null && box.botPct <= 16.5 && box.botPct < 18
      && box.topPct != null && box.topPct >= 12
      && spec.kind === "full" && spec.sit === "bottom"
      && spec.x === 50 && Math.abs(spec.y - 16.4) < 0.001
      && /100%/.test(box.origin || "")
      && specOk && widthOk && heightOk
      && oldCenter(s) && oldCenter(f));
    rec("T-REAR-BAR-ON-ROOF", onRoof,
      rear ? JSON.stringify({
        topPct: box.topPct, botPct: box.botPct, wPct: box.wPct, hPct: box.hPct,
        expectW, specOk, widthOk, ratio: +ratio.toFixed(4), heightOk, midX: box.midX,
        spec, origin: box.origin, ghosts: d.ghosts, lights: d.lights, lightNodes: d.lightNodes,
        silverado: s, f150: f
      }) : "no rear bar measurement");
  }

  runtime = runtime && runtime.runtime;
  if (runtime) {
    rec("T-CLICKPLACE-ALL", runtime.clickPlace.every((row) => row.total > 0), runtime.clickPlace.map((r) => `${r.vid}/${r.from}=${r.total}`).join(" "));
    const roofMiss = runtime.clickPlace.filter((r) => {
      const roof = r.roof || {};
      const here = (roof[r.from] || []).length;
      const elsewhere = Object.entries(roof).some(([v, list]) => v !== r.from && list.length);
      return here < 1 || elsewhere;
    });
    rec("T-ROOF-FRONT-ONLY", roofMiss.length === 0, roofMiss.length ? JSON.stringify(roofMiss) : "roof clickPlace stays on the current view");
    var hs=runtime.heroSit||{};
    var spec=hs.spec||{};
    rec("T-HERO-GHOST-SIT",
      spec.sit==="bottom" && /100%/.test(hs.origin||"")
      && spec.y>=25.2 && spec.y<=26.4
      && Math.abs(spec.rot||0)<=1
      && spec.x>60 && spec.x<72
      && spec.w>28 && spec.w<34,
      JSON.stringify({spec:hs.spec, origin:hs.origin, topPct:hs.topPct, botPct:hs.botPct}));
    rec("T-TRUCK-NO-DURANGO-LEAK",
      runtime.trucks.durango.roofY !== runtime.trucks.silverado.roofY
      && runtime.trucks.durango.roofY !== runtime.trucks.f150.roofY
      && runtime.trucks.silverado.frontBarW !== runtime.trucks.durango.frontBarW
      && runtime.trucks.f150.frontBarW !== runtime.trucks.durango.frontBarW,
      JSON.stringify({ d: runtime.trucks.durango, s: runtime.trucks.silverado, f: runtime.trucks.f150 }));
    rec("T-TRUCK-FULL-MAP",
      runtime.trucks.silverado.skuCount === runtime.skus.length && runtime.trucks.f150.skuCount === runtime.skus.length,
      `silverado ${runtime.trucks.silverado.skuCount}/${runtime.skus.length} f150 ${runtime.trucks.f150.skuCount}/${runtime.skus.length}`);
    rec("T-PUSHBAR-PER-PLATE",
      runtime.trucks.durango.pushBar.w !== runtime.trucks.silverado.pushBar.w
      && runtime.trucks.silverado.pushBar.w !== runtime.trucks.f150.pushBar.w,
      JSON.stringify({ d: runtime.trucks.durango.pushBar, s: runtime.trucks.silverado.pushBar, f: runtime.trucks.f150.pushBar }));

    const schemeFiles = {};
    let schemeOk = true;
    const scheme404 = [];
    for (const [s, files] of Object.entries(runtime.schemes)) {
      const uniq = [...new Set(files.map((f) => f.split("?")[0]))];
      schemeFiles[s] = uniq;
      for (const f of uniq) {
        const h = await fetchOk(base, "/" + f);
        if (!h.ok) { schemeOk = false; scheme404.push(s + ":" + f + ":" + h.status); }
      }
    }
    rec("T-SCHEME-FILES", schemeOk, scheme404.length ? scheme404.join(",") : "rb/bw/rw/rbw sprites HEAD 200");
    const rbSet = new Set(schemeFiles.rb || []);
    const changed = ["bw", "rw", "rbw"].every((s) => (schemeFiles[s] || []).some((f) => !rbSet.has(f)));
    rec("T-SCHEME-PIXEL-OWNER", changed, "each scheme requests different sprite set");
    rec("T-RBW-CONTROL", runtime.rbwBtn && !runtime.rbwHidden, `btn=${runtime.rbwBtn} hidden=${runtime.rbwHidden}`);
    rec("T-LOAD-SKUS", runtime.load.present.every(([, ok]) => ok), JSON.stringify(runtime.load.present));
    rec("T-VISOR-W", runtime.visor.w >= 10 && runtime.visor.w <= 16, `SIFMJS w=${runtime.visor.w} (per shroud)`);
    var vs = runtime.visorSplit || {};
    var splitOk = vs.count === 2
      && vs.xs && vs.xs[0] < 0.45 && vs.xs[1] > 0.55
      && vs.gap != null && vs.gap >= 0.06
      && vs.sides && vs.sides.indexOf("L") >= 0 && vs.sides.indexOf("R") >= 0
      && vs.afterOwnOn === 2 && vs.afterOwnOff === 0
      && vs.afterDashOn === 2 && vs.afterDashOff === 0
      && vs.dashWhileParts === true
      && !vs.centered
      && (vs.lights || []).some((c) => /\bils-L\b/.test(c))
      && (vs.lights || []).some((c) => /\bils-R\b/.test(c));
    rec("T-VISOR-SPLIT", splitOk, JSON.stringify(vs));
    rec("T-TOGGLES-ONE-OWNER", runtime.toggles.dashOn && runtime.toggles.dashOnCount===2 && !runtime.toggles.dashOff && runtime.toggles.hatchOn && !runtime.toggles.hatchOff, JSON.stringify(runtime.toggles));
    rec("T-PRINT-RUNTIME", runtime.print === "Print", "button=" + runtime.print);
    rec("T-LOAD-LABEL", runtime.loadLabel === "Load SKUs", "button=" + runtime.loadLabel);
    rec("T-ONE-PARTS-CLICK",
      runtime.oneSku && runtime.oneSku.unique.length===1 && runtime.oneSku.unique[0]==="ALGT53JX-P3LB"
      && runtime.oneSku.placements>=1 && runtime.oneSkuGhostHero>=1 && runtime.oneSkuGhostLeft>=1,
      JSON.stringify({one:runtime.oneSku, left:runtime.oneSkuGhostLeft, hero:runtime.oneSkuGhostHero}));
    rec("T-CLEAR-ALL-BARE",
      runtime.afterClear && runtime.afterClear.placements===0 && runtime.afterClear.lights===0
      && runtime.afterClear.ghosts===0 && runtime.afterClear.overlays===0
      && !runtime.afterClear.dash && !runtime.afterClear.hatch && !runtime.afterClear.push,
      JSON.stringify(runtime.afterClear));
    var dyna = runtime.dyna || {};
    var dynaPlace = dyna.place || {};
    var dynaNeed = ["DYNA-1","DYNA-2","DYNA-S","DYNA-X","DR1-RBK-SMK","DR6-RBW"];
    var dynaOk = dynaNeed.every(function(s){ return dynaPlace[s] && dynaPlace[s].total > 0; });
    rec("T-DYNA-CLICKPLACE", dynaOk,
      dynaNeed.map(function(s){ var p=dynaPlace[s]||{}; return s+"="+ (p.total||0); }).join(" "));
    var dynaLookFail = dynaNeed.filter(function(s){
      var p=dynaPlace[s]||{};
      var im=(p.imgs||[])[0]||{};
      var box=p.box||{};
      return !(p.dynaClass && /fx_dyna/.test(im.src||"")
        && im.w >= 400 && im.h <= 90 && im.w / Math.max(im.h, 1) >= 10
        && box.asp >= 8 && box.w > 24 && box.h > 3 && box.h < 40);
    });
    rec("T-DYNA-LOOK", dynaOk && dynaLookFail.length === 0,
      dynaLookFail.length
        ? JSON.stringify(dynaLookFail.map(function(s){ return {sku:s, place:dynaPlace[s]}; }))
        : "slim alpha stick, not a 623-byte/thumbnail product card; dyna-stick + fx_dyna src; on-vehicle module aspect");
    var dock = runtime.dock || {};
    var b = dock.before || {};
    var m = dock.moved || {};
    var ac = dock.afterClear || {};
    var adjacent = (b.gapAbove != null && b.gapAbove >= -2 && b.gapAbove <= 16)
      || (b.gapBelow != null && b.gapBelow >= 0 && b.gapBelow <= 16);
    var centered = b.dx != null && b.dx <= 80;
    var followed = m.dockDy != null && ((m.visualLightDy != null && m.visualLightDy > 4) ? m.dockDy > 4 : m.lightDy > 0 && m.dockDy > 4);
    rec("T-DOCK-FOLLOWS-SELECTION",
      !!(b.on && b.visor && adjacent && centered && followed && ac && ac.on === false),
      JSON.stringify({before:b, moved:m, afterClear:ac, adjacent:adjacent, followed:followed}));
    var rel = runtime.dockRelease || {};
    var placed = rel.afterClickPlace || {};
    var clicked = rel.afterClickLight || {};
    var emptied = rel.afterEmpty || {};
    var cv = rel.afterClearView || {};
    var ca = rel.afterClearAll || {};
    var dropped = rel.afterDrop || {};
    rec("T-DOCK-RELEASES-AFTER-DROP",
      placed.lights > 0 && placed.selected === 0 && placed.dockOn === false && (placed.sel == null)
      && clicked.lights > 0 && clicked.selected === 1 && clicked.dockOn === true
      && emptied.selected === 0 && emptied.dockOn === false && emptied.lights > 0
      && cv.dockOn === false && cv.selected === 0
      && ca.dockOn === false && ca.selected === 0 && ca.lights === 0
      && dropped.lights > 0 && dropped.selected === 0 && dropped.dockOn === false,
      JSON.stringify(rel));
    var sv = runtime.stayView || {};
    var mL = sv.mpsw9Left || {}, mH = sv.mpsw9Hero || {}, mF = sv.mpsw9Front || {}, mR = sv.mpsw9Right || {};
    var aL = sv.algtLeft || {}, sL = sv.sifLeft || {}, sF = sv.sifFront || {};
    var gF = sv.mps63Front || {}, xR = sv.xsm2Rear || {}, bF = sv.bumperFront || {};
    rec("T-CLICKPLACE-STAY-VIEW",
      mL.after === "left" && mL.on && mL.on.left === 1 && mL.total === 1 && !mL.on.right && !mL.on.front
      && mH.after === "hero" && mH.on && mH.on.hero === 1 && mH.total === 1
      && mF.after === "front" && mF.on && mF.on.front === 1 && mF.total === 1 && !mF.on.left && !mF.on.right
      && mR.after === "right" && mR.on && mR.on.right === 1 && mR.total === 1 && !mR.on.left
      && gF.after === "front" && gF.total === 1 && gF.on && gF.on.front === 1
      && xR.after === "rear" && xR.total === 1
      && bF.after === "front" && bF.on && bF.on.front === 4
      && aL.after === "left" && aL.on && (aL.on.left || 0) >= 1 && !(aL.on.front)
      && sL.after === "left" && sL.on && (sL.on.left || 0) >= 1 && !(sL.on.front)
      && sF.after === "front" && (sF.on && sF.on.front === 2)
      && sv.homeMpsw9 === "left" && sv.homeMir === "left"
      && /fx_mpsw9/.test(sv.mpsw9Fx || ""),
      JSON.stringify({stay: {mpsw9Left: mL, mpsw9Hero: mH, mpsw9Front: mF, mpsw9Right: mR, mps63Front: gF, xsm2Rear: xR, bumperFront: bF, algtLeft: aL, sifLeft: sL, sifFront: sF, homeMpsw9: sv.homeMpsw9, homeMir: sv.homeMir, mpsw9Fx: sv.mpsw9Fx}}));
    rec("T-ILS-FRONT-ONLY",
      sL.after === "left" && sL.on && (sL.on.left || 0) >= 1 && !(sL.on.front)
      && !sL.on.right && !sL.on.hero
      && sF.after === "front" && sF.on && sF.on.front === 2,
      JSON.stringify({sifLeft: sL, sifFront: sF}));
    var any = runtime.anyLight || {};
    rec("T-ANY-LIGHT-ANY-VIEW",
      any.n > 0 && any.badN === 0,
      any.badN ? JSON.stringify({ n: any.n, badN: any.badN, bad: any.bad }) : (any.n + " SKU×view placements stayed on the clicked view"));
    const drb = runtime.defaultRb;
    const rbHex = (hex) => {
      const m = /^#([0-9a-f]{6})$/i.exec(hex || "");
      if (!m) return null;
      const n = parseInt(m[1], 16);
      return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
    };
    const isRedFill = (c) => !!(c && c.r > 180 && c.r > c.b + 40 && c.g < 120);
    const isBlueFill = (c) => !!(c && c.b > 180 && c.b > c.r + 40 && c.r < 120);
    const barRb = (cap, fileRe, minW, maxW) => !!(cap && fileRe.test(cap.src || "") && !cap.svg
      && cap.amber <= 40 && cap.wPct > minW && (maxW == null || cap.wPct < maxW));
    const capOk = !!(drb && barRb(drb.leftCap, /fx_algt_side\.png/, 3, 8)
      && drb.leftCap.red >= 15 && drb.leftCap.red > drb.leftCap.blue
      && barRb(drb.rightCap, /fx_algt_side_r\.png/, 3, 8)
      && drb.rightCap.blue >= 15 && drb.rightCap.blue > drb.rightCap.red
      && barRb(drb.heroCap, /fx_algt_hero/, 28, 36)
      && drb.heroCap.red >= 15 && drb.heroCap.blue >= 15);
    const rwOk = !!(drb && drb.rwSrcs && drb.rwSrcs.length >= 3 && drb.rwSrcs.every((f) => /_rw\./.test(f))
      && drb.rwBar && drb.rwBar.red >= 8 && drb.rwBar.white >= 8 && drb.rwBar.amber * 8 < drb.rwBar.white
      && drb.rwXsm && drb.rwXsm.red >= 8 && drb.rwXsm.white >= 8 && drb.rwXsm.amber * 8 < drb.rwXsm.white);
    const backOk = !!(drb && drb.rbSrcs && drb.rbSrcs.length >= 3
      && drb.rbSrcs.every((f) => !/_(rw|bw|rbw)\./.test(f))
      && drb.rbSrcs.some((f) => f === "fx_dyna_6ft_rb.png")
      && drb.rbSrcs.some((f) => f === "fx_xsm2_rb.png")
      && drb.rbSrcs.some((f) => f === "fx_algt_side.png")
      && drb.frontAlgt === "fx_algt_max.png"
      && drb.scheme === "rb");
    rec("T-DEFAULT-RB",
      !!(drb && drb.badN === 0 && drb.checked >= 400 && capOk && rwOk && backOk),
      drb ? JSON.stringify({
        checked: drb.checked, badN: drb.badN, bad: drb.bad,
        leftCap: drb.leftCap, rightCap: drb.rightCap, heroCap: drb.heroCap,
        rwSrcs: drb.rwSrcs, rbSrcs: drb.rbSrcs, rwBar: drb.rwBar, rwXsm: drb.rwXsm,
        frontAlgt: drb.frontAlgt, scheme: drb.scheme,
        capOk, rwOk, backOk,
      }) : "no defaultRb");
    const stay = (drb && drb.stay) || {};
    const stayOk = ["hero", "right", "rear", "front"].every((v) => stay[v] && stay[v].nodes === 0 && stay[v].lights === 0)
      && stay.left && stay.left.nodes === 1 && stay.left.lights === 1
      && stay.left.skus && stay.left.skus.length === 1 && stay.left.skus[0] === "DR6-RBW";
    rec("T-PLACEMENT-STAYS-VIEW", stayOk, JSON.stringify(stay));
    const side = (drb && drb.sidePlace) || {};
    rec("T-SIDE-PLACE-FULL",
      side.nodes === 1 && side.other === 0 && side.wPct > 3 && side.wPct < 8 && /fx_algt_side\.png/.test(side.src || ""),
      JSON.stringify(side));
    const seat = (drb && drb.placedSeat) || {};
    const seatOk = (c) => !!(c && c.ok && c.maxGap != null && c.maxGap <= 1 && c.parent === "plateStack");
    rec("T-PLACED-BAR-SEAT",
      seatOk(seat.left) && seatOk(seat.right) && seatOk(seat.hero),
      JSON.stringify(seat));
    const rockL = (drb && drb.rockL) || {};
    const rockR = (drb && drb.rockR) || {};
    const names = (drb && drb.rockNames) || {};
    rec("T-ROCKER-SNAP",
      names.left && names.left.length >= 3 && names.right && names.right.length >= 3
      && Math.abs((rockL.y || 0) - 0.549) < 0.02
      && Math.abs((rockR.y || 0) - 0.563) < 0.02,
      JSON.stringify({ rockL, rockR, names }));
    const rwFiles = rwSpriteColors();
    rec("T-RW-WHITE",
      !!(drb && drb.rwBar && drb.rwBar.red >= 8 && drb.rwBar.amber * 8 < Math.max(drb.rwBar.red, 1)
        && drb.rwXsm && drb.rwXsm.red >= 8 && drb.rwXsm.white >= 8 && drb.rwXsm.amber * 8 < drb.rwXsm.white
        && rwFiles.ok),
      JSON.stringify({ rwBar: drb && drb.rwBar, rwXsm: drb && drb.rwXsm, files: rwFiles }));
    var ff = runtime.frontFallback || {};
    rec("T-FRONT-FALLBACK-ON-FRONT",
      ["algt","sif","mps63","bumper","xsm2","dr6","stick"].every(function(k){
        var r = ff[k] || {};
        return r.after === "front" && r.onFront > 0 && r.lights > 0;
      })
      && ff.sif && ff.sif.onFront === 2 && ff.bumper && ff.bumper.onFront === 4,
      JSON.stringify(ff));
    var pod = sv.mpsw9Pod || {};
    var podAsp = (pod.nw && pod.nh) ? pod.nw / pod.nh : 0;
    var podBoxAsp = (pod.boxW && pod.boxH) ? pod.boxW / pod.boxH : 99;
    var white = mpsw9WhiteScan();
    rec("T-MPSW9-POD",
      /fx_mpsw9/.test(pod.fx || "") && /fx_mpsw9/.test(pod.src || "")
      && !/fx_mps_wide|fx_wide_/.test(pod.src || "") && !/fx_mps_wide/.test(sv.mpsw9Fx || "")
      && pod.nw >= 200 && pod.nh >= 80
      && podAsp > 2.2 && podAsp <= 3.6
      && pod.boxW > 8 && pod.boxW < 40 && pod.boxH > 3 && pod.boxH < 20
      && podBoxAsp <= 3.6
      && white.ok
      && sv.homeMpsw9 === "left" && sv.homeMpsw9 !== "front",
      JSON.stringify({ pod: pod, podAsp: +podAsp.toFixed(3), podBoxAsp: +podBoxAsp.toFixed(3), white: white.ok ? white.rows : white }));
  }

  try {
    piuRuntimeTraps(await piuRuntime(base));
  } catch (e) {
    rec("T-PIU-RUNTIME", false, e && e.message);
  }

  finish(srv);
}

function finish(srv) {
  srv.close();
  const fail = results.filter((r) => !r.ok);
  const md = [
    "# Vector trap log — studio46 live lights",
    "",
    "Self-test owned by this pass. Valentine trap-scores after. This file does **not** certify buyer-ready.",
    "",
    `- Ran: \`node visualizer/_src/run-traps.mjs\` (local Chrome, not Rusty’s live preview)`,
    `- ASSET_V: studio46 · FX_V: s42`,
    `- Signed Durango plate bytes: T-PLATE-HASHES (Front/Right/Rear/Hatch/Left not recut)`,
    `- studio35: Durango Rear ghost of a Front roof bar is bottom-anchored at y=16.4 (no barNudge), on the roof above the spoiler. Width uses the 858px widest-body span as 76 inches (42.4" ≈ 46.7% of the plate). Silverado/F-150 Rear stay center-anchored at y=20. Left/Right end-caps unchanged. Front clickPlace / defaultFor \`_\` unchanged. Plates unchanged.`,
    `- Look trap: T-REAR-BAR-ON-ROOF — Durango Rear bar bottom <= 16.5% of plate height and top >= 12%; fail if the bar reaches 18%+. Width within ±5% of (858/1024)*(42.4/76). Height keeps the sprite aspect.`,
    `- studio42: Left and Right show only the end of the Allegiant (driver red, passenger blue), each cut from the PIU 3/4 frame, feet on the roof. The passenger cut is its own crop, not a mirror. The 3/4 bar is one solid photo cut of that frame, ~53in, red on the driver end and blue on the passenger end, seated behind the A-pillar. Front width, Rear 858px scale, plates, snap grids, clickPlace view, bare-by-default, GhostBar-after-Front, and R/W white are unchanged. T-SIDE-END-ONLY, T-HERO-SOLID.`,
    `- Any light, any view: clickPlace no longer refuses Left/Right, no longer forces the roof bar or visor onto Front, and no longer purges off-front bars. Snap grids unchanged. T-ANY-LIGHT-ANY-VIEW.`,
    `- studio36: DynaFlare sprites follow the Federal Signal face (length × 1.1in) and MPSW9 is the 5.04in black pod (sprite aspect ≤ 3.6; the black-housing cut is ~3.1). T-MPSW9-POD fails if more than 5% of opaque pixels outside the lit lens are near-white (RGB > 220) or light-gray backing (sat < 40, every channel > 120). Scaled with bodyInToPct. Roof bar length, end-cap shape, and plates unchanged.`,
    `- studio37: Left/Right end-cap feet and the 3/4 bar bottom sit on the plate roof (T-ROOF-CONTACT fails if the gap is over 1px). The 3/4 bar stays behind the A-pillar. Rear bar is not moved.`,
    `- studio39 carry: New placements and the Red/Blue button use R/B on every catalog light and every view. R/W, Blue/White, and R/B/W stay selectable. T-DEFAULT-RB.`,
    `- studio43: Lights and Night default off (still plate). Lights on runs rAF flash patterns (R/B alternating, all-blue/all-red, takedown). Rear heads never emit white unless Reverse is on. Canvas bloom, body spill, and ground pools use screen/lighter. Roof bars get a contact shadow on every view.`,
    `- studio44: Ground pools sit on the measured tire-contact line. Night drops the plate to about 25% brightness with a blue cast, and body spill is masked to the plate silhouette.`,
    `- studio45: Ground pools are soft ellipses about 42px tall on the plate, centered under the truck, brighter at night. The 3/4 roof bar also throws a wide footprint pool.`,
    `- studio46: Driver is vehicle-left. Front image-right is red, rear image-left is red. Pools use the rendered plate's tire line. T-RB-SIDES.`,
    `- PIU + Carbonized Gray: Ford PIU plates are byte copies of piu-lighting-visualizer@b95061d (T-PIU-PLATES-SOURCE); every Durango/Silverado/F-150 plate hash is pinned (T-EXISTING-PLATES). Gray plates change only pixels inside \`_src/piu-paint\` masks, alpha untouched, paint median ≈ #5F6266; glass and tire samples identical (T-PIU-GRAY-MASK, T-PIU-GRAY-SAMPLES). PIU boots bare, Black is disabled (no black plates), Right is a mirrored nose-left render, Hatch Open shows the transparent cut piu_rear_open_cut*.png built from the untouched opaque plate (T-PIU-HATCH-CUT: transparent corners, no near-white on the dark stage within 6 px outside the silhouette, cabin/cargo unchanged), GhostBar appears only after a Front roof bar (T-PIU-*). PIU joins T-ANY-LIGHT-ANY-VIEW and T-DEFAULT-RB.`,
    "",
    "| Trap | Result | Detail |",
    "|---|---|---|",
    ...results.map((r) => `| ${r.id} | ${r.ok ? "PASS" : "FAIL"} | ${r.detail.replace(/\|/g, "/")} |`),
    "",
    fail.length ? `**${fail.length} FAIL** — named above. Not “soon.”` : "All named traps PASS.",
    "",
  ].join("\n");
  fs.writeFileSync(path.join(VIZ, "TRAP-LOG.md"), md);
  const outp = path.join("/tmp", "iu-trap-results.json");
  fs.writeFileSync(outp, JSON.stringify({ results, fail: fail.length }, null, 2));
  console.log("\nWrote visualizer/TRAP-LOG.md");
  process.exit(fail.length ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(2);
});
