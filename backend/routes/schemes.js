import express from 'express';
import CitizenProfile from '../models/CitizenProfile.js';
import GovernmentScheme from '../models/GovernmentScheme.js';
import { authenticate } from '../middleware/authenticate.js';
import { groupSchemeMatches } from '../services/schemeMatching.js';

const router = express.Router();

function isDatabaseReady(req, res, next) {
  if (req.app.locals.mongoReady !== true) {
    return res.status(503).json({
      error: 'Scheme discovery is unavailable. Configure MONGODB_URI and ensure MongoDB is reachable.',
    });
  }
  return next();
}

router.get('/', isDatabaseReady, async (req, res, next) => {
  try {
    const schemes = await GovernmentScheme.find().sort({ name: 1 }).lean();
    return res.json({ success: true, schemes });
  } catch (error) {
    return next(error);
  }
});

router.get('/matches', authenticate, isDatabaseReady, async (req, res, next) => {
  try {
    const profile = await CitizenProfile.findOne({ email: req.userEmail }).lean();
    if (!profile) {
      return res.status(409).json({ error: 'Complete your profile before discovering schemes.' });
    }
    const schemes = await GovernmentScheme.find().sort({ name: 1 }).lean();
    return res.json({ success: true, ...groupSchemeMatches(schemes, profile) });
  } catch (error) {
    return next(error);
  }
});

router.patch('/:schemeId/favorite', authenticate, isDatabaseReady, async (req, res, next) => {
  const { schemeId } = req.params;
  if (!/^[a-z0-9-]+$/.test(schemeId) || typeof req.body?.saved !== 'boolean') {
    return res.status(400).json({ error: 'Provide a valid scheme ID and saved boolean.' });
  }

  try {
    const schemeExists = await GovernmentScheme.exists({ schemeId });
    if (!schemeExists) {
      return res.status(404).json({ error: 'Scheme not found.' });
    }

    const profile = await CitizenProfile.findOneAndUpdate(
      { email: req.userEmail },
      req.body.saved
        ? { $addToSet: { favoriteSchemeIds: schemeId } }
        : { $pull: { favoriteSchemeIds: schemeId } },
      { new: true, projection: { favoriteSchemeIds: 1 } },
    ).lean();
    if (!profile) {
      return res.status(409).json({ error: 'Save your profile before saving favorite schemes.' });
    }
    return res.json({ success: true, favoriteSchemeIds: profile.favoriteSchemeIds });
  } catch (error) {
    return next(error);
  }
});

router.put('/:schemeId/checklist', authenticate, isDatabaseReady, async (req, res, next) => {
  const { schemeId } = req.params;
  const { completedDocuments } = req.body || {};
  if (!/^[a-z0-9-]+$/.test(schemeId) || !Array.isArray(completedDocuments)) {
    return res.status(400).json({ error: 'Provide a valid scheme ID and document checklist.' });
  }

  try {
    const scheme = await GovernmentScheme.findOne({ schemeId }).select('documents').lean();
    if (!scheme) {
      return res.status(404).json({ error: 'Scheme not found.' });
    }
    if (
      completedDocuments.some((document) => !scheme.documents.includes(document))
      || new Set(completedDocuments).size !== completedDocuments.length
    ) {
      return res.status(400).json({ error: 'Checklist items must match this scheme’s required documents.' });
    }

    const profile = await CitizenProfile.findOneAndUpdate(
      { email: req.userEmail },
      { $set: { [`documentChecklist.${schemeId}`]: completedDocuments } },
      { new: true, projection: { documentChecklist: 1 } },
    ).lean();
    if (!profile) {
      return res.status(409).json({ error: 'Save your profile before updating document checklists.' });
    }

    const checklist = profile.documentChecklist instanceof Map
      ? profile.documentChecklist.get(schemeId) || []
      : profile.documentChecklist?.[schemeId] || [];
    return res.json({ success: true, completedDocuments: checklist });
  } catch (error) {
    return next(error);
  }
});

export default router;
