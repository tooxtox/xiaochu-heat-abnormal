"""Build a self-contained navigation page next to the rendered JPEGs."""

import json
import shutil
from pathlib import Path

root = Path("export/v45")
data = json.loads((root / "45.json").read_text(encoding="utf8"))
frames = [
    {"id": f["id"], "time": round(f["time"], 3), "title": f["title"]}
    for f in data["frames"]
    if f["mode"] == "set"
]
before = Path("work/v45/tide/previous")
if not before.is_dir():
    before = Path("work/v45/look-before")
modes = {}
if all((before / f"45-{kind}" / (f["id"] + ".jpg")).exists() for kind in ("set", "full") for f in frames):
    for kind in ("set", "full"):
        shutil.copytree(before / f"45-{kind}", root / f"prior-{kind}", dirs_exist_ok=True)
    modes["本轮布景前后"] = ["prior-set", "45-set"]
    modes["本轮合成前后"] = ["prior-full", "45-full"]
clips = {
    label: name
    for label, name in [
        ("黑星吞没与线稿", "tide-sets.mp4"),
        ("上版全屏放射", "eclipse.mp4"),
        ("早期黑星", "black-star.mp4"),
        ("循环走廊", "corridor.mp4"),
        ("冷暖混剪", "weather.mp4"),
    ]
    if (root / name).exists()
}
html = """<!doctype html><html lang="zh-CN"><meta charset="UTF-8">
<title>LAST SIGNAL · V45 场地审片</title>
<style>
*{box-sizing:border-box}body{background:#0b1018;color:#dfecf6;font:15px system-ui;margin:2vw}
header,nav{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:14px 0}
strong{letter-spacing:.16em;color:#80eee0}button,select{color:inherit;background:#182531;border:1px solid #40515f;padding:9px;cursor:pointer;border-radius:5px}button[aria-pressed=true]{background:#90eddb;color:#13272d}
video{display:block;max-width:100%;width:1280px;max-height:74vh;margin:auto}main{display:flex;gap:6px}a{flex:1;min-width:0;color:#9baabc}img{display:block;width:100%;margin:7px 0}
footer{color:#94a5b1;margin-top:16px}@media(max-width:920px){main{flex-direction:column}}
</style>
<header><strong>LAST SIGNAL · 45</strong><button id="prev">←</button><select id="room"></select><button id="next">→</button><span id="time"></span></header>
<nav></nav><main></main><footer>方向键切换场地。点击图片查看原尺寸。近、中、远景使用独立验收机位。合成保留原片空场、无词间奏与插镜。</footer>
<script>
const data=DATA,select=document.querySelector('select'),nav=document.querySelector('nav');
const clips=CLIPS;
const modes={...PREVIOUS,'V44 布景对照':['44-set','45-set'],'V44 合成对照':['44-full','45-full'],'近景':['45-near'],'中景':['45-medium'],'远景':['45-far'],'V45 布景':['45-set'],'V45 合成':['45-full']};
let mode=Object.keys(modes)[0];
for(const f of data)select.add(new Option(f.id+'   '+f.title,f.id));
for(const label of [...Object.keys(modes),...Object.keys(clips)]){
 const button=document.createElement('button');button.textContent=label;
 button.onclick=()=>{mode=label;draw()};nav.append(button)
}
function draw(){
 const f=data[select.selectedIndex];
 document.querySelector('#time').textContent=f.time.toFixed(3)+' s';
 for(const b of nav.children)b.setAttribute('aria-pressed',b.textContent===mode);
 if(clips[mode]){
  const video=document.createElement('video');
  video.src=clips[mode]+'?v=STAMP';video.controls=true;video.muted=true;video.loop=true;video.autoplay=true;
  document.querySelector('#time').textContent='纯布景 · 720p30 · 无声循环';
  document.querySelector('main').replaceChildren(video);
  return;
 }
 document.querySelector('main').replaceChildren(...modes[mode].map(key=>{
  const a=document.createElement('a');a.href=key+'/'+f.id+'.jpg?v=STAMP';a.target='_blank';
  const img=new Image();img.src=a.href;img.alt=f.title;a.textContent=key.startsWith('prior')?'V45 · 调整前':key.startsWith('45')?'V45 · 调整后':'V44';a.append(img);return a
 }));
}
function still(){if(clips[mode])mode=Object.keys(modes)[0];draw()}
function step(d){select.selectedIndex=(select.selectedIndex+d+data.length)%data.length;still()}
document.querySelector('#prev').onclick=()=>step(-1);document.querySelector('#next').onclick=()=>step(1);
select.onchange=still;document.onkeydown=e=>{if(e.key==='ArrowRight')step(1);if(e.key==='ArrowLeft')step(-1)};draw();
</script></html>"""
for key, value in [("PREVIOUS", modes), ("CLIPS", clips), ("DATA", frames)]:
    html = html.replace(key, json.dumps(value, ensure_ascii=False))
html = html.replace("STAMP", str((root / "45.json").stat().st_mtime_ns))
(root / "index.html").write_text(html, encoding="utf8")
