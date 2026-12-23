// A house rule survives a rematch. A new start applies the wallet once,
// while continuing from a checkpoint always preserves the actual balance.
export type HouseRules = {
  clock: 2|3|4
  wallet: 25|45|70
  checkIns: 0|1|2
}
export const classic: Readonly<HouseRules> = {clock:3,wallet:45,checkIns:1}
export function validRules(value:unknown):value is HouseRules {
  if(!value || typeof value!=='object' || Array.isArray(value)) return false
  const candidate=value as HouseRules
  return Object.keys(candidate).length===3 &&
    Object.hasOwn(value,'clock') && [2,3,4].includes(candidate.clock) &&
    Object.hasOwn(value,'wallet') && [25,45,70].includes(candidate.wallet) &&
    Object.hasOwn(value,'checkIns') && [0,1,2].includes(candidate.checkIns)
}
export function sameRules(a:HouseRules=classic,b:HouseRules=classic) {
  return a.clock===b.clock && a.wallet===b.wallet && a.checkIns===b.checkIns
}
export function quietTime(ms:number, rules:HouseRules=classic) {
  return Math.round(ms * [1.5, 1, 0.75][rules.checkIns])
}
