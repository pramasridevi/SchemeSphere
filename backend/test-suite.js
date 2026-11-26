import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import authRoutes from './routes/auth.js';
import { getUsers, saveUsers, findUserByEmail } from './data/db.js';
import { officialSchemeCatalog } from './data/schemeCatalog.js';
import { groupSchemeMatches, matchSchemeToProfile } from './services/schemeMatching.js';
import { validateProfile } from './utils/profileValidation.js';

function dispatch(method, url, body = {}, headers = {}) {
  return new Promise((resolve) => {
    let statusCode = 200;
    const req = {
      method: method.toUpperCase(),
      url,
      baseUrl: '/api/auth',
      originalUrl: `/api/auth${url}`,
      headers: { 'content-type': 'application/json', ...headers },
      body,
    };

    const res = {
      statusCode: 200,
      status(code) {
        statusCode = code;
        this.statusCode = code;
        return this;
      },
      setHeader() {
        return this;
      },
      json(data) {
        resolve({ status: statusCode, data });
        return this;
      },
      send(data) {
        resolve({ status: statusCode, data });
        return this;
      },
    };

    authRoutes(req, res, (error) => {
      resolve({
        status: error ? 500 : 404,
        data: { error: error?.message || 'Endpoint not found' },
      });
    });
  });
}

async function runTests() {
  console.log('============================================================');
  console.log('🧪 SchemeSphere Email and Password Authentication Tests');
  console.log('============================================================\n');

  const originalUsers = getUsers();
  saveUsers([]);

  let passedCount = 0;
  let failedCount = 0;

  function assert(condition, testName) {
    if (condition) {
      console.log(`✅ [PASS] ${testName}`);
      passedCount++;
    } else {
      console.error(`❌ [FAIL] ${testName}`);
      failedCount++;
    }
  }

  try {
    const completeProfile = {
      occupation: 'Farmer',
      interests: ['Agriculture'],
      schemeAnswers: {
        pmKisanLandholding: 'yes',
        pmKisanExclusion: 'no',
        pmSvanidhiStreetVendor: 'no',
        pmSvanidhiNotifiedArea: 'unknown',
        pmSvanidhiVendorProof: 'unknown',
      },
    };
    const kisanMatch = matchSchemeToProfile(officialSchemeCatalog[0], {
      ...completeProfile,
      favoriteSchemeIds: ['pm-kisan'],
      documentChecklist: { 'pm-kisan': ['Aadhaar details for e-KYC'] },
    });
    assert(kisanMatch.eligibilityStatus === 'eligible', 'PM-KISAN is eligible only when required answers satisfy its rules');
    assert(kisanMatch.isFavorite === true, 'Scheme matching includes persisted favorite state');
    assert(
      kisanMatch.completedDocuments[0] === 'Aadhaar details for e-KYC',
      'Scheme matching includes the saved document checklist',
    );

    const missingAnswerMatch = matchSchemeToProfile(officialSchemeCatalog[0], {
      ...completeProfile,
      schemeAnswers: { pmKisanLandholding: 'unknown', pmKisanExclusion: 'no' },
    });
    assert(
      missingAnswerMatch.eligibilityStatus === 'potentially_eligible'
      && missingAnswerMatch.missingInformation.length === 1,
      'Unknown eligibility answers produce a potentially eligible result and missing information'
    );

    const failedRuleMatch = matchSchemeToProfile(officialSchemeCatalog[0], {
      ...completeProfile,
      schemeAnswers: { ...completeProfile.schemeAnswers, pmKisanLandholding: 'no' },
    });
    assert(
      failedRuleMatch.eligibilityStatus === 'not_eligible'
      && failedRuleMatch.ineligibilityReasons.length === 1,
      'A known failed eligibility rule produces a not-eligible result'
    );
    assert(
      failedRuleMatch.recommendationReason === failedRuleMatch.ineligibilityReasons.join(' '),
      'Not-eligible results explain the failed rule instead of showing a relevance message',
    );

    const svanidhiMatch = matchSchemeToProfile(officialSchemeCatalog[1], {
      occupation: 'Street vendor',
      schemeAnswers: {
        pmSvanidhiStreetVendor: 'yes',
        pmSvanidhiNotifiedArea: 'yes',
        pmSvanidhiVendorProof: 'certificate',
      },
    });
    assert(
      svanidhiMatch.eligibilityStatus === 'eligible',
      'PM SVANidhi requires vendor, notified-area, and acceptable documentation answers',
    );

    const matchingGroups = groupSchemeMatches(
      [...officialSchemeCatalog, officialSchemeCatalog[0]],
      completeProfile,
    );
    assert(
      matchingGroups.recommendations.length + matchingGroups.notEligible.length === 2,
      'Scheme recommendation output deduplicates repeated scheme records'
    );
    assert(
      matchingGroups.eligible[0]?.schemeId === 'pm-kisan'
      && matchingGroups.notEligible[0]?.schemeId === 'pm-svanidhi',
      'Recommendations and not-eligible schemes are grouped by their rule results'
    );

    const validProfile = validateProfile({
      fullName: 'Test Citizen', age: 30, gender: 'Prefer not to say', state: 'Maharashtra',
      district: 'Pune', occupation: 'Farmer', annualIncome: 200000, category: 'General',
      education: 'Secondary', familyDetails: 'Two adults', interests: ['Agriculture'],
      schemeAnswers: completeProfile.schemeAnswers,
    });
    assert(Object.keys(validProfile.errors).length === 0, 'Valid scheme answers and interests pass profile validation');
    const missingIncome = validateProfile({
      fullName: 'Test Citizen', age: 30, gender: 'Prefer not to say', state: 'Maharashtra',
      district: 'Pune', occupation: 'Farmer', annualIncome: '', category: 'General',
      education: 'Secondary', familyDetails: 'Two adults',
    });
    assert(Boolean(missingIncome.errors.annualIncome), 'Blank annual family income is rejected');
    const invalidAnswers = validateProfile({
      fullName: 'Test Citizen', age: 30, gender: 'Prefer not to say', state: 'Maharashtra',
      district: 'Pune', occupation: 'Farmer', annualIncome: 200000, category: 'General',
      education: 'Secondary', familyDetails: 'Two adults',
      schemeAnswers: { pmKisanLandholding: 'maybe' },
    });
    assert(Boolean(invalidAnswers.errors['schemeAnswers.pmKisanLandholding']), 'Unknown enum answers are rejected by profile validation');

    const email = 'citizen@example.com';
    const password = 'SecurePassword123!';

    const missingName = await dispatch('POST', '/register', {
      email,
      password,
    });
    assert(missingName.status === 400, 'Registration requires a full name');

    const shortPassword = await dispatch('POST', '/register', {
      name: 'Citizen Example',
      email,
      password: 'short',
    });
    assert(shortPassword.status === 400, 'Registration rejects passwords shorter than 8 characters');

    const invalidEmail = await dispatch('POST', '/register', {
      name: 'Citizen Example',
      email: 'not-an-email',
      password,
    });
    assert(invalidEmail.status === 400, 'Registration rejects invalid email addresses');

    const registration = await dispatch('POST', '/register', {
      name: 'Citizen Example',
      email: ' Citizen@Example.com ',
      password,
    });
    const user = findUserByEmail(email);
    assert(registration.status === 201 && registration.data.success, 'Registration creates an account without OTP');
    assert(registration.data.email === email && user?.isVerified, 'Registration normalizes email and activates account');
    assert(user && await bcrypt.compare(password, user.password), 'Registration stores a bcrypt-hashed password');

    const duplicate = await dispatch('POST', '/register', {
      name: 'Citizen Example',
      email,
      password,
    });
    assert(duplicate.status === 409, 'Duplicate registration is rejected');

    const missingPassword = await dispatch('POST', '/login', { email });
    assert(missingPassword.status === 400, 'Login requires a password');

    const unknownUser = await dispatch('POST', '/login', {
      email: 'unknown@example.com',
      password,
    });
    assert(unknownUser.status === 404 && unknownUser.data.notRegistered, 'Login rejects unknown accounts');

    const incorrectPassword = await dispatch('POST', '/login', {
      email,
      password: 'IncorrectPassword123',
    });
    assert(incorrectPassword.status === 401, 'Login rejects an incorrect password');

    const login = await dispatch('POST', '/login', { email, password });
    assert(login.status === 200 && login.data.success, 'Valid credentials log in without OTP');
    assert(login.data.user?.email === email && typeof login.data.token === 'string', 'Successful login returns user and session token');

    const decodedToken = jwt.verify(
      login.data.token,
      process.env.JWT_SECRET || 'schemesphere_super_secret_jwt_key_2026'
    );
    assert(decodedToken.email === email, 'Login token contains the authenticated email');

    const unauthenticatedProfile = await dispatch('PUT', '/profile', {
      state: 'Maharashtra',
      interests: ['Agriculture'],
    });
    assert(unauthenticatedProfile.status === 401, 'Profile updates require authentication');

    const invalidPhone = await dispatch('PUT', '/profile', {
      name: 'Citizen Example',
      state: 'Maharashtra',
      phone: '123',
      interests: ['Agriculture'],
    }, { authorization: `Bearer ${login.data.token}` });
    assert(invalidPhone.status === 400, 'Profile rejects invalid optional mobile numbers');

    const profileUpdate = await dispatch('PUT', '/profile', {
      name: 'Updated Citizen Name',
      state: 'Maharashtra',
      district: 'Pune',
      phone: '+91 9876543210',
      interests: ['Agriculture', 'Education'],
      aadhaar: 'must-not-be-saved',
    }, { authorization: `Bearer ${login.data.token}` });
    const updatedUser = findUserByEmail(email);
    assert(profileUpdate.status === 200 && profileUpdate.data.success, 'Authenticated user can save profile preferences');
    assert(
      updatedUser.state === 'Maharashtra'
      && updatedUser.name === 'Updated Citizen Name'
      && updatedUser.district === 'Pune'
      && updatedUser.phone === '+91 9876543210'
      && updatedUser.interests.includes('Agriculture')
      && updatedUser.profileCompleted,
      'State, district, optional phone, and interests are persisted'
    );
    assert(!Object.hasOwn(updatedUser, 'aadhaar'), 'Identity document details are not saved');

    const originalVercel = process.env.VERCEL;
    process.env.VERCEL = '1';
    const missingProductionDatabase = await dispatch('POST', '/register', {
      name: 'Serverless Citizen',
      email: 'serverless@example.com',
      password,
    });
    if (originalVercel === undefined) {
      delete process.env.VERCEL;
    } else {
      process.env.VERCEL = originalVercel;
    }
    assert(
      missingProductionDatabase.status === 503,
      'Serverless registration requires persistent MongoDB instead of the local JSON store'
    );

    const oldOtpRoute = await dispatch('POST', '/send-login-otp', { email, password });
    assert(oldOtpRoute.status === 404, 'OTP authentication endpoints are removed');
  } catch (error) {
    console.error('Unexpected test error:', error);
    failedCount++;
  } finally {
    saveUsers(originalUsers);
  }

  console.log('\n============================================================');
  console.log(`📊 Test Results: ${passedCount} PASSED, ${failedCount} FAILED`);
  console.log('============================================================\n');
  process.exit(failedCount > 0 ? 1 : 0);
}

runTests();
