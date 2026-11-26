import mongoose from 'mongoose';

const userAccountSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
  password: { type: String, required: true },
  state: { type: String, default: '' },
  district: { type: String, default: '' },
  phone: { type: String, default: '' },
  interests: { type: [String], default: [] },
  profileCompleted: { type: Boolean, default: false },
  occupation: { type: String, default: '' },
  category: { type: String, default: '' },
  isVerified: { type: Boolean, default: true },
  verifiedAt: { type: String, default: '' },
}, { timestamps: true, versionKey: false });

export default mongoose.models.UserAccount
  || mongoose.model('UserAccount', userAccountSchema);
