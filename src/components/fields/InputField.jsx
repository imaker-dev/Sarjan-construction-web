import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { FieldWrapper } from "./FieldWrapper";
import { DateMonthPicker } from "./DateMonthPicker";
import { TimePicker12h } from "./TimePicker12h";

export function InputField({
  label,
  name,
  id,
  required,
  error,
  helperText,
  type = "text",
  placeholder = "",
  value,
  onChange,
  onBlur,
  disabled = false,
  icon: Icon,
  iconPosition = "left",
  autoComplete = "off",
  tooltip,
  maxLength, // NEW
  uppercase = false,
  min,
  max,
}) {
  const [showPassword, setShowPassword] = useState(false);

  const isPassword = type === "password";
  const isDateOrMonth = type === "date" || type === "month";
  const isTime = type === "time";

  const FinalRightIcon = iconPosition === "right" ? Icon : null;
  const FinalLeftIcon = iconPosition === "left" ? Icon : null;

  const inputId = id || name;

  const actualType = isPassword ? (showPassword ? "text" : "password") : type;

  if (isTime) {
    return (
      <FieldWrapper
        label={label}
        tooltip={tooltip}
        id={inputId}
        required={required}
        error={error}
        helperText={helperText}
        disabled={disabled}
      >
        <TimePicker12h
          id={inputId}
          name={name}
          value={value ?? ""}
          onChange={onChange}
          onBlur={onBlur}
          placeholder={placeholder || "Select time"}
          disabled={disabled}
          error={Boolean(error)}
          ariaInvalid={Boolean(error)}
          ariaDescribedBy={
            error
              ? `${inputId}-error`
              : helperText
                ? `${inputId}-helper`
                : undefined
          }
        />
      </FieldWrapper>
    );
  }

  if (isDateOrMonth) {
    return (
      <FieldWrapper
        label={label}
        tooltip={tooltip}
        id={inputId}
        required={required}
        error={error}
        helperText={helperText}
        disabled={disabled}
      >
        <DateMonthPicker
          mode={type}
          id={inputId}
          name={name}
          value={value ?? ""}
          onChange={onChange}
          onBlur={onBlur}
          placeholder={placeholder}
          disabled={disabled}
          error={Boolean(error)}
          min={min}
          max={max}
          ariaInvalid={Boolean(error)}
          ariaDescribedBy={
            error
              ? `${inputId}-error`
              : helperText
                ? `${inputId}-helper`
                : undefined
          }
        />
      </FieldWrapper>
    );
  }

  return (
    <FieldWrapper
      label={label}
      tooltip={tooltip}
      id={inputId}
      required={required}
      error={error}
      helperText={helperText}
      disabled={disabled}
    >
      <div className="relative">
        {/* LEFT ICON */}
        {FinalLeftIcon && (
          <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
            <FinalLeftIcon size={16} className="text-gray-400" />
          </div>
        )}

        <input
          id={inputId}
          name={name}
          type={actualType}
          placeholder={placeholder}
          value={value ?? ""}
          onChange={(e) => {
            if (uppercase) {
              e.target.value = e.target.value.toUpperCase();
            }

            onChange?.(e);
          }}
          onBlur={onBlur}
          disabled={disabled}
          autoComplete={autoComplete}
          maxLength={maxLength}
          className={`
            form-input
            ${FinalLeftIcon ? "pl-10" : "pl-3.5"}
            ${FinalRightIcon || isPassword ? "pr-10" : "pr-3.5"}
            ${error ? "is-invalid" : ""}
          `}
          aria-invalid={Boolean(error)}
          aria-describedby={
            error
              ? `${inputId}-error`
              : helperText
                ? `${inputId}-helper`
                : undefined
          }
        />

        {/* RIGHT ICON */}
        {(isPassword || FinalRightIcon) && (
          <div className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400">
            {isPassword && (
              <button
                type="button"
                onClick={() => setShowPassword((p) => !p)}
                className="flex items-center justify-center rounded hover:text-gray-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            )}

            {!isPassword && FinalRightIcon && <FinalRightIcon size={16} />}
          </div>
        )}
      </div>
    </FieldWrapper>
  );
}
