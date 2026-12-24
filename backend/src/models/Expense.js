import mongoose from 'mongoose';
import { EMAIL_REGEX } from '../utils/money.js';

const splitSchema = new mongoose.Schema(
  {
    memberId: {
      type: String,
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      validate: {
        validator: (value) => EMAIL_REGEX.test(value),
        message: 'Split email must be a valid email address.',
      },
    },
    amountPaise: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'amountPaise must be an integer.',
      },
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    percentage: {
      type: Number,
      min: [0, 'Percentage must be non-negative.'],
      max: [100, 'Percentage cannot exceed 100.'],
      default: null,
    },
  },
  { _id: false }
);

const expenseSchema = new mongoose.Schema(
  {
    description: {
      type: String,
      required: [true, 'Expense description is required.'],
      trim: true,
      minlength: [2, 'Description must be at least 2 characters long.'],
      maxlength: [120, 'Description must be 120 characters or fewer.'],
    },
    amountPaise: {
      type: Number,
      required: true,
      min: [1, 'Amount must be greater than zero.'],
      validate: {
        validator: Number.isInteger,
        message: 'amountPaise must be an integer.',
      },
    },
    amount: {
      type: Number,
      required: true,
      min: [0.01, 'Amount must be greater than zero.'],
    },
    groupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Group',
      required: true,
      index: true,
    },
    groupName: {
      type: String,
      required: true,
      trim: true,
    },
    paidBy: {
      memberId: { type: String, required: true },
      name: { type: String, required: true, trim: true },
      email: {
        type: String,
        required: true,
        lowercase: true,
        trim: true,
        validate: {
          validator: (value) => EMAIL_REGEX.test(value),
          message: 'Payer email must be a valid email address.',
        },
      },
    },
    date: {
      type: Date,
      required: true,
    },
    splitType: {
      type: String,
      enum: ['equal', 'custom', 'percentage'],
      default: 'equal',
    },
    splits: {
      type: [splitSchema],
      validate: {
        validator: (value) => Array.isArray(value) && value.length >= 1,
        message: 'At least one split entry is required.',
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
    collection: 'expenses',
    timestamps: true,
  }
);

expenseSchema.index({ groupId: 1, date: -1, createdAt: -1 });

export const Expense = mongoose.model('Expense', expenseSchema);
