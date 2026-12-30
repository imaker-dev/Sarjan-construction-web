import { useState } from "react";
import ModalBasic from "@components/ui/ModalBasic";
import EmployeeMonthlyCalendar from "./EmployeeMonthlyCalendar";

export default function EmployeeMonthlyCalendarModal({
  isOpen,
  onClose,
  employee,
  initialMonth,
  initialSelectedDay = null,
}) {
  const [monthTitle, setMonthTitle] = useState("");

  return (
    <ModalBasic
      isOpen={isOpen}
      onClose={onClose}
      size="4xl"
      title={monthTitle ? `Monthly Attendance – ${monthTitle}` : "Monthly Attendance"}
    >
      <div className="p-5">
        <EmployeeMonthlyCalendar
          employeeId={employee?.employeeId ?? null}
          employee={employee}
          initialMonth={initialMonth}
          initialSelectedDay={initialSelectedDay}
          active={isOpen}
          showPrintTitle
          onMonthTitleChange={setMonthTitle}
        />
      </div>
    </ModalBasic>
  );
}
