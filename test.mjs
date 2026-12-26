import ww from './data/war.js';import jp from './data/japan.js';import it from './data/italy.js';import de from './data/germany.js';import es from './data/spain.js';
import {events,chains} from './data/timeline.js';
import {pickQuiz,grade,addDays,right,pickEvents,gap} from './core.js';
const A=(c,m)=>{if(!c){console.log('FAIL',m);process.exitCode=1}};
const QS=[ww,jp,it,de,es].flatMap(u=>u.questions.map(q=>({...q,u:u.id})));
A(QS.every(q=>q.x&&q.q),'explain');A(right({a:['5·15 사건']},'5.15 사건'),'norm');A(right({a:['영일 동맹']},' 영일동맹 '),'space');A(!right({a:['자르']},''),'empty');A(!right({a:['자르']},'라인란트'),'wrong');
A(gap('2026-12-26','2027-01-31')===36,'gap');A(addDays('2026-12-31',1)==='2027-01-01','add');
for(const l of ['mix','ww','jp','it','de','es','in'])for(let i=0;i<50;i++){const e=pickEvents(events,l);A(e.length===5,'five '+l);A(e.every((x,i)=>!i||x.at>e[i-1].at),'sorted')}
for(const [min,acc] of [[30,.8],[15,.8],[60,.7]]){const set={min,end:'2027-01-31',lf:'2027-01-04',lt:'2027-01-15',focus:'all',start:'2026-12-26'};const prog={};const out=[];
 for(let d=set.start;d<=set.end;d=addDays(d,1)){const p=pickQuiz(QS,prog,set,d);for(const id of [...p.due,...p.fresh])prog[id]=grade(prog[id],Math.random()<acc,d);out.push(p.due.length+'+'+p.fresh.length)}
 console.log(min+'분',out.join(' '),'| 미학습',QS.length-Object.keys(prog).length,'익힘',Object.values(prog).filter(p=>p.b>=2).length+'/'+QS.length)}
