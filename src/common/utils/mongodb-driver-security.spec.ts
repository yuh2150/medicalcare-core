import { spawnSync } from 'child_process';
import { resolve } from 'path';

describe('P0 MongoDB driver SRV security', () => {
  it('rejects a crafted SRV target before any socket connection in both installed driver trees', () => {
    const script = `const assert=require('node:assert/strict'),dns=require('node:dns'),net=require('node:net'),tls=require('node:tls');
      dns.promises.resolve=async (_name,type)=>type==='SRV'?[{name:'attacker.example/.audit.invalid',port:27017,priority:0,weight:0}]:[];
      net.createConnection=()=>{throw new Error('UNEXPECTED_NETWORK_CONNECTION');};
      tls.connect=()=>{throw new Error('UNEXPECTED_NETWORK_CONNECTION');};
      (async()=>{for(const Client of [require('mongoose').mongo.MongoClient,require('mongodb').MongoClient]){
        const client=new Client('mongodb+srv://cluster.audit.invalid/regression',{serverSelectionTimeoutMS:100,connectTimeoutMS:100});
        try{await assert.rejects(client.connect(),/Invalid DNS host name/);}finally{await client.close();}
      }console.log('SRV targets rejected before connection');})().catch(error=>{console.error(error.message);process.exitCode=1;});`;
    const result = spawnSync(process.execPath, ['-e', script], {
      cwd: resolve(__dirname, '../../..'),
      encoding: 'utf8',
      timeout: 10000,
    });
    expect(result.error).toBeUndefined();
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('SRV targets rejected before connection');
  });
});
