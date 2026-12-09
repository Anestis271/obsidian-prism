// Channel 6 Inline Diff Parser & Payload Extractor (vendor/inline-diff/inline-diff-renderer.js)
(function(root){
'use strict';
const G=root||(typeof globalThis!=='undefined'?globalThis:typeof window!=='undefined'?window:null);
if(!G)return;
function createInlineDiffParser(isStr,isFn,isObj,ga,trunc,MAX_BYTES,MAX_CLIENT_LINES){
function baseUri(u){const p=String(u||'').replace(/\\/g,'/').replace(/^file:\/\/\/?/i,'').split(/[?#]/,1)[0].split('/').filter(Boolean);return p.length?p[p.length-1]:'';}
function isUniDiff(raw){
if(!isStr(raw))return false;
const s=raw.trim();if(s.length<4||s.length>MAX_BYTES)return false;
if(/^@@\s+-\d+/m.test(s)||/^diff --git /m.test(s)||/^---\s+\S+\r?\n\+\+\+\s+\S+/m.test(s))return true;
const ls=s.split(/\r?\n/);
return ls.length>=2&&ls.some((l)=>l[0]==='+'||l[0]==='-')&&ls.every((l)=>!l||l[0]==='+'||l[0]==='-'||l[0]===' '||l.startsWith('@@')||l[0]==='\\');
}
function parseUnifiedDiffLines(rawText,maxLines=MAX_CLIENT_LINES){
const raw=String(rawText||'');if(raw.length>MAX_BYTES)return[];
const ls=raw.replace(/\r\n/g,'\n').split('\n'),out=[];let o=1,n=1;
for(let i=0;i<ls.length&&out.length<maxLines;i++){
const l=ls[i];if(/^(?:diff --git|index |--- |\+\+\+ |\\ No newline)/.test(l))continue;
const hm=l.match(/^@@\s+-(\d+)(?:,\d+)?\s+\+(\d+)(?:,\d+)?\s+@@(.*)$/);
if(hm){o=Number(hm[1])||1;n=Number(hm[2])||1;out.push({kind:'hunk',ln:'',sign:'@@',text:trunc(l)});continue;}
if(l[0]==='+')out.push({kind:'add',ln:String(n++),sign:'+',text:trunc(l.slice(1))});
else if(l[0]==='-')out.push({kind:'del',ln:String(o++),sign:'-',text:trunc(l.slice(1))});
else if(l.length||out.length){out.push({kind:'ctx',ln:String(n++),sign:' ',text:trunc(l[0]===' '?l.slice(1):l)});o++;}
}
return out;
}
function splitDL(s){if(!s)return[];const a=s.replace(/\r\n/g,'\n').split('\n');if(a.length>1&&a[a.length-1]==='')a.pop();return a;}
function buildNewLines(rawText,maxLines=MAX_CLIENT_LINES){
const raw=String(rawText||'');if(!raw||raw.length>MAX_BYTES)return{lines:[],total:0};
const ls=splitDL(raw),out=[];for(let i=0;i<ls.length&&out.length<maxLines;i++)out.push({kind:'add',ln:String(i+1),sign:'+',text:trunc(ls[i])});
return{lines:out,total:ls.length};
}
function buildPairDiffLines(oldText,newText,startLine=1,maxLines=MAX_CLIENT_LINES){
const sO=String(oldText||''),sN=String(newText||'');if(sO===sN||sO.length+sN.length>MAX_BYTES)return[];
const base=Math.max(1,Number(startLine)||1),a=splitDL(sO),b=splitDL(sN),out=[];
let p=0;while(p<a.length&&p<b.length&&a[p]===b[p])p++;
let saI=a.length-1,sbI=b.length-1;while(saI>=p&&sbI>=p&&a[saI]===b[sbI]){saI--;sbI--;}
const m=saI>=p?saI-p+1:0,n=sbI>=p?sbI-p+1:0;if(!m&&!n)return[];
const push=(k,ln,sg,tx)=>{if(out.length<maxLines)out.push({kind:k,ln:String(ln),sign:sg,text:trunc(tx)});};
if(m>0&&n>0&&m*n<=160000){
const cols=n+1,dp=new Int32Array((m+1)*cols);
for(let i=m-1;i>=0;i--){const ai=a[p+i],r=i*cols,nr=(i+1)*cols;for(let j=n-1;j>=0;j--)dp[r+j]=ai===b[p+j]?dp[nr+j+1]+1:Math.max(dp[nr+j],dp[r+j+1]);}
const ops=[];for(let i=Math.max(0,p-2);i<p;i++)ops.push({kind:'ctx',ln:base+i,sign:' ',text:a[i]});
let i=0,j=0;
while(i<m&&j<n){
if(a[p+i]===b[p+j]){ops.push({kind:'ctx',ln:base+p+j,sign:' ',text:b[p+j]});i++;j++;}
else if(dp[(i+1)*cols+j]>=dp[i*cols+j+1])ops.push({kind:'del',ln:base+p+i,sign:'-',text:a[p+i++]});
else ops.push({kind:'add',ln:base+p+j,sign:'+',text:b[p+j++]});
}
while(i<m)ops.push({kind:'del',ln:base+p+i,sign:'-',text:a[p+i++]});
while(j<n)ops.push({kind:'add',ln:base+p+j,sign:'+',text:b[p+j++]});
for(let k=sbI+1,te=Math.min(b.length,sbI+3);k<te;k++)ops.push({kind:'ctx',ln:base+k,sign:' ',text:b[k]});
for(let x=0;x<ops.length&&out.length<maxLines;){
if(ops[x].kind!=='ctx'){const r=ops[x++];push(r.kind,r.ln,r.sign,r.text);continue;}
let e=x;while(e<ops.length&&ops[e].kind==='ctx')e++;
if(x>0&&e<ops.length&&e-x>5){
for(let k=x;k<x+2;k++)push('ctx',ops[k].ln,' ',ops[k].text);
if(out.length<maxLines)out.push({kind:'hunk',ln:'',sign:'@@',text:`@@ -${ops[e-2].ln} +${ops[e-2].ln} @@`});
for(let k=e-2;k<e;k++)push('ctx',ops[k].ln,' ',ops[k].text);
}else for(let k=x;k<e;k++)push('ctx',ops[k].ln,' ',ops[k].text);
x=e;
}
return out;
}
for(let i=Math.max(0,p-2);i<p;i++)push('ctx',base+i,' ',a[i]);
for(let i=p;i<=saI;i++)push('del',base+i,'-',a[i]);
for(let i=p;i<=sbI;i++)push('add',base+i,'+',b[i]);
for(let i=sbI+1,te=Math.min(b.length,sbI+3);i<te;i++)push('ctx',base+i,' ',b[i]);
return out;
}
function normLines(arr,maxLines=MAX_CLIENT_LINES){
const out=[];
for(let i=0;i<arr.length&&out.length<maxLines;i++){
const it=arr[i];if(!isObj(it))continue;
const rk=String(it.kind||it.type||'').toLowerCase(),kind=/^(?:add|added|insert|insertion)$/.test(rk)?'add':/^(?:del|deleted|remove|removed|deletion)$/.test(rk)?'del':/^(?:hunk|header)$/.test(rk)?'hunk':'ctx';
out.push({kind,ln:String(it.ln??it.lineNumber??it.newLine??it.oldLine??''),sign:String(it.sign??(kind==='add'?'+':kind==='del'?'-':kind==='hunk'?'@@':' ')),text:trunc(it.text??it.content??it.value??it.line??'')});
}
return out;
}
function parseHunks(hunks,maxLines=MAX_CLIENT_LINES){
const out=[];
for(let i=0;i<hunks.length&&out.length<maxLines;i++){
const h=hunks[i];if(!isObj(h)||!Array.isArray(h.lines))continue;
let o=Number(h.oldStart??h.oldLineStart??1)||1,n=Number(h.newStart??h.newLineStart??o)||1;
if(out.length>0||h.header)out.push({kind:'hunk',ln:'',sign:'@@',text:trunc(h.header||`@@ -${o} +${n} @@`)});
for(let j=0;j<h.lines.length&&out.length<maxLines;j++){
const ln=h.lines[j];
if(isStr(ln)){if(ln[0]==='+')out.push({kind:'add',ln:String(n++),sign:'+',text:trunc(ln.slice(1))});else if(ln[0]==='-')out.push({kind:'del',ln:String(o++),sign:'-',text:trunc(ln.slice(1))});else{out.push({kind:'ctx',ln:String(n++),sign:' ',text:trunc(ln[0]===' '?ln.slice(1):ln)});o++;}}
else if(isObj(ln)){const nm=normLines([ln],1);if(nm.length)out.push(nm[0]);}
}
}
return out;
}

const PAIR_KEYS='TargetContent,ReplacementContent|targetContent,replacementContent|target_content,replacement_content|Target,Replacement|oldText,newText|old_text,new_text|oldString,newString|old_string,new_string|oldStr,newStr|before,after|beforeText,afterText|beforeContent,afterContent|original,modified|originalText,modifiedText|originalContent,modifiedContent|originalCode,modifiedCode'.split('|').map((s)=>s.split(','));
const DIFF_STR_KEYS='unifiedDiff|unified_diff|unified|diff|patch|diffText|rawDiff|gitDiff|codeDiff'.split('|');
const CHUNK_KEYS='ReplacementChunks|replacementChunks|replacement_chunks|edits|chunks|changes'.split('|');
const URI_KEYS='uri|fileUri|filePath|TargetFile|targetFile|target_file|AbsolutePath|absolutePath|path|Path'.split('|');
const PRIO_KEYS='step|value|args|result|data|contentBlocks|fileDiff|diff|toolCall|edit|payload'.split('|');
const SKIP_KEYS=new Set('return|child|sibling|alternate|stateNode|_owner|ownerDocument|parentNode|parentElement|children|props|metadata|lexicalEditor|userStatus|cascadeModelConfigData|tokenizationService|customLinks|chatPills'.split('|'));
const CREATED_TOOL_RE=/^(?:write_file|write_to_file|create_file|create_new_file)$/i;
const CREATED_ROW_RE=/(?:^|[\s\u3000:])(?:Created|Wrote)(?=[\s\u3000:]|$)|已创建|创建了|新建/i;

function extractPair(obj,maxLines=MAX_CLIENT_LINES){
if(!isObj(obj))return[];
const sl=Number(obj.StartLine??obj.startLine??obj.start_line??obj.lineNumber??obj.oldStart)||1;
for(let i=0;i<PAIR_KEYS.length;i++){const ov=obj[PAIR_KEYS[i][0]],nv=obj[PAIR_KEYS[i][1]];if((isStr(ov)||isStr(nv))&&(ov||nv)&&ov!==nv){const b=buildPairDiffLines(isStr(ov)?ov:'',isStr(nv)?nv:'',sl,maxLines);if(b.length)return b;}}
return[];
}
function extractChunks(chunks,maxLines=MAX_CLIENT_LINES){
if(!Array.isArray(chunks)||!chunks.length)return[];
const out=[];
for(let i=0;i<chunks.length&&out.length<maxLines;i++){
const ch=chunks[i];if(!isObj(ch))continue;
const seg=isStr(ch.unifiedDiff)&&isUniDiff(ch.unifiedDiff)?parseUnifiedDiffLines(ch.unifiedDiff,maxLines-out.length):isStr(ch.diff)&&isUniDiff(ch.diff)?parseUnifiedDiffLines(ch.diff,maxLines-out.length):extractPair(ch,maxLines-out.length);
if(seg.length){if(out.length>0&&out.length<maxLines)out.push({kind:'hunk',ln:'',sign:'@@',text:`@@ -${Number(ch.StartLine??ch.startLine??1)||1} @@`});for(let j=0;j<seg.length&&out.length<maxLines;j++)out.push(seg[j]);}
}
return out.length?out:chunks.some((c)=>isObj(c)&&(c.kind||c.type)&&(c.text!==undefined||c.content!==undefined||c.value!==undefined||c.line!==undefined))?normLines(chunks,maxLines):[];
}
const isPathStr=(v)=>isStr(v)&&Boolean(v.trim())&&v.length<=1024&&(v.trim().startsWith('file:')||v.includes('/')||v.includes('\\')||/^[A-Za-z0-9._-]+\.[A-Za-z0-9]{1,8}$/.test(v.trim()));
function scanObj(rootObj,st){
if(!isObj(rootObj))return;
const q=[{obj:rootObj,d:0}];
for(let qi=0;qi<q.length&&st.nodes<220;qi++){
const{obj,d}=q[qi];if(!isObj(obj)||st.visited.has(obj)||obj.nodeType===1||obj.nodeType===9||isFn(obj.addEventListener))continue;
st.visited.add(obj);st.nodes++;let hp=false;
for(let i=0;i<URI_KEYS.length;i++){const v=obj[URI_KEYS[i]];if(isPathStr(v)){hp=true;if(!st.uri){st.uri=v.trim();if(!st.fileName)st.fileName=baseUri(st.uri);}break;}}
if(!st.fileName&&isPathStr(obj.file))st.fileName=baseUri(obj.file);
if(!st.stepCtx&&isObj(obj.diffContext))st.stepCtx=obj.diffContext;
if(CREATED_TOOL_RE.test(String(obj.toolName||obj.tool||obj.name||''))||obj.isCreated===true||obj.isNewFile===true||obj.newFile===true)st.isCreated=true;
const ds=obj.diffStats||obj.stats||obj;
if(isObj(ds)){const a=Number(ds.additions??ds.linesAdded),dl=Number(ds.deletions??ds.linesRemoved);if(!st.additions&&Number.isFinite(a)&&a>0)st.additions=Math.trunc(a);if(!st.deletions&&Number.isFinite(dl)&&dl>0)st.deletions=Math.trunc(dl);}
if(!st.lines.length)for(let i=0;i<DIFF_STR_KEYS.length;i++){const dv=obj[DIFF_STR_KEYS[i]];if(isStr(dv)&&isUniDiff(dv)){const ps=parseUnifiedDiffLines(dv,MAX_CLIENT_LINES);if(ps.length){st.lines=ps;break;}}}
if(!st.lines.length&&Array.isArray(obj.hunks)&&obj.hunks.length)st.lines=parseHunks(obj.hunks,MAX_CLIENT_LINES);
if(!st.lines.length)for(let i=0;i<CHUNK_KEYS.length;i++)if(Array.isArray(obj[CHUNK_KEYS[i]])&&obj[CHUNK_KEYS[i]].length){const ex=extractChunks(obj[CHUNK_KEYS[i]],MAX_CLIENT_LINES);if(ex.length){st.lines=ex;break;}}
if(!st.lines.length){const pl=extractPair(obj,MAX_CLIENT_LINES);if(pl.length)st.lines=pl;}
if(!st.lines.length&&!st.writeLines.length&&!obj.Append&&(hp||st.isCreated)&&!PAIR_KEYS.some((p)=>isStr(obj[p[0]])&&obj[p[0]].length>0)){
const expC=isStr(obj.Content)?obj.Content:isStr(obj.CodeContent)?obj.CodeContent:'',cv=expC||(st.isCreated&&isStr(obj.content)?obj.content:'');
if(cv&&cv.length<=MAX_BYTES){const b=buildNewLines(cv,MAX_CLIENT_LINES);if(b.lines.length){st.writeLines=b.lines;st.writeTotal=b.total;if(expC)st.isCreated=true;}}
}
if(st.lines.length&&st.uri)return;if(d>=8)continue;
if(Array.isArray(obj)){for(let i=0;i<Math.min(obj.length,12);i++)if(isObj(obj[i]))q.push({obj:obj[i],d:d+1});}
else{const seen=new Set();for(let i=0;i<PRIO_KEYS.length;i++){const k=PRIO_KEYS[i];if(isObj(obj[k])){seen.add(k);q.push({obj:obj[k],d:d+1});}}const ks=Object.keys(obj);for(let i=0;i<Math.min(ks.length,40);i++){const k=ks[i];if(!seen.has(k)&&!SKIP_KEYS.has(k)&&!k.startsWith('__react')&&isObj(obj[k]))q.push({obj:obj[k],d:d+1});}}
}
}
function extractInlineDiffPayload(badgeEl,rowEl,winRef){
let uri='',fileName='',additions=0,deletions=0,lines=[],totalLines=0,source='',isCreated=false,writeLines=[],writeTotal=0;
const uAttr=ga(badgeEl,'data-ag-diff-uri')||ga(rowEl,'data-ag-diff-uri');if(isStr(uAttr)&&uAttr.trim()){uri=uAttr.trim();fileName=baseUri(uri);}
const rawJson=ga(badgeEl,'data-ag-diff-json')||ga(rowEl,'data-ag-diff-json');
if(rawJson&&rawJson.length<=MAX_BYTES){try{
const p=JSON.parse(rawJson);
if(isObj(p)){
if(!uri){const c=p.uri||p.filePath||p.path;if(isStr(c)&&c.trim())uri=c.trim();}
if(isStr(p.file))fileName=baseUri(p.file);if(!fileName&&uri)fileName=baseUri(uri);
if(typeof p.additions==='number')additions=p.additions;if(typeof p.deletions==='number')deletions=p.deletions;
if(p.isCreated===true||p.isNewFile===true)isCreated=true;
lines=Array.isArray(p.lines)?normLines(p.lines,MAX_CLIENT_LINES):(isStr(p.unified)||isStr(p.unifiedDiff))?parseUnifiedDiffLines(p.unified||p.unifiedDiff,MAX_CLIENT_LINES):extractPair(p,MAX_CLIENT_LINES);
if(lines.length)source='step-patch';
}
}catch{}}
if((!lines.length||!uri)&&(badgeEl||rowEl)){try{
const st={uri,fileName,additions,deletions,lines,writeLines:[],writeTotal:0,isCreated,stepCtx:null,visited:new WeakSet(),nodes:0};
const scanNode=(el,maxUp)=>{if(!el)return;const fk=Object.keys(el).find((k)=>k.startsWith('__reactFiber$')||k.startsWith('__reactInternalInstance$'));for(let d=0,f=fk?el[fk]:null;d<maxUp&&f;d++,f=f.return){if(isObj(f.memoizedProps))scanObj(f.memoizedProps,st);if(!st.lines.length&&isObj(f.memoizedState))for(let hs=0,h=f.memoizedState;hs<10&&isObj(h);hs++,h=h.next){if(isObj(h.memoizedState))scanObj(h.memoizedState,st);if(st.lines.length&&st.uri)break;}if(st.lines.length&&st.uri)break;}};
scanNode(badgeEl,28);if(!st.lines.length||!st.uri)scanNode(rowEl,16);
uri=st.uri||uri;fileName=st.fileName||fileName;additions=st.additions||additions;deletions=st.deletions||deletions;isCreated=Boolean(isCreated||st.isCreated);writeLines=st.writeLines;writeTotal=st.writeTotal;
if(st.lines.length){lines=st.lines;source='step-patch';}
const W=winRef||(typeof window!=='undefined'?window:G);
if(!lines.length&&isFn(W?.__agPrismResolveInlineDiff)){const ext=W.__agPrismResolveInlineDiff({uri,fileName,additions,deletions,diffContext:st.stepCtx,badgeEl,rowEl});lines=Array.isArray(ext?.lines)?normLines(ext.lines,MAX_CLIENT_LINES):isStr(ext?.unified)?parseUnifiedDiffLines(ext.unified,MAX_CLIENT_LINES):[];if(lines.length)source='step-patch';}
}catch{}}
if(!additions&&!deletions){const txt=String(badgeEl?.textContent||''),am=txt.match(/\+(\d+)/),dm=txt.match(/-(\d+)/);if(am)additions=Number(am[1])||0;if(dm)deletions=Number(dm[1])||0;}
if(!isCreated&&(ga(badgeEl,'data-ag-diff-created')==='1'||ga(rowEl,'data-ag-diff-created')==='1'||(deletions===0&&CREATED_ROW_RE.test(String(rowEl?.textContent||'')))))isCreated=true;
if(!lines.length&&writeLines.length&&(isCreated||deletions===0)){lines=writeLines;totalLines=writeTotal||writeLines.length;source='new-file';isCreated=true;}
if(lines.length&&!additions&&!deletions)for(let i=0;i<lines.length;i++){if(lines[i].kind==='add')additions++;else if(lines[i].kind==='del')deletions++;}
if(!fileName&&uri)fileName=baseUri(uri);
if(!fileName&&rowEl){const fm=String(rowEl.textContent||'').trim().match(/([A-Za-z0-9._-]+\.[A-Za-z0-9]{1,8})/);if(fm)fileName=fm[1];}
return{uri,fileName:fileName||'Diff Preview',additions,deletions,lines,totalLines:totalLines||lines.length,source,isCreated};
}
return [parseUnifiedDiffLines,buildPairDiffLines,extractInlineDiffPayload];
}
G.__agPrismInlineDiffRenderer=createInlineDiffParser;
if(typeof module==='object'&&module.exports)module.exports=createInlineDiffParser;
})(typeof globalThis!=='undefined'?globalThis:typeof window!=='undefined'?window:this);
