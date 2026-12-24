import { useState } from 'react';
import { Alert } from '../components/Alert.jsx';
import { Button } from '../components/Button.jsx';
import { PasswordInput } from '../components/PasswordInput.jsx';
import { TextInput } from '../components/TextInput.jsx';
import {
  getPasswordStrength,
  hasErrors,
  validateConfirmPassword,
  validateEmail,
  validateFullName,
  validateSignupForm,
  validateSignupPassword,
} from '../utils/validation.js';

export function SignupPage({ onNavigateToLogin, onSignupSuccess }) {
  const [values, setValues] = useState({
    fullName: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [feedback, setFeedback] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const strength = getPasswordStrength(values.password);

  const validateField = (name, nextValues) => {
    switch (name) {
      case 'fullName':
        return validateFullName(nextValues.fullName);
      case 'email':
        return validateEmail(nextValues.email);
      case 'password':
        return validateSignupPassword(nextValues.password);
      case 'confirmPassword':
        return validateConfirmPassword(
          nextValues.password,
          nextValues.confirmPassword
        );
      default:
        return '';
    }
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    const nextValues = { ...values, [name]: value };

    setValues(nextValues);
    setFeedback(null);

    if (touched[name]) {
      setErrors((prev) => {
        const nextErrors = {
          ...prev,
          [name]: validateField(name, nextValues),
        };
        if (name === 'password' && touched.confirmPassword) {
          nextErrors.confirmPassword = validateConfirmPassword(
            nextValues.password,
            nextValues.confirmPassword
          );
        }
        return nextErrors;
      });
    } else if (name === 'password' && touched.confirmPassword) {
      setErrors((prev) => ({
        ...prev,
        confirmPassword: validateConfirmPassword(
          nextValues.password,
          nextValues.confirmPassword
        ),
      }));
    }
  };

  const handleBlur = (event) => {
    const { name } = event.target;
    setTouched((prev) => ({ ...prev, [name]: true }));
    setErrors((prev) => ({
      ...prev,
      [name]: validateField(name, values),
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const validationErrors = validateSignupForm(values);
    setErrors(validationErrors);
    setTouched({
      fullName: true,
      email: true,
      password: true,
      confirmPassword: true,
    });

    if (hasErrors(validationErrors)) {
      setFeedback({
        variant: 'error',
        title: 'Please check your details',
        message: 'Fix the highlighted fields below to create your account.',
      });
      return;
    }

    const trimmedName = values.fullName.trim();
    const trimmedEmail = values.email.trim();
    if (!onSignupSuccess) return;

    setSubmitting(true);
    setFeedback(null);
    try {
      await onSignupSuccess({
        fullName: trimmedName,
        email: trimmedEmail,
        password: values.password,
      });
    } catch (error) {
      setFeedback({
        variant: 'error',
        title: 'Could not create account',
        message:
          error.message || 'Unable to register right now. Please try again.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="hs-card auth-card" aria-labelledby="signup-heading">
      <header className="auth-header">
        <h2 id="signup-heading" className="auth-title">
          Create your account
        </h2>
        <p className="auth-subtitle">
          Join HostelSplit and start tracking shared room expenses cleanly.
        </p>
      </header>

      {feedback && (
        <Alert
          variant={feedback.variant}
          title={feedback.title}
          className="auth-feedback"
        >
          {feedback.message}
        </Alert>
      )}

      <form className="hs-form" onSubmit={handleSubmit} noValidate>
        <TextInput
          id="fullName"
          name="fullName"
          label="Full name"
          type="text"
          value={values.fullName}
          onChange={handleChange}
          onBlur={handleBlur}
          placeholder="e.g., Aarav Sharma"
          autoComplete="name"
          error={errors.fullName}
          required
        />

        <TextInput
          id="signup-email"
          name="email"
          label="Email address"
          type="email"
          value={values.email}
          onChange={handleChange}
          onBlur={handleBlur}
          placeholder="you@hostel.edu"
          autoComplete="email"
          error={errors.email}
          required
        />

        <div>
          <PasswordInput
            id="signup-password"
            name="password"
            label="Password"
            value={values.password}
            onChange={handleChange}
            onBlur={handleBlur}
            placeholder="Create a strong password"
            autoComplete="new-password"
            hint="Use at least 8 characters with a letter and a number."
            error={errors.password}
            required
          />
          {values.password && (
            <div className="hs-strength" aria-live="polite">
              <div className="hs-strength__bars" aria-hidden="true">
                {[1, 2, 3, 4].map((index) => (
                  <span
                    key={index}
                    className={[
                      'hs-strength__bar',
                      index <= strength.score
                        ? `hs-strength__bar--${strength.level}`
                        : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  />
                ))}
              </div>
              <span
                className={`hs-strength__label hs-strength__label--${strength.level}`}
              >
                Password strength: {strength.label}
              </span>
            </div>
          )}
        </div>

        <PasswordInput
          id="confirmPassword"
          name="confirmPassword"
          label="Confirm password"
          value={values.confirmPassword}
          onChange={handleChange}
          onBlur={handleBlur}
          placeholder="Re-enter your password"
          autoComplete="new-password"
          error={errors.confirmPassword}
          required
        />

        <Button
          type="submit"
          variant="primary"
          size="md"
          fullWidth
          disabled={submitting}
        >
          {submitting ? 'Creating Account...' : 'Create Account'}
        </Button>
      </form>

      <footer className="auth-footer">
        Already have an account?{' '}
        <button
          type="button"
          className="hs-link"
          onClick={onNavigateToLogin}
        >
          Log in
        </button>
      </footer>
    </section>
  );
}
