const mongoose = require('mongoose')

const skillSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  category: { type: String, trim: true, maxlength: 60, default: 'Other' },
  proficiency: {
    type: String,
    enum: ['Not specified', 'Beginner', 'Intermediate', 'Advanced'],
    default: 'Not specified',
  },
}, { _id: false })

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100,
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
  },
  passwordHash: {
    type: String,
    required: true,
    select: false,
  },
  skills: {
    type: [String],
    default: [],
  },
  skillDetails: {
    type: [skillSchema],
    default: [],
  },
  university: {
    type: String,
    trim: true,
    maxlength: 150,
  },
  degree: {
    type: String,
    trim: true,
    maxlength: 150,
  },
  graduationYear: {
    type: Number,
    min: 2000,
    max: 2100,
  },
  portfolioUrl: {
    type: String,
    trim: true,
    maxlength: 2048,
  },
  targetRole: {
    type: String,
    trim: true,
    maxlength: 150,
  },
  preferredLocation: {
    type: String,
    trim: true,
    maxlength: 150,
  },
  careerInterests: {
    type: [String],
    default: [],
  },
}, {
  timestamps: true,
})

module.exports = mongoose.model('User', userSchema)
