// Keep dist/ directly playable. Bundle its entry points for high-latency previews.
import {cp, mkdir, readdir, readFile, writeFile} from 'node:fs/promises';
import {build} from 'esbuild';

await mkdir('build',{recursive:true});
for(const file of await readdir('dist')){
 if(/\.(json|webp|woff|svg)$/.test(file))await cp('dist/'+file,'build/'+file,{preserveTimestamps:true});
}

for(const page of ['index','course-builder']){
 let html=await readFile('dist/'+page+'.html','utf8');
 // Preserve stylesheet order and put each bundle where its first tag appeared.
 const imports=[];
 function combine(pattern,tag){
  const start=imports.length;
  html=html.replace(pattern,(_,path)=>{
   imports.push('import '+JSON.stringify(path)+';');
   return imports.length===start+1?tag:'';
  });
  if(imports.length===start)throw Error('Missing '+tag+' inputs for '+page);
 }
 combine(/<link rel="stylesheet" href="(\.\/[^"]+\.css)">/g,`<link rel="stylesheet" href="./${page}.bundle.css">`);
 combine(/<script type="module" src="(\.\/[^"]+\.mjs)"><\/script>/g,`<script type="module" src="./${page}.bundle.js"></script>`);
 // Keep assets beside the bundle so CSS and import.meta.url resolve as in dist/.
 await build({
  stdin:{contents:imports.join('\n'),resolveDir:process.cwd()+'/dist'},
  bundle:true,format:'esm',target:'es2022',minify:true,
  external:['*.webp','*.woff','*.svg'],outfile:'build/'+page+'.bundle.js',
 });
 await writeFile('build/'+page+'.html',html);
}
