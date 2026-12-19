// Queue one in-process request using the render.mjs file protocol.
// Multiple test suites can share the external render host without spawning.
import fs from 'node:fs';
import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';

export async function host({url,size,steps,timeoutMs=90000},save) {
  const dir='.work/render';
  for(const name of ['req','res']) fs.mkdirSync(path.join(dir,name),{recursive:true});
  const id=Date.now()+'_'+process.pid+'.json';
  const request=path.join(dir,'req',id);
  const response=path.join(dir,'res',id);
  const job={url,size,timeoutMs,steps:steps.map(item=>{
    if(typeof item==='string')return {eval:item};
    if(typeof item==='number')return {wait:item};
    return item;
  })};
  fs.writeFileSync(request+'.tmp',JSON.stringify(job));
  fs.renameSync(request+'.tmp',request);
  const limit=Date.now()+timeoutMs+30000;
  while(!fs.existsSync(response)) {
    if(Date.now()>limit)throw new Error('Render host did not answer');
    await delay(160);
  }
  const log=JSON.parse(fs.readFileSync(response,'utf8'));
  fs.unlinkSync(response);
  if(save) {
    fs.mkdirSync(path.dirname(save),{recursive:true});
    fs.writeFileSync(save,JSON.stringify(log,null,2)+'\n');
  }
  if(log.console?.length)console.log(log.console);
  const shaderFailed=log.console?.some(message=>/\[error\]|GL_INVALID|INVALID_OPERATION/.test(message));
  if(!log.ok||log.errors?.length||log.failedRequests?.length||shaderFailed){
    console.error(log);
    throw Error('Render host errors on '+url);
  }
  return log;
}
