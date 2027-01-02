import { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useFormik } from "formik";
import * as Yup from "yup";
import ModalBasic from "@components/ui/ModalBasic";
import { InputField } from "@components/fields/InputField";
import { SelectField } from "@components/fields/SelectField";
import { TextareaField } from "@components/fields/TextareaField";
import { fetchSiteTeam } from "@store/slices/site.slice";
import { extractList } from "@utils/api.utils";
import TvtAudienceSelector, {
  ReminderOffsetsSelector,
} from "./TvtAudienceSelector";

const ATTENDANCE_METHOD_OPTIONS = [
  { label: "QR Scan & Manual Checklist", value: "BOTH" },
  { label: "QR Card Scan Only", value: "QR" },
  { label: "Manual Checklist Only", value: "MANUAL" },
];

const createIdempotencyKey = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? `tvt-sched-${crypto.randomUUID()}`
    : `tvt-sched-${Math.random().toString(36).slice(2, 10)}`;

const minsToHHMM = (mins, fallback) => {
  if (mins == null || !Number.isFinite(Number(mins))) return fallback;
  const total = ((Math.floor(Number(mins)) % 1440) + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
};

export default function TvtScheduleModal({
  isOpen,
  onClose,
  schedule = null,
  fixedSiteId = null,
  sites = [],
  loading = false,
  onSubmit,
}) {
  const dispatch = useDispatch();
  const isEdit = Boolean(schedule?.id);
  const [idempotencyKey] = useState(() => createIdempotencyKey());
  const { siteTeam } = useSelector((state) => state.site);
  const siteMembers = useMemo(() => extractList(siteTeam), [siteTeam]);

  const siteOptions = useMemo(
    () =>
      (sites || [])
        .filter((s) => s.status === "ACTIVE" || s.id === schedule?.siteId)
        .map((s) => ({
          value: s.id,
          label: s.code ? `${s.name} (${s.code})` : s.name,
        })),
    [sites, schedule?.siteId],
  );

  const formik = useFormik({
    enableReinitialize: true,
    initialValues: {
      siteId: fixedSiteId || schedule?.siteId || "",
      title: schedule?.title || "Daily toolbox talk",
      description: schedule?.description || "",
      trainerName: schedule?.trainerName || "",
      meetingPoint: schedule?.meetingPoint || "",
      startTime: schedule?.startTime || minsToHHMM(schedule?.startMinutes, "08:00"),
      endTime: schedule?.endTime || minsToHHMM(schedule?.endMinutes, "08:30"),
      attendanceMethod: schedule?.attendanceMethod || "BOTH",
      reminderOffsetsMin:
        Array.isArray(schedule?.reminderOffsetsMin) &&
        schedule.reminderOffsetsMin.length > 0
          ? schedule.reminderOffsetsMin
          : [15],
      defaultAssigneeId: schedule?.defaultAssigneeId || "",
      audience: schedule?.audience || {
        allSiteWorkforce: true,
        departmentIds: [],
        employeeIds: [],
        contractorIds: [],
      },
      effectiveFrom: schedule?.effectiveFrom
        ? String(schedule.effectiveFrom).slice(0, 10)
        : "",
      effectiveUntil: schedule?.effectiveUntil
        ? String(schedule.effectiveUntil).slice(0, 10)
        : "",
    },
    validationSchema: Yup.object({
      siteId: Yup.string().required("Site is required"),
      title: Yup.string().trim().required("Title is required"),
      startTime: Yup.string().required("Start time is required"),
      endTime: Yup.string().required("End time is required"),
    }),
    onSubmit: async (values) => {
      const payload = {
        title: values.title.trim(),
        ...(values.description.trim()
          ? { description: values.description.trim() }
          : {}),
        ...(values.trainerName.trim()
          ? { trainerName: values.trainerName.trim() }
          : {}),
        ...(values.meetingPoint.trim()
          ? { meetingPoint: values.meetingPoint.trim() }
          : {}),
        startTime: values.startTime,
        endTime: values.endTime,
        attendanceMethod: values.attendanceMethod,
        reminderOffsetsMin: values.reminderOffsetsMin,
        audience: values.audience,
        ...(values.effectiveFrom ? { effectiveFrom: values.effectiveFrom } : {}),
        ...(values.effectiveUntil
          ? { effectiveUntil: values.effectiveUntil }
          : {}),
      };

      if (isEdit) {
        await onSubmit?.({
          ...payload,
          defaultAssigneeId: values.defaultAssigneeId || null,
          expectedVersion: schedule.version ?? 0,
        });
      } else {
        await onSubmit?.({
          siteId: values.siteId,
          ...payload,
          ...(values.defaultAssigneeId
            ? { defaultAssigneeId: values.defaultAssigneeId }
            : {}),
          idempotencyKey,
        });
      }
    },
  });

  const activeSiteIdForTeam = formik.values.siteId;
  useEffect(() => {
    if (isOpen && activeSiteIdForTeam) {
      dispatch(
        fetchSiteTeam({
          siteId: activeSiteIdForTeam,
          params: { status: "ACTIVE" },
        }),
      );
    }
  }, [dispatch, isOpen, activeSiteIdForTeam]);

  const assigneeOptions = useMemo(() => {
    const opts = [{ value: "", label: "Unassigned (any eligible Safety staff)" }];
    const seen = new Set();
    for (const m of siteMembers) {
      const emp = m?.employee || m;
      if (!emp?.id || seen.has(emp.id)) continue;
      if (emp.status && emp.status !== "ACTIVE") continue;
      seen.add(emp.id);
      opts.push({
        value: emp.id,
        label: [
          emp.displayName || emp.name || emp.id,
          emp.employeeCode ? `(${emp.employeeCode})` : null,
          emp.designation ? `— ${emp.designation}` : null,
        ]
          .filter(Boolean)
          .join(" "),
      });
    }
    return opts;
  }, [siteMembers]);

  return (
    <ModalBasic
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? "Edit Daily TBT Schedule" : "New Daily TBT Schedule"}
      description="Automatically creates a daily toolbox talk at your chosen time and sends reminders before it starts."
      size="2xl"
    >
      <form onSubmit={formik.handleSubmit} className="space-y-5 p-6">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <SelectField
            id="schedSiteId"
            name="siteId"
            label="Site"
            required
            disabled={Boolean(fixedSiteId) || isEdit}
            placeholder="Select site"
            options={siteOptions}
            value={formik.values.siteId}
            onChange={formik.handleChange}
            error={formik.touched.siteId && formik.errors.siteId}
          />
          <SelectField
            id="schedMethod"
            name="attendanceMethod"
            label="Attendance Method"
            required
            options={ATTENDANCE_METHOD_OPTIONS}
            value={formik.values.attendanceMethod}
            onChange={formik.handleChange}
          />
        </div>

        <InputField
          id="schedTitle"
          name="title"
          label="Title"
          required
          value={formik.values.title}
          onChange={formik.handleChange}
          error={formik.touched.title && formik.errors.title}
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <InputField
            id="schedTrainer"
            name="trainerName"
            label="Trainer Name (Optional)"
            placeholder="e.g. R. Kumar"
            value={formik.values.trainerName}
            onChange={formik.handleChange}
          />
          <InputField
            id="schedMeetingPoint"
            name="meetingPoint"
            label="Meeting Point (Optional)"
            placeholder="e.g. Gate B muster area"
            value={formik.values.meetingPoint}
            onChange={formik.handleChange}
          />
        </div>

        <TextareaField
          id="schedDesc"
          name="description"
          label="Description (Optional)"
          rows={2}
          value={formik.values.description}
          onChange={formik.handleChange}
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <InputField
            id="schedStart"
            name="startTime"
            type="time"
            label="Start Time"
            required
            value={formik.values.startTime}
            onChange={formik.handleChange}
            error={formik.touched.startTime && formik.errors.startTime}
          />
          <InputField
            id="schedEnd"
            name="endTime"
            type="time"
            label="End Time"
            required
            value={formik.values.endTime}
            onChange={formik.handleChange}
            error={formik.touched.endTime && formik.errors.endTime}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <InputField
            id="schedFrom"
            name="effectiveFrom"
            type="date"
            label="Start Date (Optional)"
            value={formik.values.effectiveFrom}
            onChange={formik.handleChange}
          />
          <InputField
            id="schedUntil"
            name="effectiveUntil"
            type="date"
            label="End Date (Optional)"
            value={formik.values.effectiveUntil}
            onChange={formik.handleChange}
          />
        </div>

        <div className="space-y-1">
          <SelectField
            id="schedDefaultAssignee"
            name="defaultAssigneeId"
            label="Default Responsible Employee (Optional)"
            options={assigneeOptions}
            value={formik.values.defaultAssigneeId}
            onChange={formik.handleChange}
          />
          <p className="text-[11px] text-slate-400">
            Copied to future auto-generated daily sessions. Backend enforces active Safety-department eligibility and conduct/attendance ops.
          </p>
        </div>

        <ReminderOffsetsSelector
          value={formik.values.reminderOffsetsMin}
          onChange={(vals) => formik.setFieldValue("reminderOffsetsMin", vals)}
        />

        <TvtAudienceSelector
          siteId={formik.values.siteId}
          value={formik.values.audience}
          onChange={(aud) => formik.setFieldValue("audience", aud)}
        />

        <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-700/60">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="btn btn-outline btn-sm"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="btn btn-primary btn-sm"
          >
            {loading
              ? isEdit
                ? "Saving..."
                : "Creating..."
              : isEdit
                ? "Save Schedule"
                : "Create Schedule"}
          </button>
        </div>
      </form>
    </ModalBasic>
  );
}
