import {it,expect} from 'vitest'
import {places,place,precinct,airport} from '../shared/city'
import {stockAt} from '../shared/commerce'
import {matchesPlace,stockMatch} from '../src/atlas-search'
const find=(q:string)=>places.filter(p=>matchesPlace(p,q))
it('finds a stop by what you need instead of its storefront name',()=>{
  expect(find('chopper')).toContain(place(airport))
  expect(find('jail')).toContain(place(precinct))
  expect(find('gift').some(p=>p.game==='Florist')).toBe(true)
  expect(find('gift').some(p=>p.game==='Chocolate')).toBe(true)
  expect(find(' MINT GUM  ').some(p=>p.game==='Pharmacy')).toBe(true)
  expect(find('toilet').length).toBeGreaterThan(0)
  expect(find('mini-golf').some(p=>p.id===13)).toBe(true)
  expect(find('')).toHaveLength(places.length)
  expect(find('xxyyzznonexistent')).toHaveLength(0)
})
it('gets prices and inventory from the current product list and never invents stock',()=>{
  const [pharmacy]=places.filter(p=>p.game==='Pharmacy')
  const product=stockAt(pharmacy.id).find(q=>q.prop===32)!
  expect(stockMatch(pharmacy,'water')).toEqual(product)
  expect(stockMatch(pharmacy,'beer')).toBeUndefined()
  expect(stockMatch(place(precinct),'water')).toBeUndefined()
  expect(stockMatch(pharmacy,'')).toBeUndefined()
  expect(find('pharmacy water')).toContain(pharmacy)
  expect(find('water').every(p=>stockMatch(p,'water'))).toBe(true)
  expect(find('Water Street').some(p=>p.id===0)).toBe(true)
})