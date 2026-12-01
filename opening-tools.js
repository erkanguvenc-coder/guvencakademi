import {Chess} from './chess.js';
import {Engine} from './engine-analysis.js';
const $=id=>document.getElementById(id);
function normalized(pgn){const c=new Chess();c.loadPgn(pgn);const moves=c.history();if(c.getHeaders().FEN||!moves.length||moves.length>120)throw Error('Standart başlangıçtan 1–120 yarım hamle girin.');const out=new Chess();for(const m of moves)out.move(m);return {moves,pgn:out.pgn({maxWidth:0})}}
export function mountOpeningTools(getContext,addLine,chooseLine){
 let positions=null,engine=null,seq=0;
 const note=t=>{$('openingnote').textContent=t};
 function stop(){seq++;engine?.close();engine=null;$('extendline').disabled=false;$('extendcancel').disabled=true}
 function save(pgn,name,eco,source){const n=normalized(pgn);const id='personal:'+crypto.randomUUID();const row={id,eco,name:name.slice(0,100),pgn:n.pgn,moves:n.moves,source};addLine(row);chooseLine(row);note('Çalışma oluşturuldu. Repertuara ekleyip Ezberleme veya Sınav modunda çalışabilirsin.');return row}
 function label(i,m){return (i%2===0?(Math.floor(i/2)+1)+'. ':'')+m}
 function refresh(){const c=getContext(),el=$('fullmoves');el.replaceChildren();$('linesource').textContent=c.line?(c.line.source||'Lichess ECO kataloğu')+' · '+(c.moves.length/2).toFixed(c.moves.length%2?1:0)+' hamle':'';
 $('extendline').disabled=!c.line||!!engine;$('branchfind').disabled=!c.line;$('exportline').disabled=!c.line;$('extendcancel').disabled=!engine;
 if(c.mode!=='learn'||!c.line){$('fullmoves').hidden=true;return}el.hidden=false;
 for(let i=0;i<c.moves.length;i++){const b=document.createElement('button');b.className='movechip'+(i<c.ply?' played':'');b.textContent=label(i,c.moves[i]);b.onclick=()=>c.go(i+1);el.append(b)}}
 $('branchfind').onclick=async()=>{const c=getContext();if(!c.line||c.mode!=='learn'){note('Alternatifleri Öğrenme modunda inceleyin.');return}const box=$('alternatives');box.replaceChildren();note('Konum eşleşmeleri aranıyor…');
 try{if(!positions){const r=await fetch('/positions.json');if(!r.ok)throw Error();positions=await r.json()}const current=getContext();if(current.line?.id!==c.line.id||current.fen!==c.fen)return;
 const k=c.fen.split(' ').slice(0,4).join(' '),hits=positions[k]||[],choices=new Map();for(const [idx,ply] of hits){const row=c.catalog[idx];if(!row||!row.moves[ply])continue;const m=row.moves[ply],remaining=row.moves.length-ply;if(!choices.has(m)||choices.get(m).remaining<remaining)choices.set(m,{row,ply,remaining})}
 for(const [m,{row,ply,remaining}] of [...choices].sort((a,b)=>b[1].remaining-a[1].remaining).slice(0,20)){const b=document.createElement('button');b.className='entry';b.textContent=m+' · '+row.name+' · '+remaining+' devam hamlesi';b.onclick=()=>{const now=getContext();if(now.line?.id!==c.line.id||now.fen!==c.fen){note('Konum değişti; yeniden alternatif ara.');return}try{const g=new Chess();for(const move of [...c.moves.slice(0,c.ply),...row.moves.slice(ply)])g.move(move);save(g.pgn(),row.name+' – konumdan devam',row.eco,'Katalog konum eşleşmesi')}catch{note('Devam dizisi bu konuma uygulanamadı.')}};box.append(b)}
 note(choices.size?choices.size+' farklı katalog devamı bulundu. Birini seçerek yeni çalışma oluştur.':'Katalogda bu konumdan ileri devam yok. Motorla uzatabilir veya PGN ekleyebilirsin.')}catch{note('Konum dizini yüklenemedi.')}}; 
 $('extendline').onclick=async()=>{const c=getContext();if(!c.line||c.mode!=='learn'){note('Motor uzatma için Öğrenme modunu seç.');return}stop();const id=seq,target=Number($('targetplies').value)*2;if(c.moves.length>=target){note('Seçili varyant hedef uzunlukta veya daha uzun.');return}let e;try{$('extendline').disabled=true;$('extendcancel').disabled=false;note('Stockfish hazırlanıyor…');e=await Engine.create();if(id!==seq){e.close();return}engine=e;await e.ready();const g=new Chess();for(const m of c.moves)g.move(m);
 while(g.history().length<target&&!g.isGameOver()){if(id!==seq)return;const result=await e.evaluate(g.fen(),250);if(!result.best)break;g.move(result.best);note('Motor örnek devamı: '+g.history().length+' / '+target+' yarım hamle')}
 if(id!==seq||getContext().line?.id!==c.line.id)return;if(g.history().length<=c.moves.length){note('Daha ileri hamle üretilemedi.');return}save(g.pgn(),c.line.name+' – motor örneği',c.line.eco,'Stockfish 18 örnek devamı; doğrulanmış açılış teorisi değildir.')
 }catch(e){if(id===seq)note(e.message||'Motor çalışmadı.')}finally{e?.close();if(id===seq){engine=null;refresh()}}};
 $('extendcancel').onclick=()=>{stop();note('Motor uzatma iptal edildi.')};
 $('importline').onclick=()=>{try{const pgn=$('custompgn').value.trim();if(pgn.length>20000)throw Error('PGN çok uzun.');save(pgn,$('customname').value.trim()||'Kendi repertuarım','Kişisel','Kullanıcı PGN çalışması');$('custompgn').value=''}catch(e){note(e.message||'Geçersiz PGN.')}};
 $('exportline').onclick=()=>{const c=getContext();if(!c.line)return;const blob=new Blob([c.line.pgn],{type:'application/x-chess-pgn'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='guvenc-repertuar.pgn';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
 return {refresh,stop,clear(){stop();$('alternatives').replaceChildren();note('')}};
}