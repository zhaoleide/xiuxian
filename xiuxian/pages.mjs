// GitHub Pages serves the game at the project root. Leave docs/superpowers intact.
import {copyFile,mkdir,readFile,readdir,unlink,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {webAssets,webRoot} from './shanhe/build.mjs'

const site=new URL('../docs/',import.meta.url)
if(webAssets.some(path=>!path.endsWith('.webp')&&path!=='assets/qingzhou.glb')){
  throw Error('Pages 需要带 libwebp 的 FFmpeg，请安装后取消 SHANHE_PNG 再构建。')
}
await mkdir(new URL('assets/',site),{recursive:true})
let html=(await readFile(new URL('index.html',webRoot),'utf8'))
  .replace('</title>','</title>\n<link rel="canonical" href="./">')
for(const file of ['game.js','style.css']){
  const data=await readFile(new URL(file,webRoot))
  const version=createHash('sha256').update(data).digest('hex').slice(0,12)
  html=html.replace('"'+file+'"','"'+file+'?v='+version+'"')
  await writeFile(new URL(file,site),data)
}
for(const path of webAssets)await copyFile(new URL(path,webRoot),new URL(path,site))
for(const name of await readdir(new URL('assets/',site))){
  const path='assets/'+name
  if(name.endsWith('.webp')&&!webAssets.includes(path))await unlink(new URL(path,site))
}
await writeFile(new URL('index.html',site),html)
await writeFile(new URL('.nojekyll',site),'')
const redirect=`<!doctype html>
<html lang="zh-CN">
<meta charset="utf-8">
<title>凡尘问道 · 山河篇</title>
<link rel="canonical" href="../">
<script>location.replace('../' + location.search + location.hash)</script>
<noscript><meta http-equiv="refresh" content="0;url=../"></noscript>
<a href="../">进入凡尘问道</a>
</html>
`
for(const folder of ['tingleidu','tingleidu-v2','shanhe']){
  await mkdir(new URL(folder+'/',site),{recursive:true})
  await writeFile(new URL(folder+'/index.html',site),redirect)
}
console.log('GitHub Pages: main /docs ·',webAssets.length-1,'WebP + Qingzhou rig')
