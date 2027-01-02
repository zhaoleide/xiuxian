// Rectangles are measured inside the transparent gutters of our illustrated sheets.
export const sprites={}
function atlas(sheet,names,...rects){
  names.split(' ').forEach((name,i)=>sprites[name]={sheet,rect:rects[i]})
}
atlas('village','house smithy inn cottage shop pavilion',
  [6,18,762,716],[776,50,760,663],[1568,0,736,741],
  [22,807,728,651],[778,834,748,630],[1551,768,734,735])
atlas('trees','willow blossom ginkgo pine bamboo broadleaf fir maple',
  [9,16,564,704],[579,15,568,699],[1152,16,573,702],[1728,20,570,699],
  [9,771,561,744],[576,774,576,736],[1152,765,536,748],[1689,780,604,728])
atlas('trees_alt','willow2 blossom2 ginkgo2 pine2 broadleaf2 maple2',
  [12,114,744,731],[780,206,744,547],[1642,12,555,936],
  [14,972,740,936],[780,1158,744,564],[1548,1154,744,571])
atlas('town','gate tower palace arch shopRed portal',
  [6,72,1122,852],[1246,14,588,974],[1956,74,1102,847],
  [22,1076,998,918],[1032,1168,996,808],[2066,1028,952,962])
atlas('props','post sign wheel boat wagon well shrine banner basket stoneLight chest fire',
  [121,4,175,334],[464,4,222,328],[805,5,295,334],[1150,67,384,222],
  [9,390,375,243],[431,346,304,327],[834,341,257,338],[1209,339,319,342],
  [7,714,375,290],[475,683,201,331],[780,735,351,246],[1169,696,347,313])
atlas('wild','cliff stones redCliff spire flower bush reeds wheat mushroom palm lotus crystal',
  [10,4,354,337],[400,152,350,180],[776,67,366,265],[1229,4,227,337],
  [10,383,346,262],[393,368,365,268],[797,361,335,278],[1178,368,335,268],
  [23,694,320,296],[409,656,326,356],[771,692,370,291],[1163,658,360,350])
atlas('frontier','sandHouse tent snowHome treeHome ship tea',
  [9,4,502,460],[515,8,506,446],[1033,49,497,401],
  [6,464,499,538],[505,466,516,520],[1030,468,497,519])

export const variants={
  willow:['willow','willow2'],
  blossom:['blossom','blossom2'],
  ginkgo:['ginkgo','ginkgo2'],
  pine:['pine','pine2'],
  broadleaf:['broadleaf','broadleaf2'],
  maple:['maple','maple2'],
}

export const sheets=Array.from(new Set(Object.values(sprites).map(s=>s.sheet)))
export async function loadImage(src){
  const img=new Image()
  // A published sheet must never be paired with an older row layout.
  const revision=globalThis.__SHANHE_POSES__
  img.src=globalThis.__offlineAssets?.[src]||(revision&&src.endsWith('.webp')?src+'?v='+revision:src)
  await img.decode()
  return typeof createImageBitmap==='function'?createImageBitmap(img):img
}
export async function loadArt(progress=()=>{}){
  const art={}
  const names=['ground',...sheets]
  const ext=globalThis.__SHANHE_SHEET_EXT__||'.png'
  let n=0
  await Promise.all(names.map(async name=>{
    art[name]=await loadImage('assets/'+name+ext)
    progress(++n/names.length)
  }))
  return art
}
export function paint(ctx,art,name,x,y,w,flip=false,base=.94){
  const {sheet,rect}=sprites[name]
  const h=rect[3]*w/rect[2]
  if(flip){ctx.save();ctx.translate(x,0);ctx.scale(-1,1);x=0}
  ctx.drawImage(art[sheet],...rect,x-w/2,y-h*base,w,h)
  if(flip)ctx.restore()
}
