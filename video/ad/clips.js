/* junta en img/clips.js cuántos cuadros tiene cada grabación y dónde se tocó */
const fs=require('fs'),p=require('path').join(__dirname,'img');const o={};
for(const f of fs.readdirSync(p)) if(f.endsWith('.json')) o[f.slice(0,-5)]=JSON.parse(fs.readFileSync(p+'/'+f));
fs.writeFileSync(p+'/clips.js','window.__CLIPS='+JSON.stringify(o)); console.log(Object.entries(o).map(([k,v])=>k+':'+v.n).join(' '));
