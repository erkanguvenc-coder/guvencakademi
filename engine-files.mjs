import {readdir,mkdir,copyFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
const root='node_modules/stockfish';let dir,files,js;
for(const candidate of [join(root,'bin'),join(root,'src'),root]){try{const list=await readdir(candidate),match=list.find(f=>/^stockfish-18(?:\.0)?-lite-single(?:-[a-f0-9]+)?\.js$/.test(f));if(match){dir=candidate;files=list;js=match;break}}catch(e){if(e.code!=='ENOENT')throw e}}
if(!js)throw Error('Pinned lite-single engine not found in bin, src or package root');
const wasm=js.replace(/\.js$/,'.wasm');
if(!files.includes(wasm))throw Error('Missing '+wasm);
export const enginePath=join(dir,js);
export async function copyEngine(){
  await mkdir('dist/engine',{recursive:true});
  await copyFile(enginePath,join('dist/engine',js));
  await copyFile(join(dir,wasm),join('dist/engine',wasm));
  const license=(await readdir(root)).find(f=>/^(license|copying)(\.(txt|md))?$/i.test(f));
  if(!license)throw Error('Missing Stockfish license');
  await copyFile(join(root,license),'dist/engine/LICENSE.txt');
  await writeFile('dist/engine/config.json',JSON.stringify({script:js,version:'18.0.0'}));
  await writeFile('dist/engine/SOURCE.txt','Stockfish.js 18.0.0 (GPLv3)\nCorresponding source and build instructions: https://github.com/nmrugg/stockfish.js/tree/v18.0.0\nUpstream: https://github.com/official-stockfish/Stockfish\n');
  console.log('Packaged Stockfish:',js,wasm);
}