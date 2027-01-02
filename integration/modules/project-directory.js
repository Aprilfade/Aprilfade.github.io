(function () {
  "use strict";

  const names = new Intl.Collator("zh-CN", { numeric: true, sensitivity: "base" });
  const sorts = new Map([
    ["name", "名称升序"],
    ["name-desc", "名称降序"],
    ["updated", "最近更新"],
  ]);

  function compareText(a, b) {
    return a === b ? 0 : a < b ? -1 : 1;
  }

  function orderBy(sort) {
    return (a, b) => {
      if (sort === "updated") {
        const byDate = compareText(b.updatedAt, a.updatedAt);
        if (byDate) return byDate;
      }
      const byName = names.compare(a.name, b.name);
      return (sort === "name-desc" ? -byName : byName) || compareText(a.id, b.id);
    };
  }

  function fold(text) {
    return text.normalize("NFKC").toLowerCase();
  }

  function copyProject({ id, name, group = "", updatedAt = "" }) {
    if (typeof id !== "string" || !id.trim() || typeof name !== "string" || !name.trim()) {
      throw new TypeError("项目 id 和 name 必须是非空字符串");
    }
    if (typeof group !== "string" || (group && !group.trim())) {
      throw new TypeError("项目 group 必须是有效的分组名称或空字符串");
    }
    if (updatedAt !== "") {
      const date = typeof updatedAt === "string" && /^\d{4}-\d{2}-\d{2}$/.test(updatedAt)
        ? new Date(updatedAt + "T00:00:00Z") : null;
      if (!date || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== updatedAt) {
        throw new TypeError("项目 updatedAt 必须是有效的 YYYY-MM-DD 日期或空字符串");
      }
    }
    return Object.freeze({ id, name, group, updatedAt });
  }

  function createDirectory(projects, { selectedId = null } = {}) {
    if (!Array.isArray(projects)) throw new TypeError("projects 必须是数组");
    const byId = new Map();
    const groups = new Set();
    const entries = Array.from(projects, (source) => {
      const project = copyProject(source);
      const { id, name, group } = project;
      if (byId.has(id)) throw new RangeError("项目 id 不能重复");
      byId.set(id, project);
      if (group) groups.add(group);
      return { project, text: fold([name, group, id].join(" ")) };
    });
    const groupNames = Object.freeze(Array.from(groups).sort(names.compare));
    let query = "";
    let group = "";
    let sort = "name";
    let visible = [];

    function getState() {
      return {
        query, group, sort, groups: groupNames, total: entries.length,
        visible: visible.slice(), selectedId, selected: byId.get(selectedId) ?? null,
      };
    }

    function setView({ query: q = query, group: g = group, sort: s = sort } = {}) {
      if (typeof q !== "string") throw new TypeError("query 必须是字符串");
      if (g !== "" && !groups.has(g)) throw new RangeError("未知分组");
      if (!sorts.has(s)) throw new RangeError("未知排序方式");
      const words = fold(q).trim().split(/\s+/).filter(Boolean);
      visible = entries
        .filter(({ project, text }) => (!g || project.group === g) && words.every(w => text.includes(w)))
        .map(entry => entry.project)
        .sort(orderBy(s));
      query = q;
      group = g;
      sort = s;
      return getState();
    }

    function select(id) {
      if (id !== null && !byId.has(id)) throw new RangeError("未知项目 id");
      selectedId = id;
      return getState();
    }

    function clearFilters() {
      return setView({ query: "", group: "" });
    }

    select(selectedId);
    setView();
    return { getState, setView, select, clearFilters };
  }

  function mountDirectory(host, projects, { selectedId = null, onSelect = () => {} } = {}) {
    if (typeof onSelect !== "function") throw new TypeError("onSelect 必须是函数");
    const model = createDirectory(projects, { selectedId });
    const doc = host.ownerDocument;

    function element(tag, className, text = "") {
      const node = doc.createElement(tag);
      node.className = className;
      node.textContent = text;
      return node;
    }

    function field(title, control) {
      const label = element("label", "pd-field");
      label.append(element("span", "pd-label", title), control);
      return label;
    }

    function dropdown(className, choices) {
      const control = element("select", className);
      for (const [value, title] of choices) {
        const option = element("option", "", title);
        option.value = value;
        control.append(option);
      }
      return control;
    }

    const root = element("div", "project-directory");
    const controls = element("div", "pd-controls");
    const search = element("input", "pd-search");
    search.type = "search";
    search.autocomplete = "off";
    search.placeholder = "名称、分组或编号";
    const initial = model.getState();
    const group = dropdown("pd-group", [["", "全部分组"], ...initial.groups.map(g => [g, g])]);
    const sort = dropdown("pd-sort", sorts);
    const clear = element("button", "pd-clear", "清除筛选");
    clear.type = "button";
    controls.append(field("搜索项目", search), field("分组", group), field("排序", sort), clear);
    const status = element("p", "pd-status");
    status.setAttribute("role", "status");
    const list = element("div", "pd-list");
    list.setAttribute("role", "listbox");
    list.setAttribute("aria-label", "项目列表");
    root.append(controls, status, list);

    // 只给一个可见选项留 Tab 入口。浏览选项不会改变已选项目。
    const rows = new Map();
    let preferredId = selectedId;
    let tabStop;

    function setTabStop(row) {
      if (tabStop) tabStop.tabIndex = -1;
      tabStop = row;
      if (tabStop) tabStop.tabIndex = 0;
    }

    function restoreFocus() {
      (tabStop || search).focus();
    }

    function syncSelection(state) {
      for (const [id, row] of rows) {
        const selected = id === state.selectedId;
        row.setAttribute("aria-selected", String(selected));
        row.firstElementChild.hidden = !selected;
      }
      setTabStop(rows.get(preferredId) || rows.get(state.selectedId) || list.firstElementChild);
      let message = rows.size ? `显示 ${rows.size} / ${state.total} 个项目`
        : state.total ? "没有匹配的项目，请调整或清除筛选。" : "暂无项目。";
      if (state.selected && !rows.has(state.selectedId)) {
        message += ` 已选项目「${state.selected.name} · ${state.selectedId}」已被筛选隐藏。`;
      }
      status.textContent = message;
    }

    function select(id) {
      const previous = model.getState().selectedId;
      const state = model.select(id);
      if (id !== null) preferredId = id;
      syncSelection(state);
      if (list.contains(doc.activeElement)) restoreFocus();
      if (previous !== id) onSelect(state.selected);
      return state;
    }

    function handleKey(event, index, id) {
      if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.key === "Escape") {
        event.preventDefault();
        resetAndFocus();
        return;
      }
      if (!rows.size) return;
      if (event.currentTarget === search) {
        if (event.key === "ArrowDown") {
          event.preventDefault();
          restoreFocus();
        }
        return;
      }
      let next;
      switch (event.key) {
        case "ArrowDown": next = Math.min(index + 1, rows.size - 1); break;
        case "ArrowUp": next = Math.max(index - 1, 0); break;
        case "Home": next = 0; break;
        case "End": next = rows.size - 1; break;
        case "Enter":
        case " ":
          event.preventDefault();
          select(id);
          return;
        default: return;
      }
      event.preventDefault();
      list.children[next].focus();
    }

    function render(state) {
      const hadListFocus = list.contains(doc.activeElement);
      if (search.value !== state.query) search.value = state.query;
      group.value = state.group;
      sort.value = state.sort;
      rows.clear();
      state.visible.forEach(({ id, name, group, updatedAt }, index) => {
        const row = element("div", "pd-row");
        row.setAttribute("role", "option");
        row.tabIndex = -1;
        const mark = element("span", "pd-mark", "✓ ");
        mark.setAttribute("aria-hidden", "true");
        row.append(mark, element("strong", "pd-name", name), element("span", "pd-id", " " + id),
          element("span", "pd-meta", " " + [group, updatedAt].filter(Boolean).join(" · ")));
        row.addEventListener("focus", () => {
          preferredId = id;
          setTabStop(row);
        });
        row.addEventListener("click", () => {
          row.focus();
          select(id);
        });
        row.addEventListener("keydown", event => handleKey(event, index, id));
        rows.set(id, row);
      });
      list.replaceChildren(...rows.values());
      list.hidden = !rows.size;
      syncSelection(state);
      if (hadListFocus) restoreFocus();
      return state;
    }

    function setView(changes) {
      return render(model.setView(changes));
    }

    function clearFilters() {
      return render(model.clearFilters());
    }

    function resetAndFocus() {
      preferredId = model.getState().selectedId ?? preferredId;
      clearFilters();
      restoreFocus();
    }

    search.addEventListener("input", () => setView({ query: search.value }));
    search.addEventListener("keydown", handleKey);
    group.addEventListener("change", () => setView({ group: group.value }));
    sort.addEventListener("change", () => setView({ sort: sort.value }));
    clear.addEventListener("click", resetAndFocus);
    render(initial);
    host.append(root);
    return { getState: model.getState, setView, select, clearFilters, restoreFocus, destroy: () => root.remove() };
  }

  const api = { createDirectory, mountDirectory };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else globalThis.ProjectDirectory = api;
})();
