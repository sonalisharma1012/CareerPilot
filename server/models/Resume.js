const mongoose = require('mongoose')

const contactSchema = new mongoose.Schema({
  name: { type: String, trim: true, maxlength: 100, default: '' },
  email: { type: String, trim: true, maxlength: 254, default: '' },
  phone: { type: String, trim: true, maxlength: 40, default: '' },
  location: { type: String, trim: true, maxlength: 150, default: '' },
  linkedin: { type: String, trim: true, maxlength: 2048, default: '' },
  portfolio: { type: String, trim: true, maxlength: 2048, default: '' },
}, { _id: false })

const educationSchema = new mongoose.Schema({
  school: { type: String, trim: true, maxlength: 150, default: '' },
  degree: { type: String, trim: true, maxlength: 150, default: '' },
  location: { type: String, trim: true, maxlength: 150, default: '' },
  startDate: { type: String, trim: true, maxlength: 40, default: '' },
  endDate: { type: String, trim: true, maxlength: 40, default: '' },
  details: { type: String, trim: true, maxlength: 2000, default: '' },
}, { _id: false })

const projectSchema = new mongoose.Schema({
  name: { type: String, trim: true, maxlength: 150, default: '' },
  description: { type: String, trim: true, maxlength: 3000, default: '' },
  technologies: { type: String, trim: true, maxlength: 300, default: '' },
  link: { type: String, trim: true, maxlength: 2048, default: '' },
}, { _id: false })

const experienceSchema = new mongoose.Schema({
  organization: { type: String, trim: true, maxlength: 150, default: '' },
  role: { type: String, trim: true, maxlength: 150, default: '' },
  location: { type: String, trim: true, maxlength: 150, default: '' },
  startDate: { type: String, trim: true, maxlength: 40, default: '' },
  endDate: { type: String, trim: true, maxlength: 40, default: '' },
  description: { type: String, trim: true, maxlength: 3000, default: '' },
}, { _id: false })

const certificationSchema = new mongoose.Schema({
  name: { type: String, trim: true, maxlength: 150, default: '' },
  issuer: { type: String, trim: true, maxlength: 150, default: '' },
  date: { type: String, trim: true, maxlength: 40, default: '' },
  credentialUrl: { type: String, trim: true, maxlength: 2048, default: '' },
}, { _id: false })

const resumeSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true,
    index: true,
  },
  contact: { type: contactSchema, default: () => ({}) },
  education: { type: [educationSchema], default: [] },
  skills: { type: [String], default: [] },
  projects: { type: [projectSchema], default: [] },
  experience: { type: [experienceSchema], default: [] },
  certifications: { type: [certificationSchema], default: [] },
}, { timestamps: true })

module.exports = mongoose.model('Resume', resumeSchema)
