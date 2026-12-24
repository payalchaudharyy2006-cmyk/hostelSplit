import mongoose from 'mongoose';
import { EMAIL_REGEX } from '../utils/money.js';

const settlementSchema = new mongoose.Schema(
  {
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
    fromName: {
      type: String,
      required: [true, 'Payer name is required.'],
      trim: true,
    },
    fromEmail: {
      type: String,
      required: [true, 'Payer email is required.'],
      lowercase: true,
      trim: true,
      validate: {
        validator: (value) => EMAIL_REGEX.test(value),
        message: 'Payer email must be a valid email address.',
      },
    },
    toName: {
      type: String,
      required: [true, 'Receiver name is required.'],
      trim: true,
    },
    toEmail: {
      type: String,
      required: [true, 'Receiver email is required.'],
      lowercase: true,
      trim: true,
      validate: {
        validator: (value) => EMAIL_REGEX.test(value),
        message: 'Receiver email must be a valid email address.',
      },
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
    status: {
      type: String,
      enum: ['pending', 'completed'],
      default: 'pending',
      index: true,
    },
    date: {
      type: Date,
      default: Date.now,
    },
    settledDate: {
      type: Date,
      default: null,
      validate: {
        validator(value) {
          if (this.status === 'completed') {
            return value instanceof Date && !Number.isNaN(value.getTime());
          }
          return true;
        },
        message: 'settledDate is required when status is completed.',
      },
    },
    method: {
      type: String,
      trim: true,
      default: 'Pending',
      maxlength: 60,
    },
    note: {
      type: String,
      trim: true,
      default: '',
      maxlength: 250,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
  },
  {
    collection: 'settlements',
    timestamps: true,
  }
);

settlementSchema.pre('validate', function checkParticipants() {
  if (
    this.fromEmail &&
    this.toEmail &&
    this.fromEmail.toLowerCase() === this.toEmail.toLowerCase()
  ) {
    this.invalidate('toEmail', 'Payer and receiver cannot be the same person.');
  }
});

settlementSchema.index({ groupId: 1, status: 1, createdAt: -1 });
settlementSchema.index(
  { groupId: 1, fromEmail: 1, toEmail: 1, amountPaise: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'pending' },
    name: 'unique_pending_settlement',
  }
);

export const Settlement = mongoose.model('Settlement', settlementSchema);
