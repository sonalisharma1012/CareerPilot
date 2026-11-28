const mongoose = require('mongoose')

const jobSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  companyName: {
    type: String,
    required: true,
    trim: true,
    maxlength: 150,
  },
  jobRole: {
    type: String,
    required: true,
    trim: true,
    maxlength: 150,
  },
  status: {
    type: String,
    enum: ['Saved', 'Applied', 'Assessment', 'Interview', 'Offer', 'Rejected', 'Withdrawn'],
    default: 'Applied',
  },
  appliedDate: {
    type: Date,
    default: Date.now,
  },
  jobLink: {
    type: String,
    trim: true,
    maxlength: 2048,
  },
  location: {
    type: String,
    trim: true,
    maxlength: 150,
  },
  notes: {
    type: String,
    trim: true,
    maxlength: 5000,
  },
}, {
  timestamps: true,
})

module.exports = mongoose.model('Job', jobSchema)
