// 各地营地用下标选种。每组最后两行固定为精英、首领。
const regions = {
  // 种类、名称、一级气血、每秒米数、基础伤害
  he:[
    ['wolf','妖狼',45,3.1,4],
    ['boar','山豕',54,2.35,6],
    ['bamboo','竹魅',39,2,3],
    ['bandit','山贼刀客',46,2.85,5],
    ['archer','山贼弓手',37,2.4,4],
    ['clam','河蚌精',48,1.95,4],
    ['handler','驭狼人',108,2.65,7],
    ['horn','雷角兽',360,3,19]
  ],
  sha:[
    ['scorpion','沙蝎',41,2.7,4],
    ['worm','遁沙虫',45,2,5],
    ['lizard','焰蜥',44,2.5,4],
    ['javelin','投矛匪',39,2.2,5],
    ['guardian','甲俑',54,2.1,4],
    ['boulder','滚石怪',55,2.4,6],
    ['general','沙将军',120,2.4,8],
    ['magma','熔岩巨灵',395,2,17]
  ],
  ze:[
    ['spider','毒蛛',39,2.6,3],
    ['wasp','瘴蜂',36,3.35,3],
    ['vine','藤妖',44,2.2,4],
    ['golem','泥偶',54,2.05,5],
    ['shaman','蛊师',38,2.3,4],
    ['croc','鳄妖',51,2.75,6],
    ['mist','织雾婆',100,2.5,7],
    ['hydra','九首泽蛟',370,2.55,13]
  ],
  xue:[
    ['yeti','冰魈',48,2.5,5],
    ['leopard','雪豹',43,3.45,5],
    ['raven','寒鸦',37,3.2,4],
    ['sentinel','冰甲卒',53,2.2,4],
    ['witch','雪巫',39,2.35,4],
    ['wraith','冻魂',43,2.75,4],
    ['rider','狼骑统领',115,3.3,9],
    ['ape','霜背巨猿',400,2.45,20]
  ],
  hai:[
    ['crab','潮蟹',48,2.55,4],
    ['eel','鳗妖',39,2.9,3],
    ['merman','鲛兵',47,2.7,5],
    ['conch','螺妖',44,2.05,4],
    ['pirate','海寇',43,2.6,4],
    ['angler','灯鱼',38,2.3,3],
    ['admiral','船阵师',110,2.5,8],
    ['dragon','覆海龙王',420,2.6,21]
  ]
}

export const bestiary = Object.entries(regions).flatMap(([region,rows])=>
  rows.map(([kind,name,hp,speed,damage],i)=>({kind,name,region,elite:i===6,boss:i===7,hp,speed,damage})))
const byKind = new Map(bestiary.map(def=>[def.kind,def]))

export function makeEnemy(kind,id,{x,y,slopeDir},level=1) {
  const def = byKind.get(kind)
  const hp = Math.round(def.hp*(1+.04*(level-1)))
  const damage = Math.round(def.damage*(1+.028*(level-1)))
  return {...def,id,level,x,y,home:{x,y},hp,maxHp:hp,damage,slopeDir,dir:0,moving:false,aggro:false}
}
