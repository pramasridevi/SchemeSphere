import mongoose from 'mongoose';
import UserAccount from '../models/UserAccount.js';

function normalizeEmail(email) {
  return email.trim().toLowerCase();
}

function ensureStorageAvailable() {
  if (process.env.MONGODB_URI && mongoose.connection.readyState === 1) return;
  if (process.env.NODE_ENV !== 'production' && !process.env.VERCEL && !process.env.MONGODB_URI) return;

  const error = new Error('Authentication storage is unavailable. Configure MONGODB_URI and ensure MongoDB Atlas is reachable.');
  error.status = 503;
  throw error;
}

async function localStore() {
  if (process.env.NODE_ENV === 'production' || process.env.VERCEL) {
    ensureStorageAvailable();
  }
  return import('./db.js');
}

export async function findUserByEmail(email) {
  const normalizedEmail = normalizeEmail(email);
  if (process.env.MONGODB_URI) {
    ensureStorageAvailable();
    return UserAccount.findOne({ email: normalizedEmail }).lean();
  }

  const store = await localStore();
  return store.findUserByEmail(normalizedEmail);
}

export async function createUser(user) {
  if (process.env.MONGODB_URI) {
    ensureStorageAvailable();
    return new UserAccount(user).save();
  }

  const store = await localStore();
  return store.saveUser(user);
}

export async function saveUser(user) {
  if (process.env.MONGODB_URI) {
    ensureStorageAvailable();
    return UserAccount.findOneAndUpdate(
      { email: normalizeEmail(user.email) },
      { $set: user },
      { new: true, runValidators: true, upsert: true, setDefaultsOnInsert: true },
    ).lean();
  }

  const store = await localStore();
  return store.saveUser(user);
}
