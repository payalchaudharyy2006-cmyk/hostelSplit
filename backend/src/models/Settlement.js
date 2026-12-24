import mongoose from 'mongoose';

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
    },
    amountPaise: {
      type: Number,
      required: true,
      min: [1, 'Amount must be greater than zero.'],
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
    timestamps: true,
  }
);

export const Settlement = mongoose.model('Settlement', settlementSchema);
