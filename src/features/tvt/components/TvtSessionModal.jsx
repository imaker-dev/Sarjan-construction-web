import { useMemo, useState } from "react";
import { useFormik } from "formik";
import * as Yup from "yup";
import ModalBasic from "@components/ui/ModalBasic";
import { InputField } from "@components/fields/InputField";
import { SelectField } from "@components/fields/SelectField";
import { TextareaField } from "@components/fields/TextareaField";
import TvtAudienceSelector, {
  ReminderOffsetsSelector,
} from "./TvtAudienceSelector";
import { getTodayIsoDate } from "@utils/date.utils";

const START_MODE_OPTIONS = [
  { label: "Auto-open at start time", value: "AUTOMATIC" },
  { label: "Supervisor opens manually", value: "MANUAL" },
];

const ATTENDANCE_METHOD_OPTIONS = [
  { label: "QR Scan & Manual Checklist", value: "BOTH" },
  { label: "QR Card Scan Only", value: "QR" },
  { label: "Manual Checklist Only", value: "MANUAL" },
];

const createIdempotencyKey = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? `tvt-sess-${crypto.randomUUID()}`
    : `tvt-sess-${Math.random().toString(36).slice(2, 10)}`;

const minsToHHMM = (mins, fallback) => {
  if (mins == null || !Number.isFinite(Number(mins))) return fallback;
  const total = ((Math.floor(Number(mins)) % 1440) + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
};

export default function TvtSessionModal({
  isOpen,
  onClose,
  session = null,
  fixedSiteId = null,
  sites = [],
  loading = false,
  onSubmit,
}) {
  const isEdit = Boolean(session?.id);
  const [idempotencyKey] = useState(() => createIdempotencyKey());

  const siteOptions = useMemo(
    () =>
      (sites || [])
        .filter((s) => s.status === "ACTIVE" || s.id === session?.siteId)
        .map((s) => ({
          value: s.id,
          label: s.code ? `${s.name} (${s.code})` : s.name,
        })),
    [sites, session?.siteId],
  );

  const formik = useFormik({
    enableReinitialize: true,
    initialValues: {
      siteId: fixedSiteId || session?.siteId || "",
      title: session?.title || "",
      topic: session?.topic || "",
      description: session?.description || "",
      trainerName: session?.trainerName || "",
      meetingPoint: session?.meetingPoint || "",
      localDate: session?.businessDate
        ? String(session.businessDate).slice(0, 10)
        : session?.localDate
          ? String(session.localDate).slice(0, 10)
          : getTodayIsoDate(),
      startTime: session?.startTime || minsToHHMM(session?.startMinutes, "08:00"),
      endTime: session?.endTime || minsToHHMM(session?.endMinutes, "08:30"),
      startMode: session?.startMode || "AUTOMATIC",
      attendanceMethod: session?.attendanceMethod || "BOTH",
      reminderOffsetsMin:
        Array.isArray(session?.reminderOffsetsMin) &&
        session.reminderOffsetsMin.length > 0
          ? session.reminderOffsetsMin
          : [15],
      audience: session?.audience || {
        allSiteWorkforce: true,
        departmentIds: [],
        employeeIds: [],
        contractorIds: [],
      },
    },
    validationSchema: Yup.object({
      siteId: Yup.string().required("Site is required"),
      title: Yup.string().trim().required("Title is required"),
      localDate: Yup.string().required("Date is required"),
      startTime: Yup.string().required("Start time is required"),
      endTime: Yup.string().required("End time is required"),
    }),
    onSubmit: async (values) => {
      const payload = {
        title: values.title.trim(),
        ...(!isEdit && values.topic.trim() ? { topic: values.topic.trim() } : {}),
        ...(values.description.trim()
          ? { description: values.description.trim() }
          : {}),
        ...(values.trainerName.trim()
          ? { trainerName: values.trainerName.trim() }
          : {}),
        ...(values.meetingPoint.trim()
          ? { meetingPoint: values.meetingPoint.trim() }
          : {}),
        localDate: values.localDate,
        startTime: values.startTime,
        endTime: values.endTime,
        startMode: values.startMode,
        attendanceMethod: values.attendanceMethod,
        reminderOffsetsMin: values.reminderOffsetsMin,
        audience: values.audience,
      };

      if (isEdit) {
        await onSubmit?.({
          ...payload,
          expectedVersion: session.version ?? 0,
        });
      } else {
        await onSubmit?.({
          siteId: values.siteId,
          ...payload,
          idempotencyKey,
        });
      }
    },
  });

  return (
    <ModalBasic
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? "Edit TBT Session" : "Schedule TBT Session"}
      description="Schedule a toolbox talk for a specific date and track worker attendance by QR or checklist."
      size="2xl"
    >
      <form onSubmit={formik.handleSubmit} className="space-y-5 p-6">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <SelectField
            id="sessSiteId"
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
          <InputField
            id="sessDate"
            name="localDate"
            type="date"
            label="Site-Local Date"
            required
            value={formik.values.localDate}
            onChange={formik.handleChange}
            error={formik.touched.localDate && formik.errors.localDate}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <InputField
            id="sessTitle"
            name="title"
            label="Title"
            required
            placeholder="e.g. Working at height"
            value={formik.values.title}
            onChange={formik.handleChange}
            error={formik.touched.title && formik.errors.title}
          />
          <InputField
            id="sessTopic"
            name="topic"
            label="Topic (Optional)"
            placeholder="e.g. Harness inspection"
            value={formik.values.topic}
            onChange={formik.handleChange}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <InputField
            id="sessTrainer"
            name="trainerName"
            label="Trainer Name (Optional)"
            placeholder="e.g. R. Kumar"
            value={formik.values.trainerName}
            onChange={formik.handleChange}
          />
          <InputField
            id="sessMeeting"
            name="meetingPoint"
            label="Meeting Point (Optional)"
            placeholder="e.g. Gate B muster area"
            value={formik.values.meetingPoint}
            onChange={formik.handleChange}
          />
        </div>

        <TextareaField
          id="sessDesc"
          name="description"
          label="Description (Optional)"
          rows={2}
          value={formik.values.description}
          onChange={formik.handleChange}
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <InputField
            id="sessStart"
            name="startTime"
            type="time"
            label="Start Time"
            required
            value={formik.values.startTime}
            onChange={formik.handleChange}
            error={formik.touched.startTime && formik.errors.startTime}
          />
          <InputField
            id="sessEnd"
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
          <SelectField
            id="sessStartMode"
            name="startMode"
            label="How Session Opens"
            options={START_MODE_OPTIONS}
            value={formik.values.startMode}
            onChange={formik.handleChange}
          />
          <SelectField
            id="sessMethod"
            name="attendanceMethod"
            label="Attendance Method"
            options={ATTENDANCE_METHOD_OPTIONS}
            value={formik.values.attendanceMethod}
            onChange={formik.handleChange}
          />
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
                : "Scheduling..."
              : isEdit
                ? "Save Changes"
                : "Schedule Session"}
          </button>
        </div>
      </form>
    </ModalBasic>
  );
}
