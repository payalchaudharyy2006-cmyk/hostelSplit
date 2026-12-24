import { AlertCircleIcon } from './icons.jsx';

export function TextInput({
  id,
  label,
  type = 'text',
  value,
  onChange,
  onBlur,
  placeholder,
  autoComplete,
  error,
  hint,
  required = false,
  trailing,
  ...props
}) {
  const errorId = error ? `${id}-error` : undefined;
  const hintId = !error && hint ? `${id}-hint` : undefined;
  const describedBy = errorId || hintId;

  return (
    <div className="hs-field">
      <label className="hs-label" htmlFor={id}>
        {label}
      </label>
      <div className="hs-input-wrapper">
        <input
          id={id}
          name={id}
          type={type}
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          placeholder={placeholder}
          autoComplete={autoComplete}
          required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          className={[
            'hs-input',
            error ? 'hs-input--error' : '',
            trailing ? 'hs-input--with-trailing' : '',
          ]
            .filter(Boolean)
            .join(' ')}
          {...props}
        />
        {trailing}
      </div>
      {error && (
        <p id={errorId} className="hs-field-error" role="alert">
          <AlertCircleIcon size={14} />
          <span>{error}</span>
        </p>
      )}
      {!error && hint && (
        <p id={hintId} className="hs-field-hint">
          {hint}
        </p>
      )}
    </div>
  );
}
