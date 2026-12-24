import { useState } from 'react';
import { TextInput } from './TextInput.jsx';
import { EyeIcon, EyeOffIcon } from './icons.jsx';

export function PasswordInput({
  id,
  label,
  value,
  onChange,
  onBlur,
  placeholder,
  autoComplete,
  error,
  hint,
  required = false,
  ...props
}) {
  const [visible, setVisible] = useState(false);

  const toggleVisibility = () => {
    setVisible((prev) => !prev);
  };

  return (
    <TextInput
      id={id}
      label={label}
      type={visible ? 'text' : 'password'}
      value={value}
      onChange={onChange}
      onBlur={onBlur}
      placeholder={placeholder}
      autoComplete={autoComplete}
      error={error}
      hint={hint}
      required={required}
      trailing={
        <button
          type="button"
          className="hs-input-action"
          onClick={toggleVisibility}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={visible}
          title={visible ? 'Hide password' : 'Show password'}
        >
          {visible ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
        </button>
      }
      {...props}
    />
  );
}
