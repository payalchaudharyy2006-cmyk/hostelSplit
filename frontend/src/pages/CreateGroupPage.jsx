import { useState } from 'react';
import { Alert } from '../components/Alert.jsx';
import { Button } from '../components/Button.jsx';
import { TextInput } from '../components/TextInput.jsx';
import {
  AlertCircleIcon,
  ArrowLeftIcon,
  TrashIcon,
  UserPlusIcon,
} from '../components/icons.jsx';
import { getInitials, GROUP_CATEGORIES } from '../utils/formatters.js';
import {
  hasErrors,
  validateCreateGroupForm,
  validateGroupName,
  validateMemberInput,
} from '../utils/validation.js';

export function CreateGroupPage({ onCreateGroup, onCancel }) {
  const [values, setValues] = useState({
    name: '',
    description: '',
    category: 'Hostel',
  });
  const [memberDraft, setMemberDraft] = useState({ name: '', email: '' });
  const [members, setMembers] = useState([]);
  const [formErrors, setFormErrors] = useState({});
  const [memberErrors, setMemberErrors] = useState({});
  const [nameTouched, setNameTouched] = useState(false);
  const [submitBanner, setSubmitBanner] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const handleGroupChange = (event) => {
    const { name, value } = event.target;
    const nextValues = { ...values, [name]: value };
    setValues(nextValues);
    setSubmitBanner(null);

    if (name === 'name' && nameTouched) {
      setFormErrors((prev) => ({
        ...prev,
        name: validateGroupName(value),
      }));
    }
  };

  const handleGroupNameBlur = () => {
    setNameTouched(true);
    setFormErrors((prev) => ({
      ...prev,
      name: validateGroupName(values.name),
    }));
  };

  const handleCategorySelect = (category) => {
    setValues((prev) => ({ ...prev, category }));
  };

  const handleMemberDraftChange = (event) => {
    const { name, value } = event.target;
    setMemberDraft((prev) => ({ ...prev, [name]: value }));
    if (memberErrors[name]) {
      setMemberErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const handleAddMember = () => {
    const validation = validateMemberInput(memberDraft, members);
    setMemberErrors(validation);

    if (hasErrors(validation)) {
      return;
    }

    const newMember = {
      id: `mem-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: memberDraft.name.trim(),
      email: memberDraft.email.trim().toLowerCase(),
    };

    setMembers((prev) => [...prev, newMember]);
    setMemberDraft({ name: '', email: '' });
    setMemberErrors({});
    setFormErrors((prev) => ({ ...prev, members: '' }));
    setSubmitBanner(null);
  };

  const handleMemberKeyDown = (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      handleAddMember();
    }
  };

  const handleRemoveMember = (memberId) => {
    setMembers((prev) => {
      const next = prev.filter((item) => item.id !== memberId);
      if (next.length === 0 && submitBanner?.variant === 'error') {
        setFormErrors((errors) => ({
          ...errors,
          members: 'Please add at least one member to create the group.',
        }));
      }
      return next;
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const nameError = validateGroupName(values.name);
    const validationErrors = { name: nameError, members: '' };
    setFormErrors(validationErrors);
    setNameTouched(true);

    if (hasErrors(validationErrors)) {
      setSubmitBanner({
        variant: 'error',
        title: 'Unable to create group yet',
        message: 'Please fix the highlighted requirements below and try again.',
      });
      return;
    }

    const payload = {
      name: values.name.trim(),
      category: values.category,
      description: values.description.trim(),
      members: members.map(({ name, email }) => ({ name, email })),
    };

    setSubmitting(true);
    setSubmitBanner(null);
    try {
      await onCreateGroup(payload);
    } catch (error) {
      setSubmitBanner({
        variant: 'error',
        title: 'Could not create group',
        message: error.message || 'Unable to save group right now.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const previewName = values.name.trim() || 'Your group name';
  const previewDesc =
    values.description.trim() ||
    'Add an optional description so roommates know what expenses belong here.';

  return (
    <>
      <section className="dash-header" aria-labelledby="create-group-title">
        <div>
          <button
            type="button"
            className="groups-page-back"
            onClick={onCancel}
          >
            <ArrowLeftIcon size={16} />
            <span>Back</span>
          </button>
          <h1 id="create-group-title" className="dash-header__title">
            Create a New Group
          </h1>
          <p className="dash-header__subtitle">
            Organize roommates or trip mates and start splitting expenses clearly.
          </p>
        </div>
      </section>

      {submitBanner && (
        <Alert variant={submitBanner.variant} title={submitBanner.title}>
          {submitBanner.message}
        </Alert>
      )}

      <form
        className="create-group-layout"
        onSubmit={handleSubmit}
        noValidate
      >
        <div className="create-group-stack">
          {/* Group Details Card */}
          <section className="form-section-card" aria-labelledby="group-details-heading">
            <div className="form-section-card__header">
              <div>
                <h2 id="group-details-heading" className="form-section-card__title">
                  Group Details
                </h2>
                <p className="form-section-card__subtitle">
                  Give your group a clear name and choose a category.
                </p>
              </div>
            </div>

            <div className="hs-form">
              <TextInput
                id="groupName"
                name="name"
                label="Group Name"
                type="text"
                value={values.name}
                onChange={handleGroupChange}
                onBlur={handleGroupNameBlur}
                placeholder="e.g., Room 302, Goa Weekend Trip"
                error={formErrors.name}
                required
              />

              <div className="hs-field">
                <div className="hs-label-row">
                  <label className="hs-label" htmlFor="groupDescription">
                    Group Description
                  </label>
                  <span className="hs-optional-tag">Optional</span>
                </div>
                <textarea
                  id="groupDescription"
                  name="description"
                  className="hs-textarea"
                  value={values.description}
                  onChange={handleGroupChange}
                  placeholder="Briefly describe what expenses this group will track..."
                  maxLength={200}
                />
                <p className="hs-field-hint">
                  {values.description.length}/200 characters
                </p>
              </div>

              <div className="hs-field">
                <span className="hs-label" id="group-category-label">
                  Group Category
                </span>
                <div
                  className="category-grid"
                  role="radiogroup"
                  aria-labelledby="group-category-label"
                >
                  {GROUP_CATEGORIES.map((category) => {
                    const isSelected = values.category === category;
                    return (
                      <button
                        key={category}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        className={`category-option ${
                          isSelected ? 'category-option--active' : ''
                        }`}
                        onClick={() => handleCategorySelect(category)}
                      >
                        {category}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          {/* Add Members Card */}
          <section className="form-section-card" aria-labelledby="add-members-heading">
            <div className="form-section-card__header">
              <div>
                <h2 id="add-members-heading" className="form-section-card__title">
                  Add Members
                </h2>
                <p className="form-section-card__subtitle">
                  Enter each member&apos;s name and email address to include them.
                </p>
              </div>
              <span className="member-count-pill">
                {members.length} {members.length === 1 ? 'member' : 'members'}
              </span>
            </div>

            <div className="member-adder">
              <TextInput
                id="memberName"
                name="name"
                label="Member Name"
                type="text"
                value={memberDraft.name}
                onChange={handleMemberDraftChange}
                onKeyDown={handleMemberKeyDown}
                placeholder="e.g., Rohan Verma"
                error={memberErrors.name}
              />

              <TextInput
                id="memberEmail"
                name="email"
                label="Member Email"
                type="email"
                value={memberDraft.email}
                onChange={handleMemberDraftChange}
                onKeyDown={handleMemberKeyDown}
                placeholder="rohan@hostel.edu"
                error={memberErrors.email}
              />

              <div className="member-adder__btn-wrap">
                <Button
                  type="button"
                  variant="secondary"
                  size="md"
                  onClick={handleAddMember}
                >
                  <UserPlusIcon size={16} />
                  <span>Add Member</span>
                </Button>
              </div>
            </div>

            {members.length > 0 ? (
              <ul className="members-list" aria-label="Added group members">
                {members.map((member) => (
                  <li key={member.id} className="member-item">
                    <div className="member-item__left">
                      <span className="member-item__avatar" aria-hidden="true">
                        {getInitials(member.name)}
                      </span>
                      <div className="member-item__info">
                        <p className="member-item__name">{member.name}</p>
                        <p className="member-item__email">{member.email}</p>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="member-remove-btn"
                      onClick={() => handleRemoveMember(member.id)}
                      aria-label={`Remove ${member.name}`}
                    >
                      <TrashIcon size={15} />
                      <span>Remove</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <div
                className={`members-empty ${
                  formErrors.members ? 'members-empty--error' : ''
                }`}
              >
                <p className="members-empty__title">No extra members added yet</p>
                <p className="members-empty__text">
                  You are automatically included as the group creator. Add roommates now or share the invite code later.
                </p>
              </div>
            )}

            {formErrors.members && (
              <p
                className="hs-field-error"
                role="alert"
                style={{ marginTop: 'var(--space-3)' }}
              >
                <AlertCircleIcon size={14} />
                <span>{formErrors.members}</span>
              </p>
            )}
          </section>

          {/* Form Action Footer */}
          <div className="form-actions-bar">
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={onCancel}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="md"
              disabled={submitting}
            >
              {submitting ? 'Creating Group...' : 'Create Group'}
            </Button>
          </div>
        </div>

        {/* Live Group Card Preview */}
        <aside className="form-section-card group-preview" aria-label="Group card preview">
          <div className="form-section-card__header">
            <div>
              <h2 className="form-section-card__title">Live Preview</h2>
              <p className="form-section-card__subtitle">
                How your group will appear in HostelSplit
              </p>
            </div>
          </div>

          <div className="group-preview__hero">
            <span className="group-preview__avatar" aria-hidden="true">
              {values.name.trim() ? getInitials(values.name) : 'HS'}
            </span>
            <div style={{ minWidth: 0 }}>
              <p className="group-preview__name">{previewName}</p>
              <span className="group-preview__badge">{values.category}</span>
            </div>
          </div>

          <p className="group-preview__desc">{previewDesc}</p>

          <div className="group-preview__meta">
            <span>Members</span>
            <span className="group-preview__members-strong">
              {members.length + 1} (incl. you)
            </span>
          </div>

          <div className="group-preview__tip">
            Tip: Groups are saved directly to MongoDB via the HostelSplit API.
          </div>
        </aside>
      </form>
    </>
  );
}
