# 站点 CSP 静态体检

断点检查时脚本和这份记录均不存在。工作区已有修改，按当前磁盘上的页面取基线。只做离线盘点，保留页面原样。

## 改动前

`node --version` 输出 `v22.23.4`。以下 PowerShell 命令按相对路径排序，连同页面原始字节一起计算摘要。省略输出中间的路径长行。

```powershell
@'
const fs=require('node:fs'), path=require('node:path'),crypto=require('node:crypto')
const files=[]
function walk(dir) {
 for (const e of fs.readdirSync(dir,{withFileTypes:true})) {
  if (/^\.|^playwright[_-]|^node_modules$/i.test(e.name)) continue
  const file=path.posix.join(dir,e.name)
  if (e.isDirectory()) walk(file)
  if (e.isFile() && /\.html?$/i.test(file)) files.push(file)
 }
}
walk('.')
const sum=crypto.createHash('sha256')
for (const f of files.sort()) sum.update(f+'\0').update(fs.readFileSync(f))
console.log('html='+files.length+' sha256='+sum.digest('hex'))
console.log(files.join(' '))
for (const name of ['scripts/audit-csp.cjs','PROGRESS-site-csp.md']) console.log(name+' exists='+fs.existsSync(name))
'@ | node
```

```text
html=55 sha256=c86b47e241dddc29af3f0d1a860f675f9bc92a8ef3a2b971fc18cc2b80b59147
scripts/audit-csp.cjs exists=false
PROGRESS-site-csp.md exists=false
```

## 首轮检查和工作区变化

已写好 `scripts/audit-csp.cjs`。输入来自工作区，包括未跟踪的页面。不运行页面代码，不请求外网。默认输出 Markdown，`--write` 只更新 `CSP-REPORT.md`，`--json` 提供明细和逐页 Report-Only 候选值。

初扫发现脚本中转义 HTML 的正则表达式含有引号，导致两条 GitHub 请求漏报。已修正字符串与字符类的区分。首次执行 `node scripts/audit-csp.cjs --write` 输出如下。

```text
CSP-REPORT.md {"pages":55,"assets":41,"forms":8,"script":18,"scriptHashes":16,"scriptWithNonce":0,"style":30,"styleHashes":18,"styleWithNonce":0,"data":25,"empty":0,"styleAttrs":49,"events":0,"external":3,"review":6}
```

首轮后用同一基线命令复查，得到 `html=55 sha256=15457834423604ebb816f323215db11dbfa9833893c55c8c39cc908f9f7e8c57`。检查修改时间发现 `search.html` 晚于首份报告，`assets/site-search-entry.js` 也晚于开工记录。未写入、回滚这些文件。后续重新扫描磁盘现状，以下文的复核为准。

## 用内存样例查边界

以下样例只在内存里构造 HTML。它覆盖标签大小写、属性中的大于号、空脚本、重复脚本、换行、事件、表单覆写、跨源 base、srcset、样式引用、请求变量、注释、页面间策略隔离和输出脱敏。

```powershell
@'
const assert = require('node:assert/strict'), crypto = require('node:crypto')
const {audit, candidates, markdown} = require('./scripts/audit-csp.cjs')
const body = '\n  const s=\'<img onerror=x src="//ignored.test">\';\n'
const sample = `<!-- <style>x</style><form> --><textarea><script>x</script></textarea>
<a href="//ignored.test">link</a><link rel="canonical" href="//ignored.test">
<SCRIPT type=module nonce="marker">${body}</SCRIPT><script>${body}</script>
<script type="application/ld+json">{"url":"https://ignored.test"}</script>
<script src="//js.test/a?marker"></script><script>  </script>
<style>/*url(//ignored.test)*/ @import "//css.test/a";
@font-face{src:url(//font.test/a)} body{background:url(//img.test/a)}</style>
<button title="x > y" style="color:red" OnClick="fetch('//event.test/')"
 formaction="//submit.test/a?marker">go</button>
<form></form><form action=""><input onfocus=x></form>
<img srcset="//one.test/i, //two.test/i 2x, data:image/png;base64,AAAA 3x">
<iframe src="//frame.test"></iframe><video poster="/a" src="//video.test"></video>`
const other = `<base href="https://base.test/"><form action="go"></form><form></form>
<script>
/*fetch('//ignored.test')*/ const clean = /[&<>"']/g;
const api = 'https://api.test/' + path; fetch(api); fetch(unknown);
const xhr=new XMLHttpRequest(); xhr.open('GET','//xhr.test');
new WebSocket("wss://ws.test/socket"); import("//module.test/m.js");
</script>`
const r=audit(new Map([['a.htm',sample.replace(/\n/g,'\r\n')],['b.html',other]]))
const t=r.totals, policy=candidates(r)
assert.deepEqual([t.script,t.scriptHashes,t.scriptWithNonce,t.data,t.empty,t.style,t.styleAttrs,t.events],[3,2,1,1,1,1,1,2])
const hash='sha256-'+crypto.createHash('sha256').update(body).digest('base64')
assert.equal(r.inline[0].hash,hash)
assert.deepEqual(r.forms.map(x=>x.source),['https://submit.test',"'self'","'self'",'https://base.test',"'self'"])
for(const [d,hosts] of Object.entries({script:['js','module'],style:['css'],font:['font'],img:['img','one','two'],frame:['frame'],media:['video'],connect:['api','xhr','event']}))
 for(const host of hosts) assert.ok(r.sources[d+'-src'].includes('https://'+host+'.test'),host)
assert.ok(r.sources['img-src'].includes('data:') && r.sources['connect-src'].includes('wss://ws.test'))
assert.ok(r.review.some(r=>r.reason.startsWith('fetch')))
assert.ok(policy['a.htm'].includes(hash) && !policy['b.html'].includes(hash))
assert.doesNotMatch(JSON.stringify(r)+markdown(r)+JSON.stringify(policy),/ignored\.test|marker|unsafe-eval/)
console.log('PASS HTML, JS, CSS, forms, origins, CRLF hashes, isolation, redaction')
'@ | node
```

```text
PASS HTML, JS, CSS, forms, origins, CRLF hashes, isolation, redaction
```

## 用当前页面复跑

工作区继续变化，可执行脚本从首轮的 18 段增至 19 段，下面这轮为 20 段。按同一次运行的前后摘要检查页面是否保持一致。用 Python 标准库独立解析标签，按原始内容重算哈希，逐条比对文件、行号和类型。同时核对普通输出、落盘报告、JSON 页面清单、按页放行范围与 fetch 调用计数。以下断言用于核对这次快照，未来站点内容变更时直接复跑审计脚本即可。

```powershell
@'
import base64, hashlib, json, os, re, subprocess
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path

def run(*args):
    return subprocess.check_output(['node','scripts/audit-csp.cjs',*args])
def pages():
    files=[]
    for base,dirs,names in os.walk('.'):
        dirs[:]=[d for d in dirs if not re.search(r'^\.|^playwright[_-]|^node_modules$',d,re.I)]
        files.extend((Path(base)/n).as_posix() for n in names if not n.startswith('.') and
                     n.lower().endswith(('.html','.htm')) and not (Path(base)/n).is_symlink())
    return sorted(files)
def digest(files):
    h=hashlib.sha256()
    for f in sorted(files):
        h.update(f.encode()+b'\0'+Path(f).read_bytes())
    return h.hexdigest()
files=pages()
before=digest(files)
print('before',len(files),before)
subprocess.run(['node','--check','scripts/audit-csp.cjs'],check=True)
print('node --check passed')
print(run('--write').decode().strip())
assert run()==Path('CSP-REPORT.md').read_bytes()
r=json.loads(run('--json'))
assert files==r['files']==sorted(r['reportOnly'])
print('default output == saved Markdown; JSON pages == inventory')
blocks=[]
counts=Counter()
class Check(HTMLParser):
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        counts['styleAttrs']+=int('style' in a)
        counts['events']+=sum(k.startswith('on') for k in a)
        if tag=='form': counts['explicit' if 'action' in a else 'default']+=1
        if tag in ('script','style'):
            self.kind='src' if 'src' in a else 'data' if 'json' in (a.get('type') or '') else tag
            counts[self.kind]+=1
            self.start=self.getpos()[0]
            self.body=''
    def handle_data(self,s):
        if self.cdata_elem in ('script','style'): self.body+=s
    def handle_endtag(self,tag):
        if tag in ('script','style') and self.kind==tag:
            h='sha256-'+base64.b64encode(hashlib.sha256(self.body.encode()).digest()).decode()
            blocks.append((f,self.start,tag,h))
for f in files:
    parser=Check()
    parser.feed(Path(f).read_text(encoding='utf8'))
    parser.close()
print('independent parser',dict(sorted(counts.items())))
assert blocks==[(i['file'],i['line'],i['kind'],i['hash']) for i in r['inline'] if 'hash' in i]
for k in ['script','style','data','styleAttrs','events']: assert counts[k]==r['totals'][k]
assert counts['src']==sum(x['via']=='script' for x in r['requests'])
assert counts['explicit']+counts['default']==len(r['forms'])
assert all(x['source']=="'self'" for x in r['forms'])
for f,policy in r['reportOnly'].items():
    assert set(re.findall(r"'(sha256-[^']+)'",policy))=={h for p,_,_,h in blocks if f==p}
    assert 'unsafe-' not in policy and "form-action 'self'" in policy
    assert ('https://api.github.com' in policy)==('https://raw.githubusercontent.com' in policy)==(f=='pcm26/history/index.html')
    assert ('https://fonts.loli.net' in policy)==(f=='index.html')
print('verified',len(blocks),'hashes and positions;',len(files),'page policies')
allfiles=files+list(r['loadedBy'])
n=sum(len(re.findall(r'\bfetch\(',Path(f).read_text(encoding='utf8'))) for f in allfiles)
seen=sum(x['via']=='fetch' for x in r['requests'])+sum(x['reason'].startswith('fetch') for x in r['review'])
assert n==seen
print('fetch calls',n,'accounted for',seen)
after=digest(pages())
print('after ',len(files),after)
assert before==after
'@ | python -I -B -
```

```text
before 55 509f47b8e6904b79b21564aa8ddf5ecbabc8460a3fcad2a94160ce9c160dedad
node --check passed
CSP-REPORT.md {"pages":55,"assets":41,"forms":8,"script":20,"scriptHashes":18,"scriptWithNonce":0,"style":30,"styleHashes":18,"styleWithNonce":0,"data":25,"empty":0,"styleAttrs":49,"events":0,"external":3,"review":6}
default output == saved Markdown; JSON pages == inventory
independent parser {'data': 25, 'default': 6, 'events': 0, 'explicit': 2, 'script': 20, 'src': 83, 'style': 30, 'styleAttrs': 49}
verified 50 hashes and positions; 55 page policies
fetch calls 22 accounted for 22
after  55 509f47b8e6904b79b21564aa8ddf5ecbabc8460a3fcad2a94160ce9c160dedad
```

## 交付前的检查

核对这次新增文件、报告一致性和页面摘要。

```powershell
git status --short -- scripts/audit-csp.cjs CSP-REPORT.md PROGRESS-site-csp.md
@'
const fs=require('node:fs'), crypto=require('node:crypto'), assert=require('node:assert/strict')
const { scan,markdown }=require('./scripts/audit-csp.cjs')
const r=scan()
const digest=crypto.createHash('sha256')
for (const f of r.files) digest.update(f+'\0').update(fs.readFileSync(f))
console.log('current html',r.files.length,digest.digest('hex'))
console.log('unchanged report',markdown(r)===fs.readFileSync('CSP-REPORT.md','utf8'))
console.log('newer than report', [...r.files,...Object.keys(r.loadedBy)].filter(f=>fs.statSync(f).mtimeMs>fs.statSync('CSP-REPORT.md').mtimeMs))
console.log('inline script pages',new Set(r.inline.filter(i=>i.kind==='script').map(i=>i.file)).size)
console.log('pages with style attributes',new Set(r.attributes.filter(i=>i.name==='style').map(i=>i.file)).size)
for(const f of ['scripts/audit-csp.cjs','CSP-REPORT.md','PROGRESS-site-csp.md']){
 const s=fs.readFileSync(f,'utf8')
 assert.ok(!/^(?:<{7}|>{7}|={7})/m.test(s) && !/[ \t]+$/m.test(s))
 if(f.endsWith('.md')) assert.equal((s.match(/^```/gm)||[]).length%2,0)
}
console.log('PASS conflict markers, whitespace, Markdown fences')
'@ | node
```

```text
?? CSP-REPORT.md
?? PROGRESS-site-csp.md
?? scripts/audit-csp.cjs
current html 55 509f47b8e6904b79b21564aa8ddf5ecbabc8460a3fcad2a94160ce9c160dedad
unchanged report true
newer than report [
  'assets/site-search.css',
  'assets/site.css',
  'en/style.css',
  'teyvat/timeline3d/style.css'
]
inline script pages 14
pages with style attributes 5
PASS conflict markers, whitespace, Markdown fences
```

上面四份样式文件的修改时间比报告新，重新读取后输出一致。再次运行本记录中的内存样例，刷新报告并比较连续输出。

```powershell
$log = Get-Content -LiteralPath PROGRESS-site-csp.md -Encoding UTF8 -Raw
$example = [regex]::Match($log, "(?s)const assert = require\('node:assert/strict'\).*?redaction'\)")
if (-not $example.Success) { throw 'Test block missing' }
$example.Value | node
if ($LASTEXITCODE -eq 0) { node scripts/audit-csp.cjs --write }
@'
const fs=require('node:fs'),{execFileSync}=require('node:child_process')
const run=()=>execFileSync(process.execPath,['scripts/audit-csp.cjs','--json'])
const a=run()
console.log('identical JSON',a.equals(run()))
console.log('identical Markdown',fs.readFileSync('CSP-REPORT.md').equals(execFileSync(process.execPath,['scripts/audit-csp.cjs'])))
'@ | node
```

```text
PASS HTML, JS, CSS, forms, origins, CRLF hashes, isolation, redaction
CSP-REPORT.md {"pages":55,"assets":41,"forms":8,"script":20,"scriptHashes":18,"scriptWithNonce":0,"style":30,"styleHashes":18,"styleWithNonce":0,"data":25,"empty":0,"styleAttrs":49,"events":0,"external":3,"review":6}
identical JSON true
identical Markdown true
```

## 读报告时要留意的地方

- 交付文件为 `scripts/audit-csp.cjs`、`CSP-REPORT.md` 和本记录。没有改页面、注入策略、安装依赖、提交或推送。复跑用 `node scripts/audit-csp.cjs --write`，查看每页的候选策略用 `node scripts/audit-csp.cjs --json`。
- 20 段脚本和 30 段样式需要授权，分别对应 18 和 18 个不同的 SHA-256。另有 25 段数据脚本。5 页共 49 个 style 属性，强制执行候选策略会拦截这些属性。未发现内联事件属性。8 个表单目标均为同源。
- 保留历史页的在线差异查询，需要在该页的 `connect-src` 中放行 `https://api.github.com` 和 `https://raw.githubusercontent.com`。保留首页按条件加载的字体样式，需要在该页的 `style-src` 中放行 `https://fonts.loli.net`。
- 本轮仅完成静态检查。未实机验证，未部署响应头。6 处动态目标、远端样式表的实际字体源、运行时生成的样式与间接加载仍需在试运行时核实。

TASK_DONE
