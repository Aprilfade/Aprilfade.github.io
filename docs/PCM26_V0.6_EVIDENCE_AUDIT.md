# PCM26 v0.6.0 · 关系证据逐条复核

复核日期：2026-12-20  
复核范围：`pcm26/data/research-graph.json` 的全部 10 条关系，以及 `pcm26/data/function-field-links.json` 的全部 4 条函数—字段关系。  
复核口径：每条关系必须有可解析的来源研究记录；关系状态不得高于来源记录状态；关系描述必须与来源记录中的直接观察一致。没有关系边不构成反向否定。

## 复核结果

- 图谱关系：10/10 条来源记录可解析，端点均可解析；无悬空端点。
- 函数—字段关系：4/4 条来源记录可解析；函数与字段两端均可解析。
- 证据状态：不存在 `verified` 关系引用 `partial`、`bounded-negative` 或 `handoff` 来源的情况。
- 本轮没有新增技术关系，也没有修改研究记录、函数、字段或关系的技术证据状态。

## 图谱关系

| 关系 ID | 类型 / 状态 | 来源记录 | 复核边界 |
|---|---|---|---|
| `rel-coach-team` | `foreign-key` / verified | `phase-25-26-coach-schema` | 仅确认 coach.fkIDteam → DYN_team。 |
| `rel-coach-region` | `foreign-key` / verified | `phase-25-26-coach-schema` | 仅确认 coach.fkIDregion → STA_region。 |
| `rel-cyclist-coach-name` | `data-copy` / verified | `phase-25-26-coach-schema` | 仅确认 ConvertToStaff 的姓名来源与写入方向。 |
| `rel-pak-script` | `loaded-by` / verified | `phase-40-pak-index` | PAK 中定位 PCM.cxe；VM loader 加载路径有对应直接记录。 |
| `rel-gui-data` | `contains-current-selection` / partial | `gui-script-data-binding` | 当前索引对应 DataItem 已定位；对象完整生命周期未闭环。 |
| `rel-addinterface-data` | `registers-interface-data` / verified | `phase-91-addinterface` | AddInterface 管理容器扩容和接口数据登记；不称其为对象工厂。 |
| `rel-getthis-component` | `returns-current-component` / partial | `gui-script-data-binding` | 当前 GUI 组件返回路径已定位；仍保留生命周期边界。 |
| `rel-getdata-item` | `returns-current-data` / partial | `gui-script-data-binding` | 当前选择项读取路径已定位；不外推其他调用情境。 |
| `rel-contract-fire` | `calls` / verified | `staff-hire-fire-flow` | ManageContractEnding 调用 FireStaff；玩家主动解约入口仍未闭环。 |
| `rel-join-db` | `database-access-api` / partial | `phase-135-join-registration` | Join 注册与实现入口已定位；未声称完整业务语义已还原。 |

## 函数—字段关系

| 关系 ID | 函数 → 字段 | 来源记录 | 复核结论 |
|---|---|---|---|
| `firestaff-coach-team` | `FireStaff` → `0x803` | `staff-hire-fire-flow` | FireStaff 读取并更新 coach.fkIDteam。 |
| `firestaff-cyclist-trainer` | `FireStaff` → `0xB1D` | `staff-hire-fire-flow` | FireStaff 遍历 cyclist.fkIDstaff_trainer 并清除匹配的教练关联。 |
| `convert-coach-firstname` | `ConvertToStaff` → `0x801` | `phase-25-26-coach-schema` | ConvertToStaff 将来源于 cyclist 0xB02 的姓名写入 coach firstname。 |
| `convert-coach-lastname` | `ConvertToStaff` → `0x802` | `phase-25-26-coach-schema` | ConvertToStaff 将来源于 cyclist 0xB01 的姓名写入 coach lastname。 |

## 保留的未闭环事项

- `gui-script-data-binding` 的 DataItem 对象生命周期仍未完整闭环。
- 玩家主动终止员工合同的入口仍未定位；已确认的 ManageContractEnding → FireStaff 调用不代表入口已解决。
- `phase-135-join-registration` 的注册与实现地址已定位，但 Join 完整业务语义仍需进一步还原。
- coach 字段 0x805 / 0x806 的名称仍未确认。

以上边界继续保留在各自来源记录中。关系图只表达已有证据支持的正向关系，不把缺失关系解释为不存在。
