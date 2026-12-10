export const recordKey = 'money-finance-sample-v1';
let cached = {};

function read() {
  try {
    const stored = localStorage.getItem(recordKey);
    if (stored !== null) {
      const value = JSON.parse(stored);
      if (value && typeof value === 'object' && !Array.isArray(value)) cached = value;
    }
  } catch { /* Keep this session usable when storage is unavailable. */ }
  return cached;
}

function update(patch) {
  cached = {...read(), ...patch};
  try { localStorage.setItem(recordKey, JSON.stringify(cached)); } catch { /* session-only */ }
}

export function practiceRecord(id) {
  const old = read(), recent = old.practiceByUnit?.[id] || {};
  return {first:old[id+'FirstChoice'] || null, viewed:Boolean(old[id+'AnswerViewed']), ...recent};
}

export function recordPractice(id, choice) {
  const old = read(), record = practiceRecord(id);
  const first = record.first || choice;
  const independent = record.first ? (record.independent ?? null) : !record.viewed;
  const next = {...record, first, last:choice, independent};
  update({[id+'FirstChoice']:first, practiceByUnit:{...old.practiceByUnit,[id]:next}});
  return next;
}

export function recordAnswerView(id) {
  const old = read();
  update({[id+'AnswerViewed']:true, practiceByUnit:{...old.practiceByUnit,[id]:{...practiceRecord(id),viewed:true}}});
}

export function readLesson(id) { return read().lessonsByUnit?.[id] || {}; }
export function lastUnit() { return read().lastMoneyUnit; }
export function visitUnit(id) { if (lastUnit() !== id) update({lastMoneyUnit:id}); }
export function recordStep(id, step, choice) {
  const old = read(), record = readLesson(id), patch = {step};
  const extra = {};
  if (choice) {
    const prior = record.choices?.[step];
    patch.choices = {...record.choices,[step]:{first:prior?.first || choice,last:choice}};
    extra.lessonFirstChoice = old.lessonFirstChoice || choice;
    extra.lessonLastStep = step;
  }
  update({...extra,lessonsByUnit:{...old.lessonsByUnit,[id]:{...record,...patch}}});
}
