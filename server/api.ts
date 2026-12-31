import express,{type ErrorRequestHandler} from 'express'
import {createHash,randomBytes} from 'node:crypto'
import bcrypt from 'bcryptjs'
import {z} from 'zod'
import {today,type Query} from './db'
import {slots,reading,validDay} from '../shared/rules'
import type {Redis} from 'ioredis'
const digest=(s:string)=>createHash('sha256').update(s).digest('hex')
const id=z.coerce.number().int().positive().max(2147483647)
const auth=z.object({email:z.string().trim().toLowerCase().email('Enter a valid email.'),password:z.string().min(8,'Use at least 8 characters.').refine(p=>Buffer.byteLength(p)<=72,'Password is too long.')})
const cookie={httpOnly:true,sameSite:'lax' as const,secure:process.env.SECURE_COOKIE==='true',path:'/'}
export function api(q:Query,cache?:Redis){
 const app=express()
 app.disable('x-powered-by')
 app.use(express.json({limit:'12kb'}))
 app.use((req,res,next)=>{
 res.set('Cache-Control','no-store')
 if(req.method!=='GET' && !req.is('application/json'))return res.status(415).json({error:'Use JSON.'})
 res.locals.digest=digest(req.headers.cookie?.match(/(?:^|; *)sid=([a-f0-9]{64})/)?.[1]||'')
 next()
 })
 app.get('/health',async(_,res)=>{await q('SELECT 1');res.json({ok:true})})
 app.post(['/register','/login'],async(req,res)=>{
 const {email,password}=auth.parse(req.body)
 let user
 if(req.path==='/register'){
 const name=z.string().trim().min(1,'Enter your name.').max(80).parse(req.body.name)
 ;[user]=await q('INSERT INTO users(name,email,password_hash) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING RETURNING id',[name,email,await bcrypt.hash(password,10)])
 if(!user)return res.status(409).json({error:'Email already registered.'})
 }else{
 ;[user]=await q('SELECT id,password_hash FROM users WHERE email=$1',[email])
 if(!user||!await bcrypt.compare(password,user.password_hash))return res.status(401).json({error:'Check your email and password.'})
 }
 const token=randomBytes(32).toString('hex')
 await q("DELETE FROM sessions WHERE expires<=now() OR digest=$1",[res.locals.digest])
 await q("INSERT INTO sessions VALUES($1,$2,now()+interval '7 days')",[digest(token),user.id])
 res.cookie('sid',token,{...cookie,maxAge:604800000}).json({ok:true})
 })
 app.use(async(req,res,next)=>{
 const [user]=await q('SELECT id,name,email,role FROM users JOIN sessions ON user_id=id WHERE digest=$1 AND expires>now()',[res.locals.digest])
 if(!user)return res.status(401).json({error:'Please sign in.'})
 res.locals.user=user;next()
 })
 app.get('/me',(_,res)=>res.json({...res.locals.user,today:today()}))
 app.post('/logout',async(_,res)=>{await q('DELETE FROM sessions WHERE digest=$1',[res.locals.digest]);res.clearCookie('sid',cookie).json({ok:true})})
 app.get('/patients',async(_,res)=>{
 if(res.locals.user.role!=='doctor')return res.sendStatus(403)
 res.json(await q('SELECT id,name,email FROM users JOIN assignments ON patient_id=id WHERE doctor_id=$1 ORDER BY name',[res.locals.user.id]))
 })
 app.use(async(req,res,next)=>{
 const u=res.locals.user
 if(u.role==='patient'){
 if(req.query.patient!==undefined)return res.status(403).json({error:'Private readings.'})
 res.locals.uid=u.id
 }else{
 if(req.method!=='GET'||!req.query.patient)return res.status(403).json({error:'Read-only account.'})
 const pid=id.parse(req.query.patient)
 if(!(await q('SELECT 1 FROM assignments WHERE doctor_id=$1 AND patient_id=$2',[u.id,pid])).length)return res.status(403).json({error:'Patient is not assigned.'})
 res.locals.uid=pid
 }
 next()
 })
 const save:express.RequestHandler=async(req,res)=>{
 const uid=res.locals.uid
 const {day,slot,value}=reading(today()).parse(req.body)
 const key=req.method==='PUT'?id.parse(req.params.id):null
 try{
 const args=[uid,day,slot,value]
 const rows=key?await q('UPDATE readings SET day=$2,slot=$3,value=$4 WHERE user_id=$1 AND id=$5 RETURNING id',[...args,key]):await q('INSERT INTO readings(user_id,day,slot,value) VALUES($1,$2,$3,$4) RETURNING id',args)
 if(!rows.length)return res.status(404).json({error:'Reading not found.'})
 res.status(key?200:201).json(rows[0])
 }catch(e:any){
 if(e.code!=='23505')throw e
 const full=(await q('SELECT slot FROM readings WHERE user_id=$1 AND day=$2',[uid,day])).length===4
 res.status(409).json({error:full?'You can add only 4 readings per day.':'You already have an '+slots[slot]+' reading for this date.'})
 }
 }
 app.post('/readings',save);app.put('/readings/:id',save)
 app.delete('/readings/:id',async(req,res)=>{
 const rows=await q('DELETE FROM readings WHERE user_id=$1 AND id=$2 RETURNING id',[res.locals.uid,id.parse(req.params.id)])
 res.status(rows.length?200:404).json(rows[0]||{error:'Reading not found.'})
 })
