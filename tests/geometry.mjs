import {readFileSync} from 'node:fs'
import {roadY} from '../site/world.js'
import assert from 'node:assert/strict'
const {roads}=JSON.parse(readFileSync(new URL('../site/data/uttara.json',import.meta.url)))
const [bridge]=roads.filter(r=>r[0].startsWith('w500030026:'))
const y=([id,w,c,l,b])=>roadY(id,c,l,b)
for(const node of bridge[0].split(':').slice(1)){
  assert(roads.some(r=>r[0]!==bridge[0]&&r[0].split(':').slice(1).includes(node)&&Math.abs(y(r)-y(bridge))<.05),node)
}
assert.equal(y(bridge),y(['w24543976:391665021:4911922664',8,2,0,0]))
assert.equal(roadY('w000:1:2',2,2,1),9.6)
console.log('Passed: exact Gausul Azam deck and both shared-node approach elevations')
