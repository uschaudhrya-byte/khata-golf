export const collections=['players','courses','rounds'];
export const emptyState=()=>({version:1,players:[],courses:[],rounds:[]});
export function canonical(v){
 if(Array.isArray(v))return '['+v.map(canonical).join(',')+']';
 if(v&&typeof v==='object')return '{'+Object.keys(v).sort().filter(k=>v[k]!==undefined).map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';
 return JSON.stringify(v);
}
export function changes(before,after){
 const result=[];
 for(const col of collections){
  const old=new Map(before[col].map(x=>[x.id,canonical(x)])),next=new Map(after[col].map(x=>[x.id,canonical(x)]));
  for(const id of new Set([...old.keys(),...next.keys()])){
   const expected=old.get(id)??null,payload=next.get(id)??null;
   if(expected!==payload)result.push({col,id,expected,payload});
  }
 }
 return result;
}
export function verifyExpected(change,actual){
 if(actual!==change.expected)throw new Error('Another editor changed this record. Your edit was not saved.');
}
