import os,json,subprocess,pathlib
root=pathlib.Path('/workspace/patient-linking-work/RealBackend')
containers=['lifestyle-rx-devtest-pg','lifestyle-rx-devtest-mongo']
def remove_owned():
 for name in containers:
  r=subprocess.run(['docker','--host=unix:///var/run/docker.sock','inspect',name],capture_output=True,text=True)
  if r.returncode:continue
  data=json.loads(r.stdout)[0]
  if data['Config']['Labels'].get('dardoc.devtest')!='synthetic':raise RuntimeError('Unowned container refused')
  subprocess.run(['docker','--host=unix:///var/run/docker.sock','rm','-f',name],check=True,stdout=subprocess.DEVNULL)
log=open('/workspace/patient-linking-work/doctor-dashboard/patient-linking/usage.log','w')
def run(args,**kw):
 kw.setdefault('stdout',log);kw.setdefault('stderr',subprocess.STDOUT)
 subprocess.run(args,cwd=root,check=True,**kw)
env={k:v for k,v in os.environ.items() if k in ['PATH','HOME','LANG','HTTP_PROXY','HTTPS_PROXY','NO_PROXY','http_proxy','https_proxy','no_proxy','NODE_EXTRA_CA_CERTS','SSL_CERT_FILE']}
try:
 remove_owned()
 run(['python3','scripts/devtest/bootstrap.py'],env=env)
 run(['docker','--host=unix:///var/run/docker.sock','run','--detach','--name',containers[1],'--label','dardoc.devtest=synthetic','--publish','127.0.0.1:57017:27017','mongo:7','--bind_ip_all'],stdout=subprocess.DEVNULL)
 seed={**env,'LIFESTYLE_RX_DEVTEST_ENABLED':'true','APP_ENV':'local','DEVTEST_BACKEND_URL':'http://127.0.0.1:3991','PGHOST':'127.0.0.1','PGPORT':'55432','PGUSER':'postgres','PGDATABASE':'lifestyle_rx_synthetic_portals'}
 run(['node','scripts/devtest/seed.mjs'],env=seed)
 proof={**env,'PROOF_DOCTOR_UI':'/workspace/patient-linking-work/doctor-ui'}
 run(['node','scripts/devtest/patient-linking-proof.mjs'],env=proof)
finally:
 remove_owned()
 log.write('Owned synthetic database containers removed\n');log.close()
 pathlib.Path('/workspace/patient-linking-work/doctor-dashboard/patient-linking/cleanup.json').write_text(json.dumps({'owned_database_containers_removed':True,'containers':containers,'provider_workers_started':False},indent=2)+'\n')
 print('Owned synthetic database containers removed; sanitized usage.log saved')
