import { useEffect, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import { listDepartments } from "@store/slices/department.slice";
import { fetchSiteTeam } from "@store/slices/site.slice";
import { listLabourContractors } from "@store/slices/labour.slice";
import { extractList } from "@utils/api.utils";

const OFFSET_PRESETS = [60, 30, 15, 10, 5];

export function ReminderOffsetsSelector({ value = [15], onChange }) {
  const toggleOffset = (mins) => {
    const next = value.includes(mins)
      ? value.filter((m) => m !== mins)
      : [...value, mins].sort((a, b) => b - a);
    onChange?.(next.length > 0 ? next : [mins]);
  };

  return (
    <div>
      <p className="mb-1.5 text-xs font-medium text-slate-700 dark:text-slate-200">
        Remind Before Start <span className="text-rose-500">*</span>
      </p>
      <div className="flex flex-wrap gap-2">
        {OFFSET_PRESETS.map((mins) => {
          const active = value.includes(mins);
          return (
            <button
              key={mins}
              type="button"
              onClick={() => toggleOffset(mins)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold tabular-nums transition-colors ${
                active
                  ? "border-indigo-600 bg-indigo-600 text-white"
                  : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              }`}
            >
              {mins} min
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function TvtAudienceSelector({ siteId, value, onChange }) {
  const dispatch = useDispatch();
  const { departmentsData } = useSelector((state) => state.department);
  const { siteTeam, isLoadingSiteTeam } = useSelector((state) => state.site);
  const { contractors } = useSelector((state) => state.labour);

  const departments = useMemo(
    () => extractList(departmentsData),
    [departmentsData],
  );

  useEffect(() => {
    if (departments.length === 0) dispatch(listDepartments());
    if (contractors.length === 0) dispatch(listLabourContractors({ limit: 100 }));
  }, [dispatch, departments.length, contractors.length]);

  useEffect(() => {
    if (siteId) {
      dispatch(fetchSiteTeam({ siteId, params: { status: "ACTIVE" } }));
    }
  }, [dispatch, siteId]);

  const siteDepartments = useMemo(
    () =>
      departments.filter(
        (d) =>
          d.status === "ACTIVE" &&
          (!siteId || d.siteId === siteId || d.scopeId === siteId),
      ),
    [departments, siteId],
  );

  const siteContractors = useMemo(
    () =>
      contractors.filter(
        (c) =>
          c.status === "ACTIVE" &&
          (!siteId ||
            !Array.isArray(c.siteIds) ||
            c.siteIds.length === 0 ||
            c.siteIds.includes(siteId)),
      ),
    [contractors, siteId],
  );

  const audience = value || {
    allSiteWorkforce: true,
    departmentIds: [],
    employeeIds: [],
    contractorIds: [],
  };

  const toggleId = (field, id) => {
    const cur = Array.isArray(audience[field]) ? audience[field] : [];
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
    onChange?.({
      ...audience,
      [field]: next,
    });
  };

  return (
    <div className="space-y-3 rounded-xl border border-slate-200/80 p-3.5 dark:border-slate-700/60">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
          Who Should Attend
        </p>
        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200">
          <input
            type="checkbox"
            checked={Boolean(audience.allSiteWorkforce)}
            onChange={(e) =>
              onChange?.({
                ...audience,
                allSiteWorkforce: e.target.checked,
              })
            }
            className="h-4 w-4 rounded border-slate-300 text-indigo-600"
          />
          <span>All Site Workforce</span>
        </label>
      </div>

      {!audience.allSiteWorkforce && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {/* Departments */}
          <div>
            <p className="mb-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Departments ({audience.departmentIds?.length || 0})
            </p>
            <div className="max-h-32 overflow-y-auto divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-slate-700/60 dark:border-slate-700/60">
              {siteDepartments.length === 0 ? (
                <p className="p-2 text-[11px] text-slate-400">None</p>
              ) : (
                siteDepartments.map((d) => (
                  <label
                    key={d.id}
                    className="flex cursor-pointer items-center gap-2 px-2.5 py-1.5 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  >
                    <input
                      type="checkbox"
                      checked={(audience.departmentIds || []).includes(d.id)}
                      onChange={() => toggleId("departmentIds", d.id)}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600"
                    />
                    <span className="truncate">{d.name}</span>
                  </label>
                ))
              )}
            </div>
          </div>

          {/* Contractors */}
          <div>
            <p className="mb-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Contractors ({audience.contractorIds?.length || 0})
            </p>
            <div className="max-h-32 overflow-y-auto divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-slate-700/60 dark:border-slate-700/60">
              {siteContractors.length === 0 ? (
                <p className="p-2 text-[11px] text-slate-400">None</p>
              ) : (
                siteContractors.map((c) => (
                  <label
                    key={c.id}
                    className="flex cursor-pointer items-center gap-2 px-2.5 py-1.5 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  >
                    <input
                      type="checkbox"
                      checked={(audience.contractorIds || []).includes(c.id)}
                      onChange={() => toggleId("contractorIds", c.id)}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600"
                    />
                    <span className="truncate">{c.name}</span>
                  </label>
                ))
              )}
            </div>
          </div>

          {/* Employees */}
          <div>
            <p className="mb-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Specific Workers ({audience.employeeIds?.length || 0})
            </p>
            <div className="max-h-32 overflow-y-auto divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-slate-700/60 dark:border-slate-700/60">
              {isLoadingSiteTeam ? (
                <p className="p-2 text-[11px] text-slate-400">Loading...</p>
              ) : siteTeam.length === 0 ? (
                <p className="p-2 text-[11px] text-slate-400">None</p>
              ) : (
                siteTeam.map((e) => (
                  <label
                    key={e.id}
                    className="flex cursor-pointer items-center gap-2 px-2.5 py-1.5 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  >
                    <input
                      type="checkbox"
                      checked={(audience.employeeIds || []).includes(e.id)}
                      onChange={() => toggleId("employeeIds", e.id)}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600"
                    />
                    <span className="truncate">{e.displayName}</span>
                  </label>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
