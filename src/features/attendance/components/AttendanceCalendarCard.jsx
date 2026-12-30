import EmployeeMonthlyCalendar from "./EmployeeMonthlyCalendar";

/**
 * Card wrapper around the shared EmployeeMonthlyCalendar view.
 * Used on AttendancePage, OfficeAttendanceTab, and LabourDetailsPage
 * so every attendance calendar in the app shares one consistent UI.
 */
export default function AttendanceCalendarCard({
  employeeId,
  employee = null,
  initialMonth,
  title = "Attendance Info",
}) {
  return (
    <section className="rounded-xl border border-slate-200/80 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536]">
      {title && (
        <h2 className="mb-4 text-base font-bold text-slate-800 dark:text-white">
          {title}
        </h2>
      )}
      <EmployeeMonthlyCalendar
        employeeId={employeeId}
        employee={employee}
        initialMonth={initialMonth}
        showPrintTitle
      />
    </section>
  );
}
