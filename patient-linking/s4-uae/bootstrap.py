#!/usr/bin/env python3
"""Own a loopback-only PostgreSQL container; transfer schema, never rows."""
import json, os, subprocess, time
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
NAME='lrx9065s4-pg'
DOCKER=['docker','--host=unix:///var/run/docker.sock']
def run(args,**kwargs):return subprocess.run(args,check=True,**kwargs)
def pg(args,**kwargs):return run(DOCKER+['exec','-i',NAME]+args,**kwargs)
existing=subprocess.run(DOCKER+['inspect',NAME],capture_output=True,text=True)
if existing.returncode==0:
 info=json.loads(existing.stdout)[0]
 if info.get('Config',{}).get('Labels',{}).get('dardoc.devtest')!='synthetic':raise SystemExit('Existing container is not owned by this bootstrap; refusing reuse')
 check=subprocess.check_output(DOCKER+['exec',NAME,'psql','-U','postgres','-d','postgres','-Atc',"SELECT count(*) FROM pg_database WHERE datname='lifestyle_rx_synthetic_portals'"],text=True).strip()
 if check!='1':raise SystemExit('Owned bootstrap incomplete; inspect before removing this disposable container')
 print('Owned synthetic container already exists; run seed to verify dataset safety');raise SystemExit(0)
run(DOCKER+['run','--detach','--name',NAME,'--label','dardoc.devtest=synthetic','--publish','127.0.0.1:55432:5432','--env','POSTGRES_HOST_AUTH_METHOD=trust','--env','POSTGRES_DB=lifestyle_rx_synthetic_schema','postgres:16-alpine'],stdout=subprocess.DEVNULL)
for _ in range(100):
 if subprocess.run(DOCKER+['exec',NAME,'pg_isready','-h','127.0.0.1','-p','5432','-U','postgres'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL).returncode==0:break
 time.sleep(.1)
else:raise SystemExit('Owned PostgreSQL readiness failed')
# No inherited database or provider credentials enter the migration process.
env={k:v for k,v in os.environ.items() if k in ['PATH','HOME','LANG','HTTP_PROXY','HTTPS_PROXY','NO_PROXY','http_proxy','https_proxy','no_proxy','NODE_EXTRA_CA_CERTS','SSL_CERT_FILE']}
env.update(APP_ENV='test',NODE_ENV='test',PGHOST='127.0.0.1',PGPORT='55432',PGUSER='postgres',PGDATABASE='lifestyle_rx_synthetic_schema',PGPASSWORD='')
if any((ROOT/p).exists() for p in ['.env','.env.local']):raise SystemExit('Credential dotenv files refused')
script="import {resetDatabaseToSchemaAndMigrations} from './src/services/dbMigrations.ts';import {pool} from './src/db.ts';try{await resetDatabaseToSchemaAndMigrations();}finally{await pool.end();}"
# Suppress source seed output. Only schema is copied to the application dataset.
result=subprocess.run(['node','--require','./scripts/devtest/no-egress.cjs','--import','tsx','--input-type=module','-e',script],cwd=ROOT,env=env,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
if result.returncode:
 run(DOCKER+['rm','--force',NAME],stdout=subprocess.DEVNULL)
 raise SystemExit('Owned schema migration failed; removed only its new disposable container')
pg(['psql','-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1','-c','CREATE DATABASE lifestyle_rx_synthetic_portals'],stdout=subprocess.DEVNULL)
schema=subprocess.check_output(DOCKER+['exec',NAME,'pg_dump','-U','postgres','--schema-only','--no-owner','--no-acl','lifestyle_rx_synthetic_schema'])
pg(['psql','-U','postgres','-d','lifestyle_rx_synthetic_portals','-v','ON_ERROR_STOP=1'],input=schema,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
pg(['psql','-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1','-c','DROP DATABASE lifestyle_rx_synthetic_schema'],stdout=subprocess.DEVNULL)
print('Empty application schema ready: loopback 55432 / lifestyle_rx_synthetic_portals; no rows copied')
