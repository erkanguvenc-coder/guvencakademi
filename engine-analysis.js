import {Chess} from './chess.js';
export function parseScore(line,turn){
 const m=line.match(/\bscore (cp|mate) (-?\d+)/),d=line.match(/\bdepth (\d+)/),p=line.match(/\bpv (.+)$/);
 if(!m||!d||/\b(?:upperbound|lowerbound)\b/.test(line))return null;
 return {kind:m[1],value:Number(m[2])*(turn==='b'?-1:1),depth:Number(d[1]),pv:p?p[1].trim().split(/\s+/):[]};
}
export function legalSAN(fen,u){
 if(!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(u||''))return null;
 try{return new Chess(fen).move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]}).san}catch{return null}
}
export class Engine{
 constructor(script){this.worker=new Worker('/engine/'+script);this.pending=null;this.closed=false;
 this.worker.onmessage=e=>{for(const l of String(e.data).split(/\r?\n/)){const p=this.pending;if(p&&p.handle(l))break}};
 this.worker.onerror=()=>this.close(Error('Stockfish yüklenemedi.'))}
 static async create(){const r=await fetch('/engine/config.json');if(!r.ok)throw Error('Motor yapılandırması bulunamadı.');const c=await r.json();if(!/^stockfish-18[\w.-]*\.js$/.test(c.script))throw Error('Motor sürümü geçersiz.');return new Engine(c.script)}
 command(msg,match,onLine=()=>{},timeout=15000){if(this.closed)return Promise.reject(Error('Analiz durduruldu.'));if(this.pending)return Promise.reject(Error('Motor meşgul.'));
 return new Promise((resolve,reject)=>{const timer=setTimeout(()=>this.close(Error('Motor zaman aşımı.')),timeout);
 this.pending={reject:e=>{clearTimeout(timer);reject(e)},handle:l=>{try{onLine(l);if(match(l)){clearTimeout(timer);this.pending=null;resolve(l);return true}}catch(e){this.close(e);return true}return false}};
 try{this.worker.postMessage(msg)}catch(e){this.close(e)}})}
 async ready(){await this.command('uci',l=>l.trim()==='uciok');this.worker.postMessage('setoption name Hash value 16');await this.command('isready',l=>l.trim()==='readyok')}
 async evaluate(fen,ms=220){const c=new Chess(fen);
 if(c.isGameOver())return {terminal:true,kind:c.isCheckmate()?'mate':'cp',value:c.isCheckmate()?(c.turn()==='w'?-1:1):0,depth:0,best:null,pv:[]};
 let result=null;this.worker.postMessage('position fen '+c.fen());
 const last=await this.command('go movetime '+Math.max(50,Math.min(1500,ms)),l=>/^bestmove\s/.test(l),l=>{const s=parseScore(l,c.turn());if(s)result=s},12000);
 const san=legalSAN(fen,last.split(/\s+/)[1]);if(!san||!result)throw Error('Motor geçerli değerlendirme üretmedi.');
 const pv=[],q=new Chess(fen);for(const u of result.pv.slice(0,10)){try{pv.push(q.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]}).san)}catch{break}}
 return {...result,best:san,pv}}
 close(e=Error('Analiz iptal edildi.')){if(this.closed)return;this.closed=true;this.worker.terminate();const p=this.pending;this.pending=null;if(p)p.reject(e)}
}
export function describe(s){if(s.kind==='mate')return (s.value>=0?'Beyaz':'Siyah')+' mat'+(s.terminal?' etti':' · '+Math.abs(s.value)+' hamle');return (s.value>0?'+':'')+(s.value/100).toFixed(2)+' (Beyaz açısından)'}
export async function analyseGame(e,fen,moves,progress){const c=new Chess(fen),n=Math.min(moves.length,80),rows=[];let before=await e.evaluate(c.fen(),180);
 for(let i=0;i<n;i++){const t=c.turn(),num=c.moveNumber(),label=num+(t==='w'?'. ':'... ')+moves[i];c.move(moves[i]);const after=await e.evaluate(c.fen(),180),loss=before.kind==='cp'&&after.kind==='cp'?Math.max(0,(before.value-after.value)*(t==='w'?1:-1)):null;
 rows.push({ply:i+1,label,best:before.best,before,after,loss});before=after;progress(i+1,n)}return rows}
export function mountEngine(getContext,showPly){
 const $=id=>document.getElementById(id);let active=null,generation=0;
 function cancel(){generation++;active?.close();active=null;$('enginecancel').disabled=true;$('enginepos').disabled=false;$('enginegame').disabled=false}
 function reset(){cancel();$('engineout').replaceChildren();$('enginestatus').textContent='Motor analizi için konum veya oyun seç.'}
 function paragraph(t){const p=document.createElement('p');p.textContent=t;return p}
 async function run(all){const context=getContext();if(all&&!context.game){$('enginestatus').textContent='Önce PGN oyunu seç.';return}cancel();const id=generation;let e;
 $('enginepos').disabled=true;$('enginegame').disabled=true;$('enginecancel').disabled=false;$('engineout').replaceChildren();$('enginestatus').textContent='Stockfish yükleniyor…';
 try{e=await Engine.create();if(id!==generation){e.close();return}active=e;await e.ready();if(id!==generation)return;
 if(!all){$('enginestatus').textContent='Konum hesaplanıyor…';const r=await e.evaluate(context.fen,750);if(id!==generation)return;$('engineout').append(paragraph('İncelenen konum: '+context.ply+' yarım hamle sonrası'),paragraph('Değerlendirme: '+describe(r)),paragraph('En iyi hamle: '+(r.best||'Oyun sona erdi')),paragraph('Derinlik: '+r.depth),paragraph('Ana devam: '+(r.pv.join(' ')||'—')))}
 else{const g=context.game,rows=await analyseGame(e,g.fen,g.moves,(i,n)=>{if(id===generation)$('enginestatus').textContent='Hamle analizi: '+i+' / '+n});if(id!==generation)return;
 $('engineout').append(paragraph(rows.length+' yarım hamle incelendi.'+(g.moves.length>rows.length?' İlk 80 yarım hamleyle sınırlı.':'')),paragraph('En büyük sayısal değerlendirme kayıpları'));
 const largest=rows.filter(r=>r.loss!==null&&r.loss>0).sort((a,b)=>b.loss-a.loss).slice(0,5);if(!largest.length)$('engineout').append(paragraph('Sayısal kayıp bulunamadı.'));
 for(const r of largest){const b=document.createElement('button');b.className='entry';b.textContent=r.label+' · '+(r.loss/100).toFixed(2)+' piyonluk fark · öneri: '+(r.best||'—');b.onclick=()=>showPly(r.ply-1);$('engineout').append(b)}
 const mate=rows.filter(r=>r.before.kind!==r.after.kind).slice(0,5);for(const r of mate)$('engineout').append(paragraph(r.label+' · '+describe(r.before)+' → '+describe(r.after)));
 $('engineout').append(paragraph('Hızlı ön değerlendirmedir. Sayısal fark tek başına hata/gaf sınıflandırması değildir.'))}
 $('enginestatus').textContent='Stockfish 18 · Analiz tamamlandı.'
 }catch(err){if(id===generation)$('enginestatus').textContent=err?.message||'Analiz başarısız.'}
 finally{e?.close();if(id===generation){active=null;$('enginepos').disabled=false;$('enginegame').disabled=false;$('enginecancel').disabled=true}}}
 $('enginepos').onclick=()=>run(false);$('enginegame').onclick=()=>run(true);$('enginecancel').onclick=()=>{cancel();$('enginestatus').textContent='Analiz iptal edildi.'};return {reset,cancel}
}