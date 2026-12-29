import {useState} from 'react';
import App from './App';
import {API_BASE,setActiveDoctorAccount} from './config.js';
import {setApiTokenProvider} from './lib/authFetch.js';

/** Development entry only. The secret is supplied at use time and verified by
 * the isolated backend, never read from a VITE_ environment variable. */
export default function DevTestSignIn() {
 const [secret,setSecret]=useState('');const [ready,setReady]=useState(false);const [error,setError]=useState('');
 async function signIn(event:React.FormEvent){event.preventDefault();setError('');
  try{
   const r=await fetch(new URL('/dev-test/sign-in',API_BASE),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({identity:'doctor',secret}),redirect:'error'});
   setSecret('');if(!r.ok)throw Error(`Test sign-in refused (${r.status})`);
   const result=await r.json();if(result.identity?.doctorId!=='engineer_dev_doctor'||!String(result.token).startsWith('devtest_'))throw Error('Unexpected test identity');
   setApiTokenProvider(()=>Promise.resolve(result.token));setActiveDoctorAccount('mp_engineer_dev');setReady(true);
  }catch(e){setError(e instanceof Error?e.message:'Test sign-in failed');}
 }
 if(ready)return <App doctorEmail="doctor-engineer@example.com" onSignOut={()=>{setApiTokenProvider(null);setReady(false);}}/>;
 return <main className="doctor-auth-page"><form className="doctor-auth-card" onSubmit={signIn}><h1>Synthetic Dev doctor</h1><p>Dr. Engineer Test (dev). Local synthetic records only.</p><label>Dev test secret<input aria-label="Dev test secret" type="password" autoComplete="off" value={secret} onChange={e=>setSecret(e.target.value)}/></label><button type="submit">Sign in to Dev</button>{error&&<p role="alert">{error}</p>}</form></main>;
}
