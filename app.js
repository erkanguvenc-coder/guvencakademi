import { Chess } from './chess.js';
const $=id=>document.getElementById(id), board=$('board'), symbols={p:'♟',n:'♞',b:'♝',r:'♜',q:'♛',k:'♚'};
let data=[],filtered=[],limit=60,line=null,history=[],game=new Chess(),index=0,picked=null,finished=false;
let state={correct:0,wrong:0,done:0,saved:[]};try{let v=JSON.parse(localStorage.getItem('gca-v1'));if(v&&Array.isArray(v.saved))state={...state,...v}}catch{}
const aliases={'Sicilian':'Sicilya','French':'Fransız','Spanish':'İspanyol','Ruy Lopez':'İspanyol','Italian':'İtalyan','Caro-Kann':'Caro-Kann','English':'İngiliz','Dutch':'Hollanda','King’s Indian':'Şah Hint',"King's Indian":'Şah Hint','Nimzo-Indian':'Nimzo-Hint',"Queen's Gambit":'Vezir Gambiti','Scandinavian':'İskandinav','Scotch':'İskoç','Vienna':'Viyana','Grünfeld':'Grünfeld','Slav':'Slav','Pirc':'Pirc','London':'Londra','Petrov':'Petrov','Russian':'Rus','Defense':'Savunması','Game':'Oyunu','Opening':'Açılışı','Variation':'Varyantı','Gambit':'Gambiti','Attack':'Atak'};
function tr(n){let out=n;for(const [a,b] of Object.entries(aliases))out=out.replaceAll(a,b);return out}
function normalize(s){return s.toLocaleLowerCase('tr').normalize('NFD').replace(/\p{Diacritic}/gu,'').replaceAll('ı','i')}
function persist(){try{localStorage.setItem('gca-v1',JSON.stringify(state))}catch{}for(let k of ['correct','wrong','done'])$(k).textContent=state[k];renderSaved()}
function renderSaved(){const list=$('saved');list.replaceChildren();if(!state.saved.lengt���q�^