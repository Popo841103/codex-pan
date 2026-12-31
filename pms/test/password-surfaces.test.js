import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

test('setup rejects nine characters before initializing a database and accepts ten', t => {
  const dir=mkdtempSync(join(tmpdir(),'jovian-setup-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const db=join(dir,'synthetic.sqlite');
  const run=length=>spawnSync(process.execPath,[fileURLToPath(new URL('../server/setup.js',import.meta.url))],{
    env:{...process.env,PMS_DB:db},encoding:'utf8',
    input:JSON.stringify({username:'setup-test',role:'operations',propertyIds:['TEST-KL'],password:randomUUID().slice(0,length)})
  });
  const short=run(9);
  assert.equal(short.status,1);
  assert.ok(short.stderr.includes('password_length'));
  assert.equal(existsSync(db),false);
  assert.equal(run(10).status,0);
  assert.equal(existsSync(db),true);
});

test('member creation, reset and recovery enforce ten characters and explain the minimum in three languages', () => {
  const web=name=>readFileSync(new URL('../web/'+name,import.meta.url),'utf8');
  for(const name of ['workspace-ui.js','recovery.html','recovery.js']){
    const source=web(name);
    if(name!=='recovery.js'){
      const fields=(source.match(/<input\b[^>]*>/g)||[]).filter(field=>field.includes('autocomplete="new-password"'));
      assert.equal(fields.length,2,name);
      assert.ok(fields.every(field=>field.includes('minlength="10"')),name);
    }
    for(const phrase of ['至少10','10 characters','10 aksara'])assert.ok(source.includes(phrase),name);
  }
});
