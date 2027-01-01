// Art assets by biome. Only the current map's bestiary needs to be decoded.
export const fauna={
  he:'wolf boar bamboo bandit archer clam handler horn',
  sha:'scorpion worm lizard javelin guardian boulder general magma',
  ze:'spider wasp vine golem shaman croc mist hydra',
  xue:'yeti leopard raven sentinel witch wraith rider ape',
  hai:'crab eel merman conch pirate angler admiral dragon'
}
export const localKinds=id=>fauna[id].split(' ')
export const creatureKinds=Object.keys(fauna).flatMap(localKinds).filter(k=>!['wolf','horn'].includes(k))
export const leaders=new Set(['magma','hydra','ape','dragon'])
