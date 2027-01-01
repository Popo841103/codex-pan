// Only synthetic fixtures on loopback. No desktop profile or existing service is used.
// node verification/run-desk-and-rates.mjs <playwright/index.mjs> <new output folder> [msedge|chrome]
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync,mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {basename,join,resolve} from 'node:path';

const [pkg,dir,channel='msedge']=process.argv.slice(2);
assert(pkg&&dir&&['msedge','chrome'].includes(channel));
const edge=channel==='msedge',label=edge?'EDGE':'CHROME';
const browserPath=edge?process.env.EDGE_PATH:process.env.CHROME_PATH;
assert(browserPath&&existsSync(browserPath)&&basename(browserPath).toLowerCase()===(edge?'msedge.exe':'chrome.exe'));
const modulePath=resolve(pkg);
assert(existsSync(modulePath));
const out=resolve(dir);
mkdirSync(out); // never reuse an earlier PASS file
const folder=fileURLToPath(new URL('.',import.meta.url));
const scripts=['edge-rate-batch','edge-shared-review','browser-rate-current','browser-desk-journey'];
const env={};
for(const [name,value] of Object.entries(process.env)){
  if(!/^(?:PMS_|READONLY_OPS_|ALLOW_CHROMIUM_FALLBACK$)/i.test(name))env[name]=value;
}
Object.assign(env,{CHROME_PATH:browserPath,EDGE_PATH:browserPath,JOVIAN_TEST_BROWSER:channel});
if(!edge)env.ALLOW_CHROMIUM_FALLBACK='1';
function digest(){
  const hash=createHash('sha256');
  const files=scripts.concat('run-desk-and-rates').map(s=>'verification/'+s+'.mjs');
  for(const sub of ['server','src','web']){
    for(const name of readdirSync(resolve(folder,'..',sub)).sort()){
      if(/\.(?:js|mjs|css|html)$/.test(name))files.push(sub+'/'+name);
    }
  }
  for(const file of files){
    hash.update(file+'\0');
    hash.update(readFileSync(resolve(folder,'..',file),'utf8').replaceAll('\r\n','\n'));
    hash.update('\0');
  }
  return hash.digest('hex');
}
const languages=['zh','en','ms'];
const report={browser:channel,source:digest(),started:new Date().toISOString(),completed:[],pass:false};
const save=()=>writeFileSync(join(out,'checks.json'),JSON.stringify(report,null,2)+'\n');
save();
try{
  for(const script of scripts){
    console.log('['+(report.completed.length+1)+'/4]',label,script);
    const shots=join(out,script);
    const result=spawnSync(process.execPath,[join(folder,script+'.mjs'),modulePath,shots,channel],
      {env,encoding:'utf8',windowsHide:true,timeout:600000,killSignal:'SIGTERM'});
    const lines=(result.stdout||'').split(/\r?\n/);
    const failure=result.stderr||'';
    // Store only fixed checkpoint messages. Raw browser exceptions can contain form contents.
    const safe=lines.filter(line=>/^(PASS |Microsoft Edge |Chromium fallback |Passed two atomic writes|JOVIAN SHARED TEST PASS)/.test(line));
    writeFileSync(join(out,script+'.log'),safe.join('\n')+'\n');
    if(result.status!==0){
      report.problem=/TransactNamedPipe|crashpad/i.test(failure)?'Browser failed to start':
        result.error?.code==='ETIMEDOUT'?'Timeout':(failure.match(/(?:AssertionError|TimeoutError|browserType\.launch|SyntaxError)/)?.[0]||'Test failed');
      throw Error(report.problem);
    }
    if(script==='edge-rate-batch'){
      assert(safe.some(line=>line.startsWith(edge?'Microsoft Edge ':'Chromium fallback ')));
      assert(safe.some(line=>line.startsWith('Passed two atomic writes, 20 audited rows')));
      for(const suffix of ['preview','reload','history'])assert(existsSync(join(shots,'rates-'+suffix+'.png')));
    }else if(script==='edge-shared-review'){
      assert(safe.includes('JOVIAN SHARED TEST PASS | 1 batch | 12 changes | 4 CTA | R01 | '+(edge?'Edge':'Chromium')));
      for(const suffix of ['preview','amounts','history'])assert(existsSync(join(shots,'rates-'+suffix+'.png')));
    }else if(script==='browser-rate-current'){
      for(const lang of languages){
        const checkpoints=safe.filter(line=>line.startsWith('PASS '+lang+' '));
        assert.equal(checkpoints.length,9);
        assert(checkpoints.some(line=>line.includes('two entries in report and CSV')));
        assert(checkpoints.some(line=>line.includes('one child repair in preview, history and CSV')));
        assert(checkpoints.some(line=>line.includes('changed rates cleared confirmation before submit; copied MYR 1,234.56 finds 3 matching rows and CSV')));
        for(const name of ['notice-review','copied-price'])assert(existsSync(join(shots,lang+'-'+name+'.png')));
      }
    }else{
      const desk=JSON.parse(readFileSync(join(shots,channel+'-desk.json'),'utf8'));
      assert.equal(desk.channel,channel);
      assert.deepEqual(desk.results.map(row=>row.language).sort(),[...languages].sort());
      for(const row of desk.results){
        assert.equal(row.steps.length,12);
        assert.equal(row.charge,24000);
        assert.equal(row.depositNet,0);
        assert.equal(row.variance,0);
      }
      report.version=desk.version;
    }
    report.completed.push(script);save();
  }
  assert.equal(digest(),report.source,'Candidate changed during the run');
  report.pass=true;
}catch{
  report.failed=scripts[report.completed.length]||'source';
  process.exitCode=1;
}finally{
  report.finished=new Date().toISOString();
  save();
  const message=label+(report.pass?' PASS':' FAIL - '+report.failed+' - '+(report.problem||'checkpoint mismatch'));
  writeFileSync(join(out,'result.txt'),message+'\n');
  console.log(message);
}
