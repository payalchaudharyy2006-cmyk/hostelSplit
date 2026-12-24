import mongoose from 'mongoose';
import { EMAIL_REGEX } from '../utils/money.js';

const splitSchema = new mongoose.Schema(
  {
    expenseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Expense',
      required: [true, 'Expense ID is required.'],
      index: true,
    },
    groupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Group',
      required: [true, 'Group ID is required.'],
      index: true,
    },
    groupMemberId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'GroupMember',
      default: null,
    },
    memberId: {
      type: String,
      required: [true, 'Member ID is required.'],
      trim: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    name: {
      type: String,
      required: [true, 'Member name is required.'],
      trim: true,
      minlength: [1, 'Member name is required.'],
      maxlength: [80, 'Member name must be 80 characters or fewer.'],
    },
    email: {
      type: String,
      required: [true, 'Member email is required.'],
      lowercase: true,
      trim: true,
      validate: {
        validator: (value) => EMAIL_REGEX.test(value),
        message: 'Split email must be a valid email address.',
      },
    },
    amountPaise: {
      type: Number,
      required: [true, 'Split amount in paise is required.'],
      min: [0, 'Split amount must be non-negative.'],
      validate: {
        validator: Number.isInteger,
        message: 'amountPaise must be an integer.',
      },
    },
    amount: {
      type: Number,
      required: [true, 'Split amount is required.'],
      min: [0, 'Split amount must be non-negative.'],
    },
    percentage: {
      type: Number,
      min: [0, 'Percentage must be non-negative.'],
      max: [100, 'Percentage cannot exceed 100.'],
      default: null,
    },
  },
  {
    collection: 'splits',
    timestamps: true,
  }
);

splitSchema.index({ expenseId: 1, email: 1 }, { unique: true });
splitSchema.index({ groupId: 1, email: 1 });
splitSchema.index({ groupMemberId: 1 });

export const Split = mongoose.model('Split', splitSchema);
