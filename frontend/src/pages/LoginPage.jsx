import { useState } from 'react';
import { Alert } from '../components/Alert.jsx';
import { Button } from '../components/Button.jsx';
import { PasswordInput } from '../components/PasswordInput.jsx';
import { TextInput } from '../components/TextInput.jsx';
import {
  hasErrors,
  validateEmail,
  validateLoginForm,
  validateLoginPassword,
} from '../utils/validation.js';

export function LoginPage({ onNavigateToSignup, onLoginSuccess, notice }) {
  const [values, setValues] = useState({
    email: '',
    password: '',
    rememberMe: true,
  });
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [feedback, setFeedback] = useState(notice || null);
  const [submitting, setSubmitting] = useState(false);

  const validateField = (name, nextValues) => {
    if (name === 'email') return validateEmail(nextValues.email);
    if (name === 'password') return validateLoginPassword(nextValues.password);
    return '';
  };

  const handleChange = (event) => {
    const { name, type, value, checked } = event.target;
    const nextValue = type === 'checkbox' ? checked : value;
    const nextValues = { ...values, [name]: nextValue };

    setValues(nextValues);
    setFeedback(null);

    if (touched[name]) {
      setErrors((prev) => ({
        ...prev,
        [name]: validateField(name, nextValues),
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

  const handleForgotPassword = () => {
    setFeedback({
      variant: 'info',
      title: 'Password reset is UI only',
      message:
        'Forgot password recovery will be enabled once backend authentication is connected.',
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const validationErrors = validateLoginForm(values);
    setErrors(validationErrors);
    setTouched({ email: true, password: true });

    if (hasErrors(validationErrors)) {
      setFeedback({
        variant: 'error',
        title: 'Please check your details',
        message: 'Fix the highlighted fields below and try again.',
      });
      return;
    }

    const trimmedEmail = values.email.trim();
    if (!onLoginSuccess) return;

    setSubmitting(true);
    setFeedback(null);
    try {
      await onLoginSuccess({
        email: trimmedEmail,
        password: values.password,
        rememberMe: values.rememberMe,
      });
    } catch (error) {
      setFeedback({
        variant: 'error',
        title: 'Login failed',
        message: error.message || 'Unable to log in right now. Please try again.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="hs-card auth-card" aria-labelledby="login-heading">
      <header className="auth-header">
        <h2 id="login-heading" className="auth-title">
          Welcome back
        </h2>
        <p className="auth-subtitle">
          Log in to your HostelSplit account to manage shared expenses.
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
          id="email"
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

        <PasswordInput
          id="password"
          name="password"
          label="Password"
          value={values.password}
          onChange={handleChange}
          onBlur={handleBlur}
          placeholder="Enter your password"
          autoComplete="current-password"
          error={errors.password}
          required
        />

        <div className="auth-row">
          <label className="hs-checkbox" htmlFor="rememberMe">
            <input
              id="rememberMe"
              name="rememberMe"
              type="checkbox"
              className="hs-checkbox__input"
              checked={values.rememberMe}
              onChange={handleChange}
            />
            <span>Remember me</span>
          </label>

          <button
            type="button"
            className="hs-link"
            onClick={handleForgotPassword}
          >
            Forgot password?
          </button>
        </div>

        <Button
          type="submit"
          variant="primary"
          size="md"
          fullWidth
          disabled={submitting}
        >
          {submitting ? 'Logging in...' : 'Log in'}
        </Button>
      </form>

      <footer className="auth-footer">
        Don&apos;t have an account?{' '}
        <button
          type="button"
          className="hs-link"
          onClick={onNavigateToSignup}
        >
          Create an account
        </button>
      </footer>
    </section>
  );
}
