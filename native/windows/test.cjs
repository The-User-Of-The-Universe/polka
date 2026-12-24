const {spawnSync} = require("node:child_process");
const assert = require("node:assert/strict");
const path = require("node:path");
const host = process.argv[2];
function call(input) {
  const body = Buffer.from(JSON.stringify(input));
  const size = Buffer.alloc(4);
  size.writeUInt32LE(body.length);
  const r = spawnSync(host, [], {input:Buffer.concat([size,body]),windowsHide:true,timeout:6000});
  assert.equal(r.status,0,String(r.error || r.stderr));
  assert.equal(r.stdout.readUInt32LE(),r.stdout.length-4);
  return JSON.parse(r.stdout.subarray(4)).ok;
}
assert(call({action:"ping"}));
assert(call({action:"icon",extension:"docx"}));
assert(!call({action:"icon",extension:"exe"}));
for(const file of [host,__filename,"\\\\host\\share\\a.docx","C:\\..\\a.docx","C:\\a.txt:stream.pdf","C:\\x.lnk","C:\\x.docm","C:\\x.bat"]) {
  assert(!call({action:"document",path:file}),file);
}
for(const value of [host, __filename, "C:\\Windows\\not-a-folder-1234", "..\\", "\\\\server\\dir", "C:\\Windows\\..", "C:\\Windows\" /select,", "file:///C:/", "C:\\x:y"]) {
  assert.equal(call({action:"open",path:value}),false,value);
}
assert(!call({action:"unknown",path:process.cwd()}));
assert(!call({action:"open",path:process.cwd(),extra:true}));
console.log("Host protocol, invalid requests, files and UNC rejection PASS");
if (process.argv[3]) {
  const folder = path.resolve(process.argv[3]);
  assert(call({action:"open",path:folder+"\\"}));
  console.log("Explorer launch PASS");
}