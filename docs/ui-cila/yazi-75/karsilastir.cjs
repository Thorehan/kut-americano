const fs=require('fs');const A=JSON.parse(fs.readFileSync(__dirname+'/tarama-once.json','utf8')).filter(r=>r.scr!=='sinama');const B=JSON.parse(fs.readFileSync(__dirname+'/tarama-sonra.json','utf8'));
// ekran başına, son taramayı al (yinelenen taramalar)
const last=(R)=>{const m=new Map();for(const r of R){if(!m.has(r.scr))m.set(r.scr,[]);m.get(r.scr).push(r)};return m};
// aynı ekranın birden çok taraması olabilir; metin+sıra ile eşle
const key=(r)=>r.scr+'|'+r.s;
const mA=new Map(),mB=new Map();for(const r of A){const k=key(r);if(!mA.has(k))mA.set(k,[]);mA.get(k).push(r)}for(const r of B){const k=key(r);if(!mB.has(k))mB.set(k,[]);mB.get(k).push(r)}
let n=0,maxd=0,moved=[];const uA=new Set(),uB=new Set();
for(const [k,ra] of mA){const rb=mB.get(k);if(!rb){continue}
 // en yakın eşleştirme
 for(const a of ra){let best=null,bd=1e9;for(const b of rb){const d=Math.hypot(a.bx-b.bx,a.by-b.by);if(d<bd){bd=d;best=b}} n++; if(bd>maxd)maxd=bd; if(bd>0.01)moved.push([k,a.bx,a.by,best.bx,best.by,+bd.toFixed(3)])}}
const uniq=(R)=>{const s=new Set();for(const r of R)s.add(r.scr+'|'+r.s+'|'+Math.round(r.bx)+'|'+Math.round(r.by));return s};
const ca=uniq(A.filter(r=>r.clipNow>0)), cb=uniq(B.filter(r=>r.clipNow>0)), wb=uniq(B.filter(r=>r.clipWas>0));
const ta=new Set(A.filter(r=>r.clipNow>0).map(r=>r.s)), tb=new Set(B.filter(r=>r.clipWas>0).map(r=>r.s));
const topA=A.filter(r=>r.clipNow>0&&r.top>0&&r.top-0>0).length;
console.log(JSON.stringify({rowsA:A.length,rowsB:B.length,screensA:new Set(A.map(r=>r.scr)).size,screensB:new Set(B.map(r=>r.scr)).size,clipA_rows:A.filter(r=>r.clipNow>0).length,clipB_rows:B.filter(r=>r.clipNow>0).length,clipA_uniq:ca.size,clipB_uniq:cb.size,clipWasB_uniq:wb.size,clipA_texts:ta.size,clipWasB_texts:tb.size,matched:n,maxBaselineShift:maxd,moved:moved.length,movedSample:moved.slice(0,10)}));
const unmatched=[...mA.keys()].filter(k=>!mB.has(k));console.log('eslesmeyen(once):',unmatched.length,unmatched.slice(0,30).join(' ;; '));
const small=moved.filter(m=>m[5]<=5);console.log('kucuk kayma:',small.length);for(const m of small)console.log(JSON.stringify(m));
// ekrana göre eşleşen, kaymayan sayısı
const per={};for(const [k,ra] of mA){const rb=mB.get(k);if(!rb)continue;const scr=k.split('|')[0];per[scr]=per[scr]||[0,0];for(const a of ra){const bd=Math.min(...rb.map(b=>Math.hypot(a.bx-b.bx,a.by-b.by)));per[scr][0]++;if(bd<=0.01)per[scr][1]++}}console.log(JSON.stringify(per));
