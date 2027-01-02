'use strict';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const VALID_STATUSES = new Set(['published', 'planned']);

class ReleaseDigestValidationError extends Error {
  constructor(message, errors, code = 'INVALID_ENTRIES') {
    super(message);
    this.name = 'ReleaseDigestValidationError';
    this.code = code;
    this.errors = errors;
    Object.freeze(this.errors);
  }
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isLeapYear(year) {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

function isIsoDate(value) {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) {
    return false;
  }

  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  if (month < 1 || month > 12 || day < 1) {
    return false;
  }

  const daysInMonth = [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30,
    31, 31, 30, 31, 30, 31];
  return day <= daysInMonth[month - 1];
}

function addError(errors, code, message, details = {}) {
  errors.push(Object.freeze({ code, message, ...details }));
}

function nonEmptyText(value) {
  if (typeof value !== 'string') {
    return null;
  }
  const text = value.trim();
  return text === '' ? null : text;
}

function normalizeEntry(entry) {
  const normalized = {
    project: nonEmptyText(entry.project),
    date: typeof entry.date === 'string' ? entry.date.trim() : entry.date,
    summary: nonEmptyText(entry.summary),
    status: entry.status,
  };

  if (entry.id !== undefined) {
    normalized.id = nonEmptyText(entry.id);
  }
  if (entry.version !== undefined) {
    normalized.version = nonEmptyText(entry.version);
  }
  return normalized;
}

function compareEntries(left, right) {
  const fields = ['date', 'project', 'version', 'summary', 'status', 'id'];
  for (const field of fields) {
    const a = left[field] ?? '';
    const b = right[field] ?? '';
    if (a < b) return -1;
    if (a > b) return 1;
  }
  return 0;
}

function deepFreeze(value, seen = new WeakSet()) {
  if (value === null || typeof value !== 'object' || seen.has(value)) {
    return value;
  }
  seen.add(value);
  for (const child of Object.values(value)) {
    deepFreeze(child, seen);
  }
  return Object.freeze(value);
}

/**
 * Validate and normalize release entries without reading or mutating external state.
 * `asOf` is optional. When supplied, it makes planned/published date rules explicit.
 */
function validateReleaseEntries(entries, options = {}) {
  const errors = [];
  const normalizedEntries = [];
  const seenIds = new Map();
  const seenRecords = new Map();

  if (!Array.isArray(entries)) {
    addError(errors, 'INVALID_ENTRIES', 'entries 必须是数组', { index: null, field: 'entries' });
    return deepFreeze({ valid: false, entries: [], errors });
  }

  if (!isRecord(options)) {
    addError(errors, 'INVALID_OPTIONS', 'options 必须是对象', { index: null, field: 'options' });
    return deepFreeze({ valid: false, entries: [], errors });
  }

  const asOf = options.asOf;
  const asOfIsValid = asOf === undefined || isIsoDate(asOf);
  if (!asOfIsValid) {
    addError(errors, 'INVALID_AS_OF', 'asOf 必须是有效的 YYYY-MM-DD 日期', {
      index: null,
      field: 'asOf',
      value: asOf,
    });
  }

  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index];
    if (!isRecord(entry)) {
      addError(errors, 'INVALID_ENTRY', '条目必须是对象', { index, field: 'entry' });
      continue;
    }

    const item = normalizeEntry(entry);
    const itemErrorCount = errors.length;

    if (item.project === null) {
      addError(errors, 'MISSING_PROJECT', '条目缺少非空 project', { index, field: 'project' });
    }

    if (entry.date === undefined || entry.date === null || entry.date === '' || item.date === '') {
      addError(errors, 'MISSING_DATE', '条目缺少 date', { index, field: 'date' });
    } else if (!isIsoDate(item.date)) {
      addError(errors, 'INVALID_DATE', 'date 必须是有效的 YYYY-MM-DD 日期', {
        index,
        field: 'date',
        value: entry.date,
      });
    }

    if (item.summary === null) {
      addError(errors, 'MISSING_SUMMARY', '条目缺少非空 summary', { index, field: 'summary' });
    }

    if (entry.status === undefined || entry.status === null || entry.status === '') {
      addError(errors, 'MISSING_STATUS', '条目缺少 status', { index, field: 'status' });
    } else if (!VALID_STATUSES.has(entry.status)) {
      addError(errors, 'INVALID_STATUS', 'status 必须是 published 或 planned', {
        index,
        field: 'status',
        value: entry.status,
      });
    }

    if (entry.id !== undefined && item.id === null) {
      addError(errors, 'INVALID_ID', 'id 不能为空白字符串', { index, field: 'id' });
    }
    if (entry.version !== undefined && item.version === null) {
      addError(errors, 'INVALID_VERSION', 'version 不能为空白字符串', { index, field: 'version' });
    }

    const fieldsAreValid = errors.length === itemErrorCount;
    if (fieldsAreValid && asOfIsValid && asOf !== undefined) {
      if (item.status === 'planned' && item.date <= asOf) {
        addError(errors, 'PLANNED_NOT_FUTURE', 'planned 条目的 date 必须晚于 asOf', {
          index,
          field: 'date',
          value: item.date,
          asOf,
        });
      } else if (item.status === 'published' && item.date > asOf) {
        addError(errors, 'PUBLISHED_IN_FUTURE', 'published 条目的 date 不能晚于 asOf', {
          index,
          field: 'date',
          value: item.date,
          asOf,
        });
      }
    }

    if (errors.length === itemErrorCount) {
      const idKey = item.id;
      const recordKey = [item.project, item.date, item.version ?? '', item.summary, item.status].join('\u001f');
      if (idKey !== undefined) {
        if (seenIds.has(idKey)) {
          addError(errors, 'DUPLICATE_ENTRY', 'id 重复，条目必须唯一', {
            index,
            field: 'id',
            value: idKey,
            firstIndex: seenIds.get(idKey),
          });
        } else {
          seenIds.set(idKey, index);
        }
      } else if (seenRecords.has(recordKey)) {
        addError(errors, 'DUPLICATE_ENTRY', '相同项目、日期、版本、摘要和状态的条目重复', {
          index,
          field: 'entry',
          firstIndex: seenRecords.get(recordKey),
        });
      }
      if (!seenRecords.has(recordKey)) {
        seenRecords.set(recordKey, index);
      }
      normalizedEntries.push(Object.freeze(item));
    }
  }

  return deepFreeze({
    valid: errors.length === 0,
    entries: normalizedEntries,
    errors,
  });
}

function buildReleaseDigest(entries, options = {}) {
  const validation = validateReleaseEntries(entries, options);
  if (!validation.valid) {
    throw new ReleaseDigestValidationError(
      `版本变更摘要校验失败，共 ${validation.errors.length} 个问题`,
      validation.errors,
    );
  }

  const sortedEntries = validation.entries.slice().sort(compareEntries);
  const byProject = Object.create(null);
  const byDate = Object.create(null);
  for (const entry of sortedEntries) {
    if (!byProject[entry.project]) byProject[entry.project] = [];
    if (!byDate[entry.date]) byDate[entry.date] = [];
    byProject[entry.project].push(entry);
    byDate[entry.date].push(entry);
  }

  const projects = Object.keys(byProject).sort();
  const dates = Object.keys(byDate).sort();
  const counts = {
    total: sortedEntries.length,
    published: sortedEntries.filter((entry) => entry.status === 'published').length,
    planned: sortedEntries.filter((entry) => entry.status === 'planned').length,
  };

  return deepFreeze({
    asOf: options.asOf ?? null,
    entries: sortedEntries,
    projects,
    dates,
    byProject,
    byDate,
    counts,
  });
}

function invalidQuery(message, field, value) {
  return new ReleaseDigestValidationError(
    message,
    [Object.freeze({ code: 'INVALID_QUERY', message, index: null, field, value })],
    'INVALID_QUERY',
  );
}

/** Return a deterministic view over a digest, filtered by project/date/status. */
function browseReleaseDigest(digest, query = {}) {
  if (!isRecord(digest) || !Array.isArray(digest.entries)) {
    throw new TypeError('digest 必须是 buildReleaseDigest 的结果');
  }
  if (!isRecord(query)) {
    throw invalidQuery('query 必须是对象', 'query', query);
  }

  const project = query.project === undefined ? null : nonEmptyText(query.project);
  if (query.project !== undefined && project === null) {
    throw invalidQuery('project 不能为空白字符串', 'project', query.project);
  }

  const date = query.date;
  if (date !== undefined && !isIsoDate(date)) {
    throw invalidQuery('date 必须是有效的 YYYY-MM-DD 日期', 'date', date);
  }

  const from = query.from;
  if (from !== undefined && !isIsoDate(from)) {
    throw invalidQuery('from 必须是有效的 YYYY-MM-DD 日期', 'from', from);
  }
  const to = query.to;
  if (to !== undefined && !isIsoDate(to)) {
    throw invalidQuery('to 必须是有效的 YYYY-MM-DD 日期', 'to', to);
  }
  if (from !== undefined && to !== undefined && from > to) {
    throw invalidQuery('from 不能晚于 to', 'from', from);
  }

  const status = query.status;
  if (status !== undefined && !VALID_STATUSES.has(status)) {
    throw invalidQuery('status 必须是 published 或 planned', 'status', status);
  }

  const entries = digest.entries.filter((entry) => {
    if (project !== null && entry.project !== project) return false;
    if (date !== undefined && entry.date !== date) return false;
    if (from !== undefined && entry.date < from) return false;
    if (to !== undefined && entry.date > to) return false;
    if (status !== undefined && entry.status !== status) return false;
    return true;
  });

  return deepFreeze({
    project,
    date: date ?? null,
    from: from ?? null,
    to: to ?? null,
    status: status ?? null,
    entries,
    counts: {
      total: entries.length,
      published: entries.filter((entry) => entry.status === 'published').length,
      planned: entries.filter((entry) => entry.status === 'planned').length,
    },
  });
}

module.exports = {
  ReleaseDigestValidationError,
  browseReleaseDigest,
  buildReleaseDigest,
  createReleaseDigest: buildReleaseDigest,
  isIsoDate,
  queryReleaseDigest: browseReleaseDigest,
  validateReleaseEntries,
};
