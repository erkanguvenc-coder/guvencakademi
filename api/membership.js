import {neon} from '@neondatabase/serverless';
const canonical='https://guvenc-chess-academy.vercel.app';
const cookiePattern=/^(?:__Secure-|__Host-)?(?:neon-auth|better-auth)[\w.-]*\.session_token$/;
function cookies(h=''){return String(h).split(';').map(s=>s.trim()).filter(s=>{const i=s.indexOf('=');return i>0&&cookiePattern.test(s.slice(0,i))&&s.length<4096&&/^[\x21-\x7e]+$/.test(s)})}
function writeCookies(res,headers,clear=[]){
 const output=new Map();for(const pair of clear){const name=pair.split('=')[0];output.set(name,name+'=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0')}
 for(const raw of headers?.getSetCookie?.()||[]){const pair=raw.split(';')[0].trim(),name=pair.split('=')[0];if(!cookiePattern.test(name)||pair.length>4096||!/^[-\w.]+=[:\x21-\x7e]*$/.test(pair))continue;
 const m=raw.match(/;\s*max-age=(\d+)/i);const age=m?Math.min(28800,Number(m[1])):28800;output.set(name,pair+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+age)}
 if(output.size)res.setHeader('Set-Cookie',[...output.values()]);
}
function authURL(){const url=new URL(process.env.ACADEMY_AUTH_URL);if(url.protocol!=='https:'||!url.hostname.endsWith('.neon.tech')||url.pathname!=='/guvenc_academy/auth')throw Error('Invalid auth provider');return url.toString().replace(/\/$/,'')}
async function authCall(req,path,method='GET',body){const h={Accept:'application/json',Origin:canonical};const c=cookies(req.headers.cookie).join('; ');if(c)h.Cookie=c;if(body)h['Content-Type']='application/json';return fetch(authURL()+path,{method,headers:h,body:body?JSON.stringify(body):undefined,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000)})}
async function getUser(req,res){if(!cookies(req.headers.cookie).length)return null;const r=await authCall(req,'/get-session?disableCookieCache=true');if(!r.ok)return null;const j=await r.json();const u=j?.user;if(!u||typeof u.id!=='string'||u.id.length>200||u.emailVerified!==true||!j.session||j.session.userId!==u.id||Date.parse(j.session.expiresAt)<=Date.now())return null;writeCookies(res,r.headers);return {id:u.id,name:typeof u.name==='string'?u.name.slice(0,100):'Üye'}}
async function panel(user){
 if(!process.env.ACADEMY_PANEL_DATABASE_URL)throw Error('Missing panel configuration');
 const sql=neon(process.env.ACADEMY_PANEL_DATABASE_URL);
 const out=await sql.transaction([
 sql`SELECT set_config('academy.auth_subject', ${user.id}, true)`,
 sql`SELECT id,role FROM public.accounts WHERE auth_subject=${user.id} LIMIT 1`,
 sql`SELECT id,display_name,level FROM public.students ORDER BY display_name LIMIT 50`,
 sql`SELECT id,title,starts_at,ends_at,status FROM public.lessons ORDER BY starts_at DESC LIMIT 50`,
 sql`SELECT id,title,due_at,status FROM public.assignments ORDER BY due_at NULLS LAST LIMIT 50`,
 sql`SELECT id,name,level,capacity FROM public.groups ORDER BY name LIMIT 50`,
 sql`SELECT id,amount_minor::text AS amount_minor,currency,status,created_at FROM public.payments ORDER BY created_at DESC LIMIT 50`,
 sql`SELECT id,period_start,published_at,report FROM public.progress_reports WHERE published_at IS NOT NULL ORDER BY period_start DESC LIMIT 20`
 ],{readOnly:true});
 const account=out[1][0];if(!account||!['student','parent','coach','admin'].includes(account.role))return {pending:true};
 return {role:account.role,students:out[2],lessons:out[3],assignments:out[4],groups:out[5],payments:out[6],reports:out[7].map(r=>({period_start:r.period_start,published_at:r.published_at,summary:typeof r.report?.summary==='string'?r.report.summary.slice(0,2000):''}))};
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store');res.setHeader('Vary','Cookie');const action=typeof req.query?.action==='string'?req.query.action:'session';
 try{
 if(req.method==='GET'&&action==='session'){const user=await getUser(req,res);if(!user)return res.status(401).json({ok:false});return res.status(200).json({ok:true,name:user.name,panel:await panel(user)})}
 if(req.method!=='POST'||!['login','logout'].includes(action))return res.status(405).json({ok:false});
 if(req.headers.origin!==canonical||!(req.headers['content-type']||'').startsWith('application/json'))return res.status(403).json({ok:false});
 if(action==='login'){const b=req.body||{};const email=typeof b.email==='string'?b.email.trim():'',password=typeof b.password==='string'?b.password:'';if(email.length>254||!/^\S+@\S+\.\S+$/.test(email)||password.length<8||password.length>128)return res.status(400).json({ok:false,message:'E-posta ve şifreyi kontrol edin.'});
 const r=await authCall(req,'/sign-in/email','POST',{email,password,rememberMe:false});if(!r.ok)return res.status(r.status===429?429:401).json({ok:false,message:r.status===429?'Çok fazla deneme. Daha sonra tekrar deneyin.':'Giriş yapılamadı. Hesabınızı ve e-posta doğrulamasını kontrol edin.'});const authCookies=(r.headers.getSetCookie?.()||[]).filter(s=>cookiePattern.test(s.split('=')[0]));if(!authCookies.length)return res.status(502).json({ok:false,message:'Oturum oluşturulamadı.'});writeCookies(res,r.headers);return res.status(200).json({ok:true})}
 const existing=cookies(req.headers.cookie);if(existing.length){try{const r=await authCall(req,'/sign-out','POST',{});if(!r.ok)return res.status(502).json({ok:false,message:'Oturum sunucuda kapatılamadı. Tekrar deneyin.'});writeCookies(res,r.headers,existing)}catch{return res.status(502).json({ok:false,message:'Oturum sunucuda kapatılamadı. Tekrar deneyin.'})}}return res.status(200).json({ok:true});
 }catch{return res.status(503).json({ok:false,message:'Üyelik hizmeti geçici olarak kullanılamıyor.'})}
}