'use strict';
// node scripts/export-teyvat.cjs <teyvat-archive> [--check]
// Only read the archive. The published site doesn't need the archive or this script.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const [, , archive, flag] = process.argv;
assert(archive && (!flag || flag === '--check'), '用法：node scripts/export-teyvat.cjs <档案根目录> [--check]');
const target = path.resolve(__dirname, '../teyvat/data');
const read = file => fs.readFileSync(path.resolve(archive, '原神', file), 'utf8').replace(/\r/g, '');
const channel = name => read('数据/观测枢/' + name + '/全量.jsonl').trim().split('\n').map(JSON.parse);
const table = read('剧情线/主线章节总表.md');
const story = read('剧情线/主线全览（序章→第七章）.md');
const videoIndex = read('来源/【原神】主线剧情合集（BV1G44y1t7EY）.md');
const tasks = new Map(channel('任务').filter(t => t.group.includes('魔神任务')).map(t => [t.content_id, t]));
const people = new Map(channel('角色').map(t => [t.title, t]));
const date = table.match(/^updated: (.+)$/m)[1];
assert.equal(date, story.match(/^updated: (.+)$/m)[1]);

// Editorial notes and search aliases. Links below use mentions in the selected texts.
const characters = [
  ['旅行者', '空 荧', '与血亲一同降临提瓦特，却被神明分开。醒来后与派蒙踏上寻访七神的旅途。'],
  ['派蒙', '', '旅行者在旅途之初遇见的向导。她提议先去七天神像，看看七位神灵中是否有旅行者要找的人。'],
  ['安柏', '', '在蒙德城外遇到旅行者的侦察骑士。她先问明两人的身份，再护送他们进城。'],
  ['琴', '', '西风骑士团代理团长。龙灾期间，她拒绝愚人众接管城防，和温迪等人一起设法救回特瓦林。'],
  ['凯亚', '', '把旅行者引见给琴的骑兵队长。在须弥重遇旅行者时，他讲起自己幼年寻访坎瑞亚的经历。'],
  ['温迪', '巴巴托斯 风神', '与巨龙交谈的绿衣诗人。他认出了特瓦林的眼泪，想借天空之琴唤回这位老友。'],
  ['特瓦林', '风魔龙 东风之龙', '四风守护中的东风之龙。旅行者捡到的红色结晶，正是它因痛苦流下的眼泪。'],
  ['钟离', '岩王帝君 摩拉克斯 岩神', '往生堂的客卿，邀请旅行者为岩王帝君筹备送仙典仪。他与冰之女皇的契约，直到黄金屋一战后才揭晓。'],
  ['达达利亚', '公子', '璃月请仙典仪生变后帮助旅行者脱身的执行官。到枫丹后，他的失踪将调查引向梅洛彼得堡。'],
  ['凝光', '天权', '主持请仙典仪的璃月七星之一。面对苏醒的奥赛尔，她决定舍弃群玉阁。'],
  ['魈', '', '在望舒客栈隐居的护法夜叉。层岩巨渊深处，受困的众人一直试图与他取得联系。'],
  ['申鹤', '', '仙家弟子。为重建群玉阁，她与旅行者深入洞天寻找鸣霞浮生石。'],
  ['戴因斯雷布', '戴因', '追查深渊教团的同行者。从倒挂神像到层岩巨渊，他带出的线索把旅行者引向坎瑞亚与血亲的过去。'],
  ['雷电将军', '雷神', '稻妻的统治者。旅行者在狩眼仪式上与她交锋，后来又进入一心净土，直面「影」。'],
  ['神里绫华', '绫华', '社奉行神里家的小姐。旅行者在离岛接受托马的考验后，终于有机会与她见面。'],
  ['珊瑚宫心海', '心海', '海祇岛反抗军的领袖。旅行者离开鸣神岛后，受她任命成为剑鱼二番队队长。'],
  ['八重神子', '', '鸣神大社的大巫女。她从邪眼工厂救下旅行者，并道出一心净土的秘密。'],
  ['纳西妲', '小吉祥草王 草神', '须弥的神明。她与旅行者一起调查花神诞祭的异常，后来借世界树的记录追寻旅行者血亲的下落。'],
  ['艾尔海森', '', '教令院学者。在识藏日的营救中，他假装被罐装知识污染，设法将旅行者送进禁闭室。'],
  ['流浪者', '散兵 倾奇者 阿帽', '他曾试图在世界树里抹去自己。旅行者仍记得他的过去，并在净善宫陪他取回记忆。'],
  ['芙宁娜', '', '旅行者抵达枫丹时，在海露港以水神的身份迎接他们。歌剧院的审判揭开了她长达五百年的秘密。'],
  ['那维莱特', '最高审判官', '枫丹的最高审判官。他请旅行者潜入梅洛彼得堡查案，后来与旅行者一同迎战吞星之鲸。'],
  ['娜维娅', '', '刺玫会的会长。她与旅行者联手追查少女连环失踪案，将旧日的审判带回公众视野。'],
  ['阿蕾奇诺', '仆人', '曾在枫丹追查公子的下落。哥伦比娅失踪后，她和桑多涅先行赶往挪德卡莱北部的研究所。'],
  ['玛薇卡', '火神', '纳塔的领袖。在还魂仪式上，她找不到卡齐娜的古名。决战时，她与旅行者一同深入夜神之国。'],
  ['卡齐娜', '', '来自回声之子的参赛者。她与玛拉妮组队参加归火圣夜巡礼，随后踏上巡夜者战争的战场。'],
  ['伊涅芙', '', '随返乡商队同行的机关人。她在纳塔为保护商队迎战秘源机兵，后来和旅行者一起抵达那夏镇。'],
  ['菈乌玛', '咏月使', '霜月之子的咏月使。她向初到挪德卡莱的旅行者讲起月神库塔尔，又向族人道出虚假之月的真相。'],
  ['哥伦比娅', '库塔尔 少女', '霜月之子信奉的月神，曾是执行官「少女」。在寻找真名的旅程中，同行的人们用她的名字为她指明归途。'],
  ['奈芙尔', '', '在那夏镇与旅行者一起调查执灯人命案。后来，她用棋盒潜入了雷利尔的记忆。'],
  ['阿罗夏', '', '在凝露镇与旅行者查出私藏晶矿的真相，又引荐旅行者接触呼啸社。剧院中的变故揭开了她的另一重身份。'],
  ['奥黛塔', '莱莱可', '科洛列夫茨基剧团的舞者。暴雪封住剧院后，她向众人承认自己就是「莱莱可」。'],
];
const concepts = [
  ['七天神像', '', '旅行者在星落湖触碰神像后获得风元素力。在深渊教团的遗迹里，另一座神像却被倒挂了起来。'],
  ['西风骑士团', '', '守护蒙德的骑士团。风魔龙袭城后，骑士团请旅行者一起探查废弃的四风守护庙宇。'],
  ['神之眼', '', '特瓦林泪滴中的污秽与神之眼互斥。后来，前往稻妻的船票也和一枚在武斗会上失踪的神之眼有关。'],
  ['神之心', '', '从蒙德教堂外的夺取，到璃月北国银行的契约，愚人众一直在收集它。枫丹篇中，丝柯克谈及它与第三降临者的关系。'],
  ['愚人众', '执行官', '来自至冬的势力。蒙德龙灾时曾提出接管城防，其执行官们此后多次与旅行者相遇。'],
  ['群玉阁', '', '凝光为抵御奥赛尔而舍弃的空中楼阁。间章从重修群玉阁的消息开始，旅行者和申鹤为此四处搜集材料。'],
  ['深渊教团', '', '与坎瑞亚覆灭的历史相连。旅行者从风龙废墟一路追到层岩巨渊，发现教团的谋划还牵涉自己的血亲。'],
  ['坎瑞亚', '', '五百年前覆灭的国度。遗迹守卫、黑蛇骑士与卡利贝尔一家，分别留下了那场灾变的痕迹。'],
  ['命运的织机', '', '深渊教团计划的名字。最初的线索来自深渊法师的信，后来又指向卡利贝尔和新坎瑞亚的地脉。'],
  ['天理', '', '旅行者的血亲曾提起与天理尚未完结的战争。在枫丹，芙卡洛斯也为骗过天理布置了漫长的计划。'],
  ['眼狩令', '狩眼仪式', '围绕收缴神之眼展开的政令。旅行者目睹失去神之眼之人的处境，并在狩眼仪式上与雷电将军交锋。'],
  ['虚空', '虚空终端', '须弥借终端连接民众的系统。花神诞祭的轮回、识藏日的营救和后来世界树的异变都与它有关。'],
  ['世界树', '', '保存提瓦特记忆与记录的巨树。散兵抹去自己的记录后，人们对往事的记忆变了，被打碎的瓶子却依旧破碎。'],
  ['原始胎海', '胎海水', '梅洛彼得堡底层的闸门后藏着胎海。泄漏的海水能使枫丹人溶解，也牵出水神造人的秘密。'],
  ['降临者', '', '枫丹篇中，丝柯克把神之心的来历追溯到第三降临者。后来「博士」也用这个称呼指代旅行者。'],
  ['古名', '', '与纳塔战士的还魂仪式紧密相连。为了给异乡人打造古名，希诺宁请人们讲述与旅行者共同的经历。'],
  ['地脉', '', '从须弥遗迹的记忆扰动到纳塔灵魂的归宿，地脉连接着旧日与当下。命运的织机甚至能编织新的地脉。'],
  ['月矩力', '', '旅行者抵达挪德卡莱时就感到熟悉的力量。猎月人借它复活，又不断吸取晶合石，逐渐失控。'],
  ['严冬计划', '', '至冬为女皇收集能量的计划。凝露镇因缺少晶矿日渐凋敝，收集来的能量最终流向哪里却一直保密。'],
];

const terms = [];
for (const [kind, notes] of [['人物', characters], ['世界观', concepts]]) {
  for (const [name, aliases, text] of notes) {
    const term = { kind, name, aliases: aliases ? aliases.split(' ') : [], text, acts: [] };
    const record = people.get(name);
    if (record) {
      const info = record.sections[0].text;
      term.profile = {
        id: record.content_id,
        title: info.match(/称号\n(.+)/)[1],
        group: info.match(/所属\n(.+)/)[1],
      };
    }
    terms.push(term);
  }
}

const leads = [
  '从星落湖到风龙废墟，追寻绿衣诗人与巨龙的足迹。',
  '请仙典仪突逢变故。一场送别，又牵出血亲的消息。',
  '越过雷暴，前往稻妻。间章里重返璃月，深入层岩巨渊。',
  '花神诞祭一再重来。梦境之外，世界树记下了谁的往事？',
  '从海露港到歌剧院，一桩失踪案牵出水之国的预言。',
  '在圣火照耀的竞技场，认识为纳塔而战的人们。',
  '随商队北上，寻找月亮的真名，再循梦中预兆回到须弥。',
  '穿越风雪，一列废弃的列车驶向凝露镇。',
];
const volumes = [...story.matchAll(/^## 第 (\d+) 卷 · (.+?)（(.+?) · (.+?)）/gm)]
  .map(([, number, name, region, period], index) => ({
    number: Number(number), name, region, period: period.split('，')[0],
    lead: leads[index], file: './data/volume-' + number + '.json',
  }));
assert.equal(volumes.length, leads.length);
const summaries = new Map();
for (const part of story.split(/^### /m).slice(1)) {
  const id = part.match(/<!-- id:(\d+) -->/)?.[1];
  if (!id) continue;
  const lines = part.split(/^---/m)[0].split('\n').map(l => l.trim()).filter(Boolean);
  const task = tasks.get(id);
  assert(task && task.title.includes(lines[0].split('「')[1].split('」')[0]), id);
  const raw = task.sections.flatMap(s => s.text.split('\n')).map(s => s.replace(/\s/g, ''));
  const quotes = [];
  for (const line of lines.filter(l => l.startsWith('>'))) {
    const [, speaker, words] = line.match(/^> \*\*(.+?)\*\*：「(.+)」$/);
    // Require both the words and the attributed speaker in one source line.
    const verbatim = words.replace(/\s/g, '');
    if (raw.some(l => l.startsWith(speaker + '：') && l.includes(verbatim))) quotes.push([speaker, words]);
  }
  const paragraphs = lines.slice(2).filter(l => !/^(?:>|-|（该幕)/.test(l));
  const hook = lines.find(l => l.startsWith('- 本幕留下：')).replace('- 本幕留下：', '');
  summaries.set(id, { paragraphs, quotes, hook });
}
assert.equal(summaries.size, 49);
const intro = tasks.get('501207').sections;
summaries.set('501207', {
  paragraphs: [intro.find(s => s.name === '任务过程').text.split('\n')[0]],
  quotes: intro.find(s => s.name === '剧情对话').text.split('\n')
    .filter(l => l.startsWith('派蒙：')).slice(-2).map(l => ['派蒙', l.slice(3)]),
});

const acts = [];
let volume, pending;
const files = new Map(volumes.map(v => [v.file, {}]));
for (const line of table.split('\n').filter(l => /^\| .+ \| (?:\d+|—) \| (?:P\d+.*?|—) \| .+ \|$/.test(l))) {
  const [, chapter, act, title, region, version, id, parts] = line.split('|').map(s => s.trim());
  if (id === '—') {
    assert(!pending && chapter === '第七章' && act === '第三–六幕' && parts === 'P60–P63', '请复核待补范围');
    pending = { chapter, act, region, version };
    continue;
  }
  if (chapter !== '间章') volume = volumes.find(v => v.name === chapter);
  const body = summaries.get(id);
  assert(body && tasks.get(id)?.title.includes(title), '缺少主线 ' + id);
  acts.push({ id, volume: volume.number, chapter, act, title, region, version });
  const text = [...body.paragraphs, ...body.quotes.flat(), body.hook].join('\n');
  body.terms = [];
  for (const term of terms) {
    // Avoid matching the common noun 少女 and either one-character sibling name.
    const mentions = [term.name, ...term.aliases.filter(a => a.length > 1 && a !== '少女')];
    // The opening guide refers to the Traveler in the second person.
    if ((id === '501207' && term.name === '旅行者') || mentions.some(word => text.includes(word))) {
      body.terms.push(term.name);
      term.acts.push(id);
    }
  }
  files.get(volume.file)[id] = body;
}
assert(pending && acts.length === 50 && tasks.size === acts.length);
// The video index has titles and running times, but no quest IDs or transcripts.
const pendingVideos = [...videoIndex.matchAll(/^\| (P6[0-3]) \| 第七章 · (第.幕) \| ([^|\n]+) \| (\d+:[0-5]\d:[0-5]\d) \|$/gm)]
  .map(([, part, act, title, duration]) => ({ part, act, title, duration }));
assert.deepEqual(pendingVideos.map(v => [v.part, v.act]), [
  ['P60', '第三幕'], ['P61', '第四幕'], ['P62', '第五幕'], ['P63', '第六幕'],
], '视频目录和待补幕次不符');
for (const term of terms) assert(term.acts.length, term.name);
files.set('./data/catalog.json', { date, volumes, acts, pending, pendingVideos });
files.set('./data/terms.json', terms);
for (const [file, data] of files) {
  const destination = path.join(target, path.basename(file));
  const json = JSON.stringify(data) + '\n';
  if (flag === '--check') {
    assert(fs.readFileSync(destination, 'utf8').replace(/\r/g, '') === json, '导出结果不一致 ' + file);
  } else {
    fs.mkdirSync(target, { recursive: true });
    fs.writeFileSync(destination, json);
  }
}
console.log(date, acts.length, '条主线任务，', terms.length, '条人物和世界观笔记，', files.size, '个文件');
