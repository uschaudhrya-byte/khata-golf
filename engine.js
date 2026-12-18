// Pure deterministic calculation engine. All currency amounts are integer PKR.
export const SEGMENTS = {front:[1,9],back:[10,18],overall:[1,18]};
export const LABELS = {front:'Front 9',back:'Back 9',overall:'Overall 18'};
export function handicap(players) {
  const low = Math.min(...players.map(p=>p.hcap));
  return Object.fromEntries(players.map(p=>[p.id,Math.round((p.hcap-low)*.75)]));
}
export function strokes(hcap,si) {return Math.floor(hcap/18)+(si<=hcap%18?1:0);}
export function points(net) {
  return net.map(n=>{const ahead=net.filter(x=>x<n).length,tied=net.filter(x=>x===n).length;
    return [4,2,0].slice(ahead,ahead+tied).reduce((a,b)=>a+b,0)/tied;});
}
export function matchOptions(players, teamA=[]) {
  const ids=players.map(p=>p.id), out=[];
  if(ids.length===4 && teamA.length===2) out.push({id:'team',type:'team',sides:[teamA,ids.filter(id=>!teamA.includes(id))]});
  if(ids.length===3) out.push({id:'three',type:'three',sides:ids.map(id=>[id])});
  for(let i=0;i<ids.length;i++) for(let j=i+1;j<ids.length;j++)
    out.push({id:'s-'+ids[i]+'-'+ids[j],type:'single',sides:[[ids[i]],[ids[j]]]});
  return out;
}
export function holeData(round,match,hole) {
  const ids=match.sides.flat(), players=round.players.filter(p=>ids.includes(p.id));
  const hc=handicap(players), gross=round.scores[hole-1]||{}, si=round.course.holes[hole-1].si;
  if(ids.some(id=>!Number.isInteger(gross[id])||gross[id]<1)) return null;
  const net=Object.fromEntries(ids.map(id=>[id,gross[id]-strokes(hc[id],si)]));
  const best=match.sides.map(side=>Math.min(...side.map(id=>net[id])));
  return {net,best,points:match.type==='three'?points(best):null,delta:Math.sign(best[1]-best[0])};
}
export function segmentResult(round,match,start,end,horizon=18) {
  let lead=0,last=start-1,decided=false,winner=null, totals=match.sides.map(()=>0),holes=[];
  for(let h=start;h<=Math.min(end,horizon);h++){
    const d=holeData(round,match,h); if(!d) break;
    last=h; holes.push({hole:h,...d});
    if(match.type==='three') totals=totals.map((v,i)=>v+d.points[i]);
    else lead+=d.delta;
    if(match.type!=='three' && Math.abs(lead)>end-h){decided=true;winner=lead>0?0:1;break;}
  }
  if(last===end && !decided) {
    decided=true;
    if(match.type==='three'){
      const max=Math.max(...totals); winner=totals.filter(v=>v===max).length===1?totals.indexOf(max):null;
    } else winner=lead===0?null:lead>0?0:1;
  }
  return {start,end,last,lead,totals,holes,decided,winner};
}
export function evaluate(round,horizon=18) {
  const rows=[], transfers=[], issues=[];
  const transfer=(from,to,amount,row)=>{if(amount>0)transfers.push({from,to,amount,matchId:row.matchId,segment:row.segment,press:row.press});};
  function settle(row,match){
    if(!row.decided||row.winner===null)return;
    const winners=match.sides[row.winner], losers=match.sides.filter((_,i)=>i!==row.winner).flat();
    losers.forEach((id,i)=>transfer(id,winners[i%winners.length],row.amount,row));
  }
  for(const m of round.matches){
    const front=segmentResult(round,m,1,9,9);
    const double=m.double;
    const doubleValid=!!(double && m.type!=='three' && m.amounts.front>0 && m.amounts.back>0 && front.decided && Array.from({length:9},(_,i)=>holeData(round,m,i+1)).every(Boolean) &&
      (front.winner===null?double.by==='both':double.by===1-front.winner));
    if(double&&!doubleValid) issues.push({matchId:m.id,kind:'double',message:'Double no longer valid after score correction.'});
    for(const [segment,[start,end]] of Object.entries(SEGMENTS)){
      const base=m.amounts[segment];if(!base)continue;
      const result=segmentResult(round,m,start,end,horizon);
      const amount=base*(segment==='back'&&doubleValid&&horizon>=10?2:1);
      const row={...result,matchId:m.id,segment,amount,press:false};rows.push(row);settle(row,m);
      const event=m.presses?.[segment];
      if(event){
        const at=segmentResult(round,m,start,end,event.after);
        const valid=m.type!=='three'&&Number.isInteger(event.after)&&event.after>=start&&event.after<end&&at.decided&&at.winner!==null&&event.by===1-at.winner&&
          // Every hole up to the press declaration must have been scored.
          Array.from({length:event.after-start+1},(_,i)=>holeData(round,m,start+i)).every(Boolean);
        if(!valid){issues.push({matchId:m.id,segment,kind:'press',message:'Press no longer valid after score correction.'});continue;}
        if(horizon>=event.after){
          const p={...segmentResult(round,m,event.after+1,end,horizon),matchId:m.id,segment,amount,press:true};
          rows.push(p);settle(p,m);
        }
      }
    }
  }
  const balances=Object.fromEntries(round.players.map(p=>[p.id,0]));
  for(const t of transfers){balances[t.from]-=t.amount;balances[t.to]+=t.amount;}
  return {rows,transfers,balances,payments:netPayments(balances),issues};
}
export function netPayments(balances){
  const debts=Object.entries(balances).filter(([,n])=>n<0).map(([id,n])=>[id,-n]).sort((a,b)=>b[1]-a[1]);
  const credits=Object.entries(balances).filter(([,n])=>n>0).sort((a,b)=>b[1]-a[1]);
  const out=[];for(const d of debts)for(const c of credits){const amount=Math.min(d[1],c[1]);if(amount>0){out.push({from:d[0],to:c[0],amount});d[1]-=amount;c[1]-=amount;}}return out;
}
export function completedHoles(round){let n=0;for(const s of round.scores){if(!round.players.every(p=>Number.isInteger(s[p.id])&&s[p.id]>0))break;n++;}return n;}
export function canPress(round,m,segment,after){
  const bounds=SEGMENTS[segment];if(!bounds||m.type==='three'||!m.amounts[segment]||m.presses?.[segment]||after<bounds[0]||after>=bounds[1]||after>completedHoles(round))return null;
  const r=segmentResult(round,m,...bounds,after);return r.decided&&r.winner!==null?1-r.winner:null;
}
export function canDouble(round,m){
  if(m.type==='three'||!m.amounts.front||!m.amounts.back||m.double||completedHoles(round)<9)return null;
  const r=segmentResult(round,m,1,9,9);return r.winner===null?'both':1-r.winner;
}
