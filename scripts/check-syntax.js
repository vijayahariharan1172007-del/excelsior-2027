const fs=require('fs');
const path=require('path');
const {spawnSync}=require('child_process');
const root=path.resolve(__dirname,'..');
const ignored=new Set(['.git','node_modules','.netlify']);
const files=[];
function walk(dir){for(const item of fs.readdirSync(dir,{withFileTypes:true})){if(item.isDirectory()){if(!ignored.has(item.name))walk(path.join(dir,item.name));}else if(item.isFile()&&item.name.endsWith('.js'))files.push(path.join(dir,item.name));}}
walk(root);
let failed=0;
for(const file of files){const result=spawnSync(process.execPath,['--check',file],{encoding:'utf8'});if(result.status!==0){failed++;process.stderr.write('\nSYNTAX ERROR: '+path.relative(root,file)+'\n'+(result.stderr||result.stdout));}}
if(failed){process.stderr.write('\n'+failed+' JavaScript file(s) failed syntax validation.\n');process.exit(1);}
process.stdout.write('Syntax check passed for '+files.length+' JavaScript files.\n');
