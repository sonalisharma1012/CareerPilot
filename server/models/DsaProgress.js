const mongoose = require('mongoose')

const dsaProgressSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  problemTitle: {
    type: String,
    required: true,
    trim: true,
    maxlength: 200,
  },
  platform: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100,
  },
  difficulty: {
    type: String,
    required: true,
    enum: ['Easy', 'Medium', 'Hard'],
  },
  status: {
    type: String,
    enum: ['To Do', 'Attempted', 'Solved'],
  },
  topic: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100,
  },
  solved: {
    type: Boolean,
    default: false,
  },
  dateSolved: {
    type: Date,
    default: null,
  },
  problemUrl: {
    type: String,
    trim: true,
    maxlength: 2048,
  },
  notes: {
    type: String,
    trim: true,
    maxlength: 5000,
  },
}, {
  timestamps: true,
})

module.exports = mongoose.model('DsaProgress', dsaProgressSchema)
