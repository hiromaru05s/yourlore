import {execFileSync} from 'node:child_process';
const cwd=new URL('../client/expedition/',import.meta.url);
for(const args of [['scripts/build-duel.mjs','--rules-only'],['--test','qa/engine.test.mjs','qa/relics.test.mjs','qa/skills.test.mjs','qa/locked.test.mjs']])
  execFileSync(process.execPath,args,{cwd,stdio:'inherit'});
