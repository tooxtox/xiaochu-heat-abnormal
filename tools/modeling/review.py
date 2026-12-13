"""Build a self-contained navigation page next to the rendered JPEGs."""

import json
from pathlib import Path

root = Path("export/v45")
data = json.loads((root / "45.json").read_text(encoding="utf8"))
frames = [
    {"id": f["id"], "time": round(f["time"], 3), "title": f["title"]}
    for f in data["frames"]
    if f["mode"] == "set"
]
html = """<!doctype html><html lang="zh-CN"><meta charset="UTF-8">
<title>LAST SIGNAL · V45 场地审片</title>
<style>
*{box-sizing:border-box}body{background:#0b1018;color:#dfecf6;font:15px system-ui;margin:2vw}
header,nav{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:14px 0}
strong{letter-spacing:.16em;color:#80eee0}button,select{color:inherit;background:#182531;border:1px solid #40515f;padding:9px;cursor:pointer;border-radius:5px}button[aria-pressed=true]{background:#90eddb;color:#13272d}
main{display:flex;gap:6px}a{flex:1;min-width:0;color:#9baabc}img{display:block;width:100%;margin:7px 0}
footer{color:#94a5b1;margin-top:16px}@media(max-width:920px){main{flex-direction:column}}
</style>
<header><strong>LAST SIGNAL · 45</strong><button id="prev">←</button><select id="room"></select><button id="next">→</button><span id="time"></span></header>
<nav></nav><main></main><footer>方向键切换场地。点击图片查看原尺寸。近、中、远景使用独立验收机位。合成保留原片空场、无词间奏与插镜。</footer>
<script>
const data=DATA,select=document.querySelector('select'),nav=document.querySelector('nav');
const modes={'布景对照':['44-set','45-set'],'合成对照':['44-full','45-full'],'近景':['45-near'],'中景':['45-medium'],'远景':['45-far'],'V45 布景':['45-set'],'V45 合成':['45-full']};
let mode='布景对照';
for(const f of data)select.add(new Option(f.id+'   '+f.title,f.id));
for(const label of Object.keys(modes)){
 const button=document.createElement('button');button.textContent=label;
 button.onclick=()=>{mode=label;draw()};nav.append(button)
}
function draw(){
 const f=data[select.selectedIndex];
 document.querySelector('#time').textContent=f.time.toFixed(3)+' s';
 for(const b of nav.children)b.setAttribute('aria-pressed',b.textContent===mode);
 document.querySelector('main').replaceChildren(...modes[mode].map(key=>{
  const a=document.createElement('a');a.href=key+'/'+f.id+'.jpg';a.target='_blank';
  const img=new Image();img.src=a.href;img.alt=f.title;a.textContent='V'+key.slice(0,2);a.append(img);return a
 }));
}
function step(d){select.selectedIndex=(select.selectedIndex+d+data.length)%data.length;draw()}
document.querySelector('#prev').onclick=()=>step(-1);document.querySelector('#next').onclick=()=>step(1);
select.onchange=draw;document.onkeydown=e=>{if(e.key==='ArrowRight')step(1);if(e.key==='ArrowLeft')step(-1)};draw();
</script></html>"""
(root / "index.html").write_text(html.replace("DATA", json.dumps(frames, ensure_ascii=False)), encoding="utf8")
