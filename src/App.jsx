import React, { useState, useEffect, useCallback } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import {
  Plus,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Check,
  X,
  Pencil,
  Dumbbell,
  TrendingUp,
  Calendar,
  ClipboardList,
  BarChart3,
} from "lucide-react";

const STORAGE_CONFIG = "gym-config-v1";
const STORAGE_LOGS = "gym-logs-v1";
const UNIT = "kg";

const uid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

const todayStr = () => {
  const d = new Date();
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
};
const parseDate = (s) => new Date(s + "T00:00:00");
const fmtShort = (s) =>
  parseDate(s).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
const fmtLong = (s) =>
  parseDate(s).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
const daysAgo = (s) => {
  const diff = Math.round((parseDate(todayStr()) - parseDate(s)) / 86400000);
  if (diff <= 0) return "Today";
  if (diff === 1) return "Yesterday";
  return `${diff} days ago`;
};
const num = (v) => {
  const n = parseFloat(v);
  return isNaN(n) ? 0 : n;
};

function makeSeed() {
  const c = (name) => ({ id: uid(), name });
  const push = c("Push"),
    pull = c("Pull"),
    legs = c("Legs");
  const e = (categoryId, name, type) => ({ id: uid(), categoryId, name, type });
  const exercises = [
    e(push.id, "Push-ups", "bodyweight"),
    e(push.id, "Incline Bench Press", "weighted"),
    e(push.id, "Shoulder Press", "weighted"),
    e(push.id, "Tricep Pushdown", "weighted"),
    e(pull.id, "Pull-ups", "bodyweight"),
    e(pull.id, "Deadlift", "weighted"),
    e(pull.id, "Barbell Row", "weighted"),
    e(pull.id, "Bicep Curl", "weighted"),
    e(legs.id, "Squat", "weighted"),
    e(legs.id, "Leg Press", "weighted"),
    e(legs.id, "Lunges", "weighted"),
    e(legs.id, "Calf Raise", "weighted"),
  ];
  return { categories: [push, pull, legs], exercises };
}

const setsSummary = (sets, type) => {
  if (!sets || sets.length === 0) return "—";
  if (type === "weighted")
    return sets
      .map((s) => (s.weight ? `${s.weight}${UNIT}×${s.reps}` : `${s.reps}`))
      .join(", ");
  return sets.map((s) => `${s.reps}`).join(", ");
};

const FONTS = `
@import url('https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700;12..96,800&family=Hanken+Grotesk:wght@400;500;600;700&display=swap');
.gym-root{font-family:'Hanken Grotesk',ui-sans-serif,system-ui,sans-serif;}
.font-display{font-family:'Bricolage Grotesque','Hanken Grotesk',ui-sans-serif,sans-serif;letter-spacing:-0.02em;}
`;

/* ---------- small building blocks (module-level so state is preserved) ---------- */

function AddRow({ placeholder, withType, onAdd, onCancel }) {
  const [name, setName] = useState("");
  const [type, setType] = useState("weighted");
  const submit = () => {
    const n = name.trim();
    if (!n) return;
    onAdd(n, type);
    setName("");
    setType("weighted");
  };
  return (
    <div className="rounded-xl bg-zinc-800 p-3 space-y-3">
      <input
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") submit();
          if (e.key === "Escape") onCancel();
        }}
        placeholder={placeholder}
        className="w-full h-11 rounded-lg bg-zinc-900 px-3 text-base text-white outline-none focus:ring-2 focus:ring-lime-400"
      />
      {withType && (
        <div className="flex gap-2">
          {[
            ["weighted", "Weight + reps"],
            ["bodyweight", "Reps only"],
          ].map(([k, l]) => (
            <button
              key={k}
              onClick={() => setType(k)}
              className={`flex-1 h-10 rounded-lg text-sm font-semibold ${type === k ? "bg-lime-300 text-black" : "bg-zinc-900 text-zinc-400"}`}
            >
              {l}
            </button>
          ))}
        </div>
      )}
      <div className="flex gap-2">
        <button
          onClick={submit}
          className="flex-1 h-10 rounded-lg bg-lime-300 text-black font-semibold text-sm"
        >
          Add
        </button>
        <button
          onClick={onCancel}
          className="px-4 h-10 rounded-lg bg-zinc-700 text-zinc-200 text-sm"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

function RenameRow({ value, onSave, onCancel }) {
  const [name, setName] = useState(value);
  const submit = () => {
    const n = name.trim();
    if (n) onSave(n);
  };
  return (
    <div className="flex items-center gap-2">
      <input
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") submit();
          if (e.key === "Escape") onCancel();
        }}
        className="flex-1 h-11 rounded-lg bg-zinc-900 px-3 text-base text-white outline-none focus:ring-2 focus:ring-lime-400"
      />
      <button
        onClick={submit}
        className="w-11 h-11 rounded-lg bg-lime-300 text-black flex items-center justify-center"
      >
        <Check className="w-4 h-4" />
      </button>
      <button
        onClick={onCancel}
        className="w-11 h-11 rounded-lg bg-zinc-700 text-zinc-200 flex items-center justify-center"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

function LogEditor({ exercise, logs, onSave }) {
  const today = todayStr();
  const exSessions = logs
    .filter((l) => l.exerciseId === exercise.id)
    .sort((a, b) => (a.date < b.date ? 1 : -1));
  const todays = exSessions.find((s) => s.date === today);
  const prev = exSessions.find((s) => s.date !== today);
  const weighted = exercise.type === "weighted";

  const initSets = () => {
    const src = todays ? todays.sets : prev ? prev.sets : null;
    if (src && src.length)
      return src.map((s) => ({
        weight: s.weight != null ? String(s.weight) : "",
        reps: s.reps != null ? String(s.reps) : "",
      }));
    return [{ weight: "", reps: "" }];
  };

  const [sets, setSets] = useState(initSets);
  const [saved, setSaved] = useState(false);

  const update = (i, field, val) => {
    setSaved(false);
    setSets((p) => p.map((s, idx) => (idx === i ? { ...s, [field]: val } : s)));
  };
  const addSet = () => {
    setSaved(false);
    setSets((p) => {
      const last = p[p.length - 1] || { weight: "", reps: "" };
      return [...p, { weight: last.weight, reps: "" }];
    });
  };
  const removeSet = (i) => {
    setSaved(false);
    setSets((p) => (p.length === 1 ? p : p.filter((_, idx) => idx !== i)));
  };
  const handleSave = () => {
    const clean = sets
      .filter((s) => s.reps !== "" && num(s.reps) > 0)
      .map((s) =>
        weighted
          ? { weight: num(s.weight), reps: Math.round(num(s.reps)) }
          : { reps: Math.round(num(s.reps)) },
      );
    if (clean.length === 0) return;
    onSave(exercise.id, today, clean);
    setSaved(true);
  };

  return (
    <div className="space-y-4">
      {prev && (
        <div className="rounded-xl bg-zinc-800 px-4 py-3 text-sm flex items-center gap-2">
          <Calendar className="w-4 h-4 text-zinc-500 shrink-0" />
          <span className="text-zinc-500">Last ({daysAgo(prev.date)}):</span>
          <span className="font-semibold text-zinc-100 tabular-nums">
            {setsSummary(prev.sets, exercise.type)}
          </span>
        </div>
      )}

      <div className="space-y-2">
        {sets.map((s, i) => (
          <div key={i} className="flex items-center gap-2">
            <div className="w-9 h-11 shrink-0 rounded-lg bg-zinc-800 flex items-center justify-center text-sm font-bold text-zinc-400 tabular-nums">
              {i + 1}
            </div>
            {weighted && (
              <>
                <div className="flex-1 relative">
                  <input
                    inputMode="decimal"
                    value={s.weight}
                    onChange={(e) =>
                      update(
                        i,
                        "weight",
                        e.target.value.replace(/[^0-9.]/g, ""),
                      )
                    }
                    placeholder="0"
                    className="w-full h-11 rounded-lg bg-zinc-800 px-3 pr-9 text-base text-white tabular-nums outline-none focus:ring-2 focus:ring-lime-400"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-zinc-500">
                    {UNIT}
                  </span>
                </div>
                <span className="text-zinc-600 font-semibold">×</span>
              </>
            )}
            <div className="flex-1 relative">
              <input
                inputMode="numeric"
                value={s.reps}
                onChange={(e) =>
                  update(i, "reps", e.target.value.replace(/[^0-9]/g, ""))
                }
                placeholder="reps"
                className="w-full h-11 rounded-lg bg-zinc-800 px-3 pr-12 text-base text-white tabular-nums outline-none focus:ring-2 focus:ring-lime-400"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-zinc-500">
                reps
              </span>
            </div>
            <button
              onClick={() => removeSet(i)}
              disabled={sets.length === 1}
              className="w-9 h-11 shrink-0 rounded-lg text-zinc-600 hover:text-red-400 hover:bg-zinc-800 flex items-center justify-center disabled:opacity-30"
              aria-label="Remove set"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>

      <button
        onClick={addSet}
        className="w-full h-11 rounded-lg border border-dashed border-zinc-700 text-zinc-400 hover:text-white hover:border-zinc-500 flex items-center justify-center gap-2 text-sm font-semibold"
      >
        <Plus className="w-4 h-4" /> Add set
      </button>

      <button
        onClick={handleSave}
        className={`w-full h-12 rounded-xl font-bold flex items-center justify-center gap-2 ${saved ? "bg-lime-400 text-black" : "bg-lime-300 text-black hover:bg-lime-200"}`}
      >
        {saved ? (
          <>
            <Check className="w-5 h-5" /> Saved for today
          </>
        ) : (
          <>Save workout</>
        )}
      </button>
    </div>
  );
}

function SessionRow({ session, type, onDelete }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="rounded-xl bg-zinc-800 px-4 py-3 flex items-center justify-between gap-3">
      <div className="min-w-0">
        <div className="text-sm font-semibold text-white truncate tabular-nums">
          {setsSummary(session.sets, type)}
        </div>
        <div className="text-xs text-zinc-500 mt-0.5">
          {fmtLong(session.date)} · {daysAgo(session.date)}
        </div>
      </div>
      {confirm ? (
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={onDelete}
            className="px-2 h-8 rounded-lg bg-red-500 text-white text-xs font-semibold"
          >
            Delete
          </button>
          <button
            onClick={() => setConfirm(false)}
            className="px-2 h-8 rounded-lg bg-zinc-700 text-zinc-200 text-xs"
          >
            Cancel
          </button>
        </div>
      ) : (
        <button
          onClick={() => setConfirm(true)}
          className="text-zinc-600 hover:text-red-400 shrink-0"
          aria-label="Delete session"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

function HistoryView({ exercise, logs, onDeleteSession }) {
  const weighted = exercise.type === "weighted";
  const [metric, setMetric] = useState(weighted ? "top" : "best");

  const sessionsAsc = logs
    .filter((l) => l.exerciseId === exercise.id)
    .sort((a, b) => (a.date < b.date ? -1 : 1));
  const sessionsDesc = [...sessionsAsc].reverse();

  const metricValue = (sets) => {
    if (weighted)
      return metric === "top"
        ? Math.max(0, ...sets.map((s) => s.weight || 0))
        : sets.reduce((t, s) => t + (s.weight || 0) * (s.reps || 0), 0);
    return metric === "best"
      ? Math.max(0, ...sets.map((s) => s.reps || 0))
      : sets.reduce((t, s) => t + (s.reps || 0), 0);
  };

  const chartData = sessionsAsc.map((s) => ({
    date: fmtShort(s.date),
    value: metricValue(s.sets),
  }));
  const values = sessionsAsc.map((s) => metricValue(s.sets));
  const best = values.length ? Math.max(...values) : 0;
  const latest = values.length ? values[values.length - 1] : 0;
  const suffix = weighted && metric === "top" ? UNIT : "";

  const metricLabel = weighted
    ? metric === "top"
      ? `Top set (${UNIT})`
      : `Total volume (${UNIT})`
    : metric === "best"
      ? "Best set (reps)"
      : "Total reps";
  const toggles = weighted
    ? [
        ["top", "Top set"],
        ["volume", "Volume"],
      ]
    : [
        ["best", "Best set"],
        ["total", "Total reps"],
      ];

  if (sessionsAsc.length === 0)
    return (
      <div className="text-center py-16 text-zinc-500">
        <BarChart3 className="w-10 h-10 mx-auto mb-3 opacity-40" />
        <p className="text-sm">No sessions logged yet.</p>
        <p className="text-xs mt-1">
          Log a workout and your progress appears here.
        </p>
      </div>
    );

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {toggles.map(([k, l]) => (
          <button
            key={k}
            onClick={() => setMetric(k)}
            className={`flex-1 h-9 rounded-lg text-sm font-semibold ${metric === k ? "bg-lime-300 text-black" : "bg-zinc-800 text-zinc-400"}`}
          >
            {l}
          </button>
        ))}
      </div>

      <div className="flex gap-3">
        <div className="flex-1 rounded-xl bg-zinc-800 px-4 py-3">
          <div className="text-xs text-zinc-500">Best</div>
          <div className="text-lg font-bold text-white tabular-nums font-display">
            {best}
            {suffix}
          </div>
        </div>
        <div className="flex-1 rounded-xl bg-zinc-800 px-4 py-3">
          <div className="text-xs text-zinc-500">Latest</div>
          <div className="text-lg font-bold text-white tabular-nums font-display">
            {latest}
            {suffix}
          </div>
        </div>
        <div className="flex-1 rounded-xl bg-zinc-800 px-4 py-3">
          <div className="text-xs text-zinc-500">Sessions</div>
          <div className="text-lg font-bold text-white tabular-nums font-display">
            {sessionsAsc.length}
          </div>
        </div>
      </div>

      <div className="rounded-xl bg-zinc-900 p-3 border border-zinc-800">
        <div className="text-xs text-zinc-500 mb-2 px-1">{metricLabel}</div>
        <div className="h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={chartData}
              margin={{ top: 5, right: 12, left: -18, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#27272a"
                vertical={false}
              />
              <XAxis
                dataKey="date"
                tick={{ fill: "#a1a1aa", fontSize: 11 }}
                tickLine={false}
                axisLine={{ stroke: "#27272a" }}
              />
              <YAxis
                tick={{ fill: "#a1a1aa", fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                width={38}
                allowDecimals={false}
              />
              <Tooltip
                contentStyle={{
                  background: "#18181b",
                  border: "1px solid #3f3f46",
                  borderRadius: 10,
                  color: "#fff",
                  fontSize: 13,
                }}
                labelStyle={{ color: "#a1a1aa" }}
                cursor={{ stroke: "#3f3f46" }}
              />
              <Line
                type="monotone"
                dataKey="value"
                stroke="#a3e635"
                strokeWidth={2.5}
                dot={{ r: 3, fill: "#a3e635" }}
                activeDot={{ r: 5 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="space-y-2">
        <div className="text-xs font-semibold text-zinc-500 px-1 uppercase tracking-wide">
          History
        </div>
        {sessionsDesc.map((s) => (
          <SessionRow
            key={s.id}
            session={s}
            type={exercise.type}
            onDelete={() => onDeleteSession(s.id)}
          />
        ))}
      </div>
    </div>
  );
}

/* ----------------------------- app ----------------------------- */

export default function App() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [config, setConfig] = useState({ categories: [], exercises: [] });
  const [logs, setLogs] = useState([]);

  const [view, setView] = useState("home"); // home | category | exercise
  const [catId, setCatId] = useState(null);
  const [exId, setExId] = useState(null);
  const [tab, setTab] = useState("log"); // log | history

  const [editMode, setEditMode] = useState(false);
  const [adding, setAdding] = useState(false);
  const [renaming, setRenaming] = useState(null);
  const [confirmDel, setConfirmDel] = useState(null);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    try {
      let cfg = localStorage.getItem(STORAGE_CONFIG);

      if (cfg) {
        cfg = JSON.parse(cfg);
      }

      if (!cfg || !cfg.categories) {
        cfg = makeSeed();
        localStorage.setItem(STORAGE_CONFIG, JSON.stringify(cfg));
      }

      setConfig(cfg);

      let lg = localStorage.getItem(STORAGE_LOGS);

      if (lg) {
        lg = JSON.parse(lg);
      } else {
        lg = [];
      }

      setLogs(Array.isArray(lg) ? lg : []);
    } catch (e) {
      setError("Couldn't load your data.");
    } finally {
      setLoading(false);
    }
  }, []);

  const persistConfig = useCallback((next) => {
    setConfig(next);

    try {
      localStorage.setItem(STORAGE_CONFIG, JSON.stringify(next));
    } catch (e) {
      setError("Couldn't save changes.");
    }
  }, []);

  const category = config.categories.find((c) => c.id === catId) || null;
  const exercise = config.exercises.find((e) => e.id === exId) || null;
  const catExercises = config.exercises.filter((e) => e.categoryId === catId);

  const lastTrained = (categoryId) => {
    const ids = config.exercises
      .filter((e) => e.categoryId === categoryId)
      .map((e) => e.id);
    const ds = logs
      .filter((l) => ids.includes(l.exerciseId))
      .map((l) => l.date)
      .sort();
    return ds.length ? ds[ds.length - 1] : null;
  };
  const lastForExercise = (id) => {
    const s = logs
      .filter((l) => l.exerciseId === id)
      .sort((a, b) => (a.date < b.date ? 1 : -1));
    return s[0] || null;
  };

  const addCategory = (name) => {
    persistConfig({
      ...config,
      categories: [...config.categories, { id: uid(), name }],
    });
    setAdding(false);
  };
  const renameCategory = (id, name) => {
    persistConfig({
      ...config,
      categories: config.categories.map((c) =>
        c.id === id ? { ...c, name } : c,
      ),
    });
    setRenaming(null);
  };
  const deleteCategory = (id) => {
    const ids = config.exercises
      .filter((e) => e.categoryId === id)
      .map((e) => e.id);
    persistConfig({
      ...config,
      categories: config.categories.filter((c) => c.id !== id),
      exercises: config.exercises.filter((e) => e.categoryId !== id),
    });
    persistLogs(logs.filter((l) => !ids.includes(l.exerciseId)));
    setConfirmDel(null);
  };
  const addExercise = (name, type) => {
    persistConfig({
      ...config,
      exercises: [
        ...config.exercises,
        { id: uid(), categoryId: catId, name, type },
      ],
    });
    setAdding(false);
  };
  const renameExercise = (id, name) => {
    persistConfig({
      ...config,
      exercises: config.exercises.map((e) =>
        e.id === id ? { ...e, name } : e,
      ),
    });
    setRenaming(null);
  };
  const deleteExercise = (id) => {
    persistConfig({
      ...config,
      exercises: config.exercises.filter((e) => e.id !== id),
    });
    persistLogs(logs.filter((l) => l.exerciseId !== id));
    setConfirmDel(null);
  };
  const saveLog = (exerciseId, date, sets) => {
    const existing = logs.find(
      (l) => l.exerciseId === exerciseId && l.date === date,
    );
    const others = logs.filter(
      (l) => !(l.exerciseId === exerciseId && l.date === date),
    );
    persistLogs([
      ...others,
      { id: existing ? existing.id : uid(), exerciseId, date, sets },
    ]);
  };
  const deleteSession = (id) => persistLogs(logs.filter((l) => l.id !== id));

  const resetTransient = () => {
    setEditMode(false);
    setAdding(false);
    setRenaming(null);
    setConfirmDel(null);
  };
  const goHome = () => {
    resetTransient();
    setView("home");
    setCatId(null);
    setExId(null);
  };
  const openCategory = (id) => {
    resetTransient();
    setCatId(id);
    setView("category");
  };
  const openExercise = (id) => {
    setExId(id);
    setTab("log");
    setView("exercise");
  };
  const backToCategory = () => {
    setExId(null);
    setView("category");
  };

  const resetAll = async () => {
    if (!confirmReset) {
      setConfirmReset(true);
      setTimeout(() => setConfirmReset(false), 3000);
      return;
    }
    const seed = makeSeed();
    await persistConfig(seed);
    await persistLogs([]);
    setConfirmReset(false);
    goHome();
  };

  const toggleEdit = () => {
    setEditMode((v) => !v);
    setRenaming(null);
    setConfirmDel(null);
  };

  if (loading)
    return (
      <div className="gym-root min-h-screen bg-zinc-950 flex items-center justify-center">
        <style>{FONTS}</style>
        <div className="flex flex-col items-center gap-3 text-zinc-500">
          <Dumbbell className="w-8 h-8 animate-pulse text-lime-300" />
          <span className="text-sm">Loading your workouts…</span>
        </div>
      </div>
    );

  return (
    <div
      className="gym-root min-h-screen bg-zinc-950 text-zinc-100"
      style={{
        backgroundImage:
          "radial-gradient(60rem 30rem at 50% -10%, rgba(163,230,53,0.06), transparent)",
      }}
    >
      <style>{FONTS}</style>
      <div className="max-w-md mx-auto px-4 py-5 pb-24">
        {error && (
          <div className="mb-4 rounded-xl bg-red-950 border border-red-800 px-4 py-3 text-sm text-red-200 flex items-center justify-between gap-3">
            <span>{error}</span>
            <button onClick={() => setError(null)} aria-label="Dismiss">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* ---------------- HOME ---------------- */}
        {view === "home" && (
          <>
            <div className="flex items-end justify-between mb-5">
              <div>
                <h1 className="text-3xl font-extrabold tracking-tight font-display">
                  My Workouts
                </h1>
                <p className="text-sm text-zinc-500 mt-0.5">
                  {config.categories.length} categories · tap one to train
                </p>
              </div>
              <button
                onClick={toggleEdit}
                className={`px-3 h-9 rounded-lg text-sm font-semibold ${editMode ? "bg-lime-300 text-black" : "bg-zinc-800 text-zinc-300"}`}
              >
                {editMode ? "Done" : "Edit"}
              </button>
            </div>

            <div className="space-y-3">
              {config.categories.map((c) => {
                if (renaming === c.id)
                  return (
                    <RenameRow
                      key={c.id}
                      value={c.name}
                      onSave={(n) => renameCategory(c.id, n)}
                      onCancel={() => setRenaming(null)}
                    />
                  );
                const lt = lastTrained(c.id);
                const count = config.exercises.filter(
                  (e) => e.categoryId === c.id,
                ).length;
                return (
                  <div key={c.id} className="flex items-center gap-2">
                    <button
                      onClick={() => (editMode ? null : openCategory(c.id))}
                      className="flex-1 text-left rounded-2xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 px-5 py-4 flex items-center justify-between"
                    >
                      <div>
                        <div className="text-lg font-bold font-display">
                          {c.name}
                        </div>
                        <div className="text-xs text-zinc-500 mt-0.5">
                          {count} exercise{count !== 1 ? "s" : ""}
                          {lt
                            ? ` · last: ${daysAgo(lt)}`
                            : " · not trained yet"}
                        </div>
                      </div>
                      {!editMode && (
                        <ChevronRight className="w-5 h-5 text-zinc-600" />
                      )}
                    </button>
                    {editMode && (
                      <>
                        <button
                          onClick={() => setRenaming(c.id)}
                          className="w-11 h-11 rounded-xl bg-zinc-800 text-zinc-300 flex items-center justify-center"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        {confirmDel === c.id ? (
                          <button
                            onClick={() => deleteCategory(c.id)}
                            className="px-3 h-11 rounded-xl bg-red-500 text-white text-xs font-bold"
                          >
                            Sure?
                          </button>
                        ) : (
                          <button
                            onClick={() => setConfirmDel(c.id)}
                            className="w-11 h-11 rounded-xl bg-zinc-800 text-zinc-400 hover:text-red-400 flex items-center justify-center"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-4">
              {adding ? (
                <AddRow
                  placeholder="Category name (e.g. Upper Body)"
                  onAdd={(n) => addCategory(n)}
                  onCancel={() => setAdding(false)}
                />
              ) : (
                <button
                  onClick={() => {
                    setAdding(true);
                    setEditMode(false);
                  }}
                  className="w-full h-12 rounded-xl border border-dashed border-zinc-700 text-zinc-400 hover:text-white hover:border-zinc-500 flex items-center justify-center gap-2 font-semibold"
                >
                  <Plus className="w-5 h-5" /> Add category
                </button>
              )}
            </div>

            {editMode && (
              <button
                onClick={resetAll}
                className="mt-8 w-full h-10 rounded-lg text-xs text-zinc-600 hover:text-red-400"
              >
                {confirmReset
                  ? "Tap again to erase ALL data"
                  : "Reset everything"}
              </button>
            )}
          </>
        )}

        {/* ---------------- CATEGORY ---------------- */}
        {view === "category" && category && (
          <>
            <div className="flex items-center gap-3 mb-5">
              <button
                onClick={goHome}
                className="w-9 h-9 rounded-lg bg-zinc-800 text-zinc-300 flex items-center justify-center shrink-0"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <div className="flex-1 min-w-0">
                <h1 className="text-2xl font-extrabold tracking-tight font-display truncate">
                  {category.name}
                </h1>
                <p className="text-sm text-zinc-500">
                  {catExercises.length} exercise
                  {catExercises.length !== 1 ? "s" : ""}
                </p>
              </div>
              <button
                onClick={toggleEdit}
                className={`px-3 h-9 rounded-lg text-sm font-semibold shrink-0 ${editMode ? "bg-lime-300 text-black" : "bg-zinc-800 text-zinc-300"}`}
              >
                {editMode ? "Done" : "Edit"}
              </button>
            </div>

            <div className="space-y-3">
              {catExercises.length === 0 && !adding && (
                <div className="text-center py-10 text-zinc-500 text-sm">
                  No exercises yet — add your first one below.
                </div>
              )}
              {catExercises.map((ex) => {
                if (renaming === ex.id)
                  return (
                    <RenameRow
                      key={ex.id}
                      value={ex.name}
                      onSave={(n) => renameExercise(ex.id, n)}
                      onCancel={() => setRenaming(null)}
                    />
                  );
                const last = lastForExercise(ex.id);
                return (
                  <div key={ex.id} className="flex items-center gap-2">
                    <button
                      onClick={() => (editMode ? null : openExercise(ex.id))}
                      className="flex-1 text-left rounded-2xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 px-5 py-4 flex items-center justify-between"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-base font-bold truncate font-display">
                            {ex.name}
                          </span>
                          <span className="text-xs uppercase tracking-wide px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-500 shrink-0">
                            {ex.type === "weighted" ? "Weighted" : "Reps"}
                          </span>
                        </div>
                        <div className="text-xs text-zinc-500 mt-1 truncate tabular-nums">
                          {last
                            ? `Last: ${setsSummary(last.sets, ex.type)} · ${daysAgo(last.date)}`
                            : "No sessions yet"}
                        </div>
                      </div>
                      {!editMode && (
                        <ChevronRight className="w-5 h-5 text-zinc-600 shrink-0" />
                      )}
                    </button>
                    {editMode && (
                      <>
                        <button
                          onClick={() => setRenaming(ex.id)}
                          className="w-11 h-11 rounded-xl bg-zinc-800 text-zinc-300 flex items-center justify-center"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        {confirmDel === ex.id ? (
                          <button
                            onClick={() => deleteExercise(ex.id)}
                            className="px-3 h-11 rounded-xl bg-red-500 text-white text-xs font-bold"
                          >
                            Sure?
                          </button>
                        ) : (
                          <button
                            onClick={() => setConfirmDel(ex.id)}
                            className="w-11 h-11 rounded-xl bg-zinc-800 text-zinc-400 hover:text-red-400 flex items-center justify-center"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-4">
              {adding ? (
                <AddRow
                  placeholder="Exercise name (e.g. Lat Pulldown)"
                  withType
                  onAdd={(n, t) => addExercise(n, t)}
                  onCancel={() => setAdding(false)}
                />
              ) : (
                <button
                  onClick={() => {
                    setAdding(true);
                    setEditMode(false);
                  }}
                  className="w-full h-12 rounded-xl border border-dashed border-zinc-700 text-zinc-400 hover:text-white hover:border-zinc-500 flex items-center justify-center gap-2 font-semibold"
                >
                  <Plus className="w-5 h-5" /> Add exercise
                </button>
              )}
            </div>
          </>
        )}

        {/* ---------------- EXERCISE ---------------- */}
        {view === "exercise" && exercise && (
          <>
            <div className="flex items-center gap-3 mb-4">
              <button
                onClick={backToCategory}
                className="w-9 h-9 rounded-lg bg-zinc-800 text-zinc-300 flex items-center justify-center shrink-0"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <div className="flex-1 min-w-0">
                <h1 className="text-xl font-extrabold tracking-tight font-display truncate">
                  {exercise.name}
                </h1>
                <p className="text-sm text-zinc-500 truncate">
                  {category ? category.name : ""} ·{" "}
                  {exercise.type === "weighted" ? "Weight + reps" : "Reps only"}
                </p>
              </div>
            </div>

            <div className="flex gap-2 mb-5 p-1 rounded-xl bg-zinc-900 border border-zinc-800">
              <button
                onClick={() => setTab("log")}
                className={`flex-1 h-10 rounded-lg text-sm font-bold flex items-center justify-center gap-2 ${tab === "log" ? "bg-zinc-800 text-white" : "text-zinc-500"}`}
              >
                <ClipboardList className="w-4 h-4" /> Log
              </button>
              <button
                onClick={() => setTab("history")}
                className={`flex-1 h-10 rounded-lg text-sm font-bold flex items-center justify-center gap-2 ${tab === "history" ? "bg-zinc-800 text-white" : "text-zinc-500"}`}
              >
                <TrendingUp className="w-4 h-4" /> Progress
              </button>
            </div>

            {tab === "log" ? (
              <div>
                <div className="flex items-center gap-2 mb-4 text-sm text-zinc-400">
                  <Calendar className="w-4 h-4 text-lime-300" />
                  <span>Today · {fmtLong(todayStr())}</span>
                </div>
                <LogEditor
                  key={exercise.id}
                  exercise={exercise}
                  logs={logs}
                  onSave={saveLog}
                />
              </div>
            ) : (
              <HistoryView
                key={exercise.id}
                exercise={exercise}
                logs={logs}
                onDeleteSession={deleteSession}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
}
