'use strict';

function validOffset(value) {
  return Number.isFinite(value) && value >= 0;
}

function checkOffset(value) {
  if (!validOffset(value)) {
    throw new RangeError('位置必须是非负有限数');
  }
}

function anchorId(target) {
  if (typeof target !== 'string') return null;
  return target.startsWith('#') ? target.slice(1) : target;
}

function headingSnapshot({ level, title, id }) {
  return { level, title, id };
}

function indexPage(root) {
  const anchors = new Map();
  const outline = [];
  const headings = [];
  const parents = [{ level: 0, children: outline }];

  function visit(node, titleContext = null) {
    if (!node || typeof node !== 'object' || Array.isArray(node)) {
      throw new TypeError('页面节点必须是对象');
    }
    const ariaHidden = node['aria-hidden'] ?? node.ariaHidden;
    if (node.hidden || ariaHidden === true || ariaHidden === 'true') return;

    const { tag = '', text = '', children = [], id = null, top } = node;
    if (typeof tag !== 'string' || typeof text !== 'string' || !Array.isArray(children)) {
      throw new TypeError('tag 和 text 必须是字符串，children 必须是数组');
    }
    if (id !== null) {
      if (typeof id !== 'string' || !/^[^#\s]+$/u.test(id) || anchors.has(id)) {
        throw new TypeError('可见锚点 id 必须非空、唯一，且不含空白或 #');
      }
      checkOffset(top);
      const anchor = { top, order: anchors.size, ancestors: parents.slice(1) };
      anchors.set(id, anchor);
      if (titleContext) titleContext.inlineAnchors.push(anchor);
    }

    const heading = /^h([1-6])$/i.exec(tag);
    if (heading) {
      if (titleContext) throw new TypeError('标题不能嵌套在标题内');
      titleContext = { parts: [], inlineAnchors: [] };
    }
    // 只收集本次遍历可见的文字，隐藏子树同时从标题和锚点中排除。
    if (titleContext) titleContext.parts.push(text);
    for (const child of children) visit(child, titleContext);
    if (!heading) return;

    const title = titleContext.parts.join(' ').trim().replace(/\s+/gu, ' ');
    if (!title) return;
    const level = Number(heading[1]);
    while (parents.at(-1).level >= level) parents.pop();
    if (id !== null) anchors.get(id).ancestors = parents.slice(1);
    const entry = { level, title, id, children: [] };
    // 大纲序号只取决于文档顺序。top 可以倒退或相同，仅用于定位。
    headings.push(entry);
    parents.at(-1).children.push(entry);
    parents.push(entry);
    // 行内锚点属于已成形的标题，标题自身只取其上级。
    for (const anchor of titleContext.inlineAnchors) anchor.ancestors = parents.slice(1);
  }

  visit(root);
  return { outline, anchors, headings };
}

function createReader(root, startY = 0, historyLimit = Infinity) {
  checkOffset(startY);
  if (historyLimit !== Infinity && (!Number.isSafeInteger(historyLimit) || historyLimit < 1)) {
    throw new RangeError('历史容量必须是正安全整数或 Infinity');
  }
  const { outline, anchors, headings } = indexPage(root);
  const hiddenIds = new Set();
  let history = [{ id: null, scrollY: startY }];
  let cursor = 0;

  function visibleAncestors(anchor) {
    return anchor.ancestors.filter(entry => entry.id === null || anchors.has(entry.id));
  }

  function jump(target) {
    const id = anchorId(target);
    const anchor = anchors.get(id);
    return anchor ? recordJump(id, anchor.top) : false;
  }

  function moveHeading(step, loop) {
    const current = history[cursor].id;
    // 正文锚点也有文档顺序。纯坐标位置按尚未进入大纲处理。
    const order = anchors.get(current)?.order ?? -1;
    const start = step === 1 ? 0 : headings.length - 1;
    let wrapId = null;
    for (let i = start; i >= 0 && i < headings.length; i += step) {
      const { id } = headings[i];
      if (id === null || id === current) continue;
      wrapId ??= id;
      const candidate = anchors.get(id).order;
      if (step === 1 ? candidate > order : candidate < order) return jump(id);
    }
    return loop === true && wrapId !== null && jump(wrapId);
  }

  function recordJump(id, scrollY) {
    // 在截断前进分支、占用容量之前去重。滚动后重定位仍需单独记录。
    const current = history[cursor];
    if (current.id === id && current.scrollY === scrollY) return false;

    history.length = cursor + 1;
    history.push({ id, scrollY });
    // 容量包含当前记录，只有成功建立新分支时才可能淘汰最早记录。
    if (history.length > historyLimit) history.shift();
    cursor = history.length - 1;
    return true;
  }

  function restoreState(data) {
    if (typeof data !== 'string') return false;
    let state;
    try {
      state = JSON.parse(data);
    } catch {
      return false;
    }
    if (state?.version !== 1 || Object.keys(state).length !== 3) return false;
    const { history: records, cursor: index } = state;
    if (!Array.isArray(records) || !records.length || records.length > historyLimit ||
        !Number.isSafeInteger(index) || index < 0 || index >= records.length) return false;

    // 只修改刚解码的副本。旧快照不得重新启用已停用的锚点。
    for (const record of records) {
      if (!record || !validOffset(record.scrollY) || Object.keys(record).length !== 2) return false;
      if (hiddenIds.has(record.id)) record.id = null;
      if (record.id !== null && !anchors.has(record.id)) return false;
    }
    history = records;
    cursor = index;
    return true;
  }

  return {
    outline,
    serializeState() {
      return JSON.stringify({ version: 1, history, cursor });
    },
    restoreState,
    getAncestors(id) {
      const anchor = anchors.get(anchorId(id));
      return anchor ? visibleAncestors(anchor).map(headingSnapshot) : [];
    },
    searchOutline(keyword) {
      if (typeof keyword !== 'string') return [];
      const query = keyword.trim().replace(/\s+/gu, ' ').toLowerCase();
      if (!query) return [];
      return headings
        .filter(entry => entry.title.toLowerCase().includes(query))
        .map(headingSnapshot);
    },
    markHidden(target) {
      const id = anchorId(target);
      const anchor = anchors.get(id);
      if (!anchor) return false;
      anchors.delete(id);
      hiddenIds.add(id);

      // 仅停用指定锚点，保留其下仍可见的标题及文档顺序。
      const siblings = visibleAncestors(anchor).at(-1)?.children ?? outline;
      const index = siblings.findIndex(entry => entry.id === id);
      if (index !== -1) {
        headings.splice(headings.indexOf(siblings[index]), 1);
        siblings.splice(index, 1, ...siblings[index].children);
      }
      // 保留每一次访问独立的滚动坐标，游标和前进分支不变。
      for (const record of history) {
        if (record.id === id) record.id = null;
      }
      return true;
    },
    get position() {
      return { ...history[cursor] };
    },
    scrollTo(scrollY) {
      checkOffset(scrollY);
      // 每条历史记录保存离开时的阅读位置，滚动本身不新增记录。
      history[cursor].scrollY = scrollY;
    },
    jump,
    jumpByIndex(index) {
      if (!Number.isSafeInteger(index)) return false;
      return jump(headings.at(index)?.id);
    },
    nextHeading(loop = false) {
      return moveHeading(1, loop);
    },
    prevHeading(loop = false) {
      return moveHeading(-1, loop);
    },
    back() {
      if (cursor === 0) return false;
      cursor--;
      return true;
    },
    forward() {
      if (cursor === history.length - 1) return false;
      cursor++;
      return true;
    },
  };
}

module.exports = { createReader };
