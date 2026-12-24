import mongoose from 'mongoose';

export const GROUP_CATEGORIES = ['Hostel', 'Trip', 'Roommates', 'Other'];

const groupMemberSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Member name is required.'],
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    email: {
      type: String,
      required: [true, 'Member email is required.'],
      lowercase: true,
      trim: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { _id: true }
);

const groupSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Group name is required.'],
      trim: true,
      minlength: [2, 'Group name must be at least 2 characters long.'],
      maxlength: [80, 'Group name must be 80 characters or fewer.'],
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: [200, 'Description must be 200 characters or fewer.'],
    },
    category: {
      type: String,
      enum: GROUP_CATEGORIES,
      default: 'Hostel',
    },
    initials: {
      type: String,
      trim: true,
      maxlength: 4,
    },
    members: {
      type: [groupMemberSchema],
      validate: {
        validator: (value) => Array.isArray(value) && value.length >= 1,
        message: 'At least one member is required.',
      },
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

export const Group = mongoose.model('Group', groupSchema);
