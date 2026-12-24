import mongoose from 'mongoose';
import { EMAIL_REGEX } from '../utils/money.js';

export const GROUP_MEMBER_ROLES = ['creator', 'member'];

const groupMemberSchema = new mongoose.Schema(
  {
    groupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Group',
      required: [true, 'Group ID is required.'],
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    legacyMemberId: {
      type: String,
      trim: true,
      default: null,
    },
    name: {
      type: String,
      required: [true, 'Member name is required.'],
      trim: true,
      minlength: [2, 'Member name must be at least 2 characters long.'],
      maxlength: [80, 'Member name must be 80 characters or fewer.'],
    },
    email: {
      type: String,
      required: [true, 'Member email is required.'],
      lowercase: true,
      trim: true,
      validate: {
        validator: (value) => EMAIL_REGEX.test(value),
        message: 'Member email must be a valid email address.',
      },
    },
    role: {
      type: String,
      enum: GROUP_MEMBER_ROLES,
      default: 'member',
    },
  },
  {
    collection: 'groupmembers',
    timestamps: true,
  }
);

groupMemberSchema.index({ groupId: 1, email: 1 }, { unique: true });
groupMemberSchema.index({ email: 1, groupId: 1 });

export const GroupMember = mongoose.model('GroupMember', groupMemberSchema);
