import {spawnSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'

const cwd=fileURLToPath(new URL('.',import.meta.url))
const project='emi-'+randomUUID()
const env={...process.env,LAB_PASSWORD:randomUUID()}
const rows=process.argv.includes('--full')?100000:1000
function run(args,input){
  const p=spawnSync('docker',['compose','-p',project,'-f','compose.yaml',...args.split(' ')],
    {cwd,env,input,encoding:'utf8',maxBuffer:8*1024*1024})
  if(p.error) throw p.error
  process.stdout.write(p.stdout)
  process.stderr.write(p.stderr)
  assert.equal(p.status,0,args)
  return p.stdout
}
const sql=(db,input)=>run('exec -T db psql -X -U postgres -At -v ON_ERROR_STOP=1 -v rows='+rows+' -d '+db,input)
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8')
const fingerprint=`SELECT count(*),md5(string_agg(md5(id::text||user_id::text||embedding::text),'' ORDER BY id)) FROM memories;`
function check(db){
 sql(db,read('constraints.sql'))
 const meta=sql(db,`SELECT current_setting('server_version_num')::int/10000;
 SELECT extversion FROM pg_extension WHERE extname='vector';
 SELECT count(*) FROM pg_extension WHERE extname='pg_trgm';
 SELECT count(*) FROM pg_tables WHERE schemaname='public' AND rowsecurity;
 SELECT count(*) FROM pg_index WHERE indexrelid='memory_cosine'::regclass AND indisvalid;
 SELECT count(*) FROM flyway_schema_history WHERE success AND version='1';` )
 assert.match(meta.trim(),/^17\s+0\.8\.\d+\s+1\s+9\s+1\s+1$/)
 const digest=sql(db,fingerprint).trim()
 assert.ok(digest.startsWith(rows+'|'))
 const plan=sql(db,read('probe.sql'))
 assert.match(plan,/Index Scan using memory_cosine/i)
 return digest
}
run('version')
try {
 run('up -d --wait db')
 for(const action of ['migrate','migrate','validate']) run('run --rm --no-deps migrate '+action)
 sql('lab','\\timing on\n'+read('seed.sql'))
 const before=check('lab')
 run('exec -T db pg_dump -U postgres -Fc -f /tmp/lab.dump lab')
 run('exec -T db createdb -U postgres restored')
 run('exec -T db pg_restore -U postgres --exit-on-error -d restored /tmp/lab.dump')
 sql('restored','ANALYZE memories;')
 assert.equal(check('restored'),before)
 sql('restored',`BEGIN;
 DELETE FROM users WHERE id=md5('0')::uuid;
 DO $$ BEGIN IF EXISTS(SELECT FROM memories WHERE user_id=md5('0')::uuid)
 THEN RAISE EXCEPTION 'delete failed'; END IF; END $$;
 ROLLBACK;`)
 console.log('PASS',rows,'synthetic vectors, migration, isolation, restore and cascade')
} finally {run('down -v --remove-orphans')}
