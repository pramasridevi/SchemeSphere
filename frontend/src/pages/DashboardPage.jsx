import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { 
  Compass, 
  LogOut, 
  User, 
  MapPin, 
  CheckCircle2, 
  Tag, 
  ArrowRight,
  ShieldCheck,
  Sparkles,
  SlidersHorizontal,
  RefreshCw,
  Search,
  Pencil,
  Heart
} from 'lucide-react';
import SchemeModal from '../components/SchemeModal';
import EligibilityProfileForm from '../components/EligibilityProfileForm';
import {
  getCitizenProfile,
  getSchemeMatches,
  saveCitizenProfile,
  setSchemeFavorite,
  updateSchemeChecklist,
} from '../services/schemeApi';
import LanguagePicker from '../components/LanguagePicker';

const profileStates = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
  'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka',
  'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram',
  'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
  'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry',
];

const emptyMatchGroups = { recommendations: [], eligible: [], potentiallyEligible: [], notEligible: [] };
const emptySchemeAnswers = {
  pmKisanLandholding: 'unknown',
  pmKisanExclusion: 'unknown',
  pmSvanidhiStreetVendor: 'unknown',
  pmSvanidhiNotifiedArea: 'unknown',
  pmSvanidhiVendorProof: 'unknown',
};

function toProfileDraft(profile, user) {
  return {
    fullName: profile?.fullName || user?.name || '',
    age: profile?.age ? String(profile.age) : '',
    gender: profile?.gender || '',
    state: profile?.state || user?.state || '',
    district: profile?.district || user?.district || '',
    occupation: profile?.occupation || '',
    annualIncome: profile?.annualIncome === undefined ? '' : String(profile.annualIncome),
    category: profile?.category || user?.category || '',
    education: profile?.education || '',
    familyDetails: profile?.familyDetails || '',
    interests: Array.isArray(profile?.interests) ? profile.interests : [],
    schemeAnswers: { ...emptySchemeAnswers, ...(profile?.schemeAnswers || {}) },
  };
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const userJson = localStorage.getItem('schemeSphereUser');
      return userJson ? JSON.parse(userJson) : null;
    } catch {
      return null;
    }
  });
  const [selectedScheme, setSelectedScheme] = useState(null);
  const [citizenProfile, setCitizenProfile] = useState(null);
  const [matchGroups, setMatchGroups] = useState(emptyMatchGroups);
  const [profileDraft, setProfileDraft] = useState(() => toProfileDraft(null, currentUser));
  const [profileError, setProfileError] = useState('');
  const [profileMessage, setProfileMessage] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isEditingProfile, setIsEditingProfile] = useState(() => !currentUser?.profileCompleted);
  const [isLoadingSchemes, setIsLoadingSchemes] = useState(true);
  const [schemeError, setSchemeError] = useState('');
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);

  const [selectedStatus, setSelectedStatus] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (!currentUser) {
      navigate('/login');
      return undefined;
    }

    let active = true;
    async function loadProfileAndMatches() {
      setIsLoadingSchemes(true);
      setSchemeError('');
      const profileResult = await getCitizenProfile();
      if (!active) return;
      if (!profileResult.success) {
        setSchemeError(profileResult.error || t('dashboard.loadError'));
        setIsLoadingSchemes(false);
        return;
      }

      const profile = profileResult.profile;
      setCitizenProfile(profile);
      setProfileDraft(toProfileDraft(profile, currentUser));
      setIsEditingProfile(!profile);
      if (!profile) {
        setMatchGroups(emptyMatchGroups);
        setIsLoadingSchemes(false);
        return;
      }

      const matchesResult = await getSchemeMatches();
      if (!active) return;
      if (matchesResult.success) {
        setMatchGroups(matchesResult);
      } else {
        setSchemeError(matchesResult.error || t('dashboard.loadError'));
      }
      setIsLoadingSchemes(false);
    }

    loadProfileAndMatches().catch(() => {
      if (!active) return;
      setSchemeError(t('dashboard.loadError'));
      setIsLoadingSchemes(false);
    });
    return () => { active = false; };
  }, [currentUser, navigate, t]);

  const handleLogout = () => {
    localStorage.removeItem('schemeSphereUser');
    localStorage.removeItem('schemeSphereToken');
    setCurrentUser(null);
    navigate('/login');
  };

  const handleProfileSave = async (event) => {
    event.preventDefault();
    setProfileError('');
    setProfileMessage('');
    setIsSavingProfile(true);

    const result = await saveCitizenProfile(profileDraft);
    if (result.success && result.profile) {
      const profile = result.profile;
      setCitizenProfile(profile);
      setProfileDraft(toProfileDraft(profile, currentUser));
      const updatedUser = {
        ...currentUser,
        name: profile.fullName,
        state: profile.state,
        category: profile.category,
        profileCompleted: true,
      };
      setCurrentUser(updatedUser);
      localStorage.setItem('schemeSphereUser', JSON.stringify(updatedUser));
      setProfileMessage(t('dashboard.saved'));
      setIsEditingProfile(false);
      setSchemeError('');
      setIsLoadingSchemes(true);
      const matchesResult = await getSchemeMatches();
      if (matchesResult.success) {
        setMatchGroups(matchesResult);
      } else {
        setSchemeError(matchesResult.error || t('dashboard.loadError'));
      }
      setIsLoadingSchemes(false);
    } else {
      setProfileError(result.error || t('dashboard.saveError'));
      if (result.fieldErrors) {
        setProfileError(`${result.error || t('dashboard.saveError')} ${Object.values(result.fieldErrors).join(' ')}`);
      }
    }
    setIsSavingProfile(false);
  };

  const handleProfileEdit = () => {
    setProfileDraft(toProfileDraft(citizenProfile, currentUser));
    setProfileError('');
    setProfileMessage('');
    setIsEditingProfile(true);
  };

  const handleProfileCancel = () => {
    setProfileDraft(toProfileDraft(citizenProfile, currentUser));
    setProfileError('');
    setProfileMessage('');
    setIsEditingProfile(!citizenProfile);
  };

  const handleProfileEditClick = () => {
    if (!isEditingProfile) {
      handleProfileEdit();
      return;
    }

    document.getElementById('eligibilityState')?.focus();
  };

  if (!currentUser) return null;

  const profileCompletion = [
    Boolean(citizenProfile?.fullName),
    Boolean(citizenProfile?.age),
    Boolean(citizenProfile?.gender),
    Boolean(citizenProfile?.state),
    Boolean(citizenProfile?.district),
    Boolean(citizenProfile?.occupation),
    citizenProfile?.annualIncome !== undefined,
    Boolean(citizenProfile?.category),
    Boolean(citizenProfile?.education),
    Boolean(citizenProfile?.familyDetails),
  ].filter(Boolean).length;
  const allMatches = [...(matchGroups.recommendations || []), ...(matchGroups.notEligible || [])];
  const filteredMatches = allMatches.filter((scheme) => {
    const matchesSearch = [scheme.name, scheme.category, scheme.benefit, scheme.description]
      .some((value) => value?.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesStatus = selectedStatus === 'all' || scheme.eligibilityStatus === selectedStatus;
    return matchesSearch && matchesStatus && (!showFavoritesOnly || scheme.isFavorite);
  });
  const recommendedMatches = filteredMatches.filter((scheme) => scheme.eligibilityStatus !== 'not_eligible');
  const notEligibleMatches = filteredMatches.filter((scheme) => scheme.eligibilityStatus === 'not_eligible');
  const displayName = citizenProfile?.fullName || currentUser.name;

  const updateMatchState = (schemeId, patch) => {
    const updateList = (items) => items.map((item) => item.schemeId === schemeId ? { ...item, ...patch } : item);
    setSelectedScheme((previous) => (
      previous?.schemeId === schemeId ? { ...previous, ...patch } : previous
    ));
    setMatchGroups((previous) => ({
      ...previous,
      recommendations: updateList(previous.recommendations || []),
      eligible: updateList(previous.eligible || []),
      potentiallyEligible: updateList(previous.potentiallyEligible || []),
      notEligible: updateList(previous.notEligible || []),
    }));
  };

  const handleFavorite = async (scheme) => {
    const result = await setSchemeFavorite(scheme.schemeId, !scheme.isFavorite);
    if (!result.success) {
      setSchemeError(result.error || t('dashboard.actionError'));
      return;
    }
    updateMatchState(scheme.schemeId, { isFavorite: result.favoriteSchemeIds.includes(scheme.schemeId) });
  };

  const handleChecklistChange = async (scheme, completedDocuments) => {
    const result = await updateSchemeChecklist(scheme.schemeId, completedDocuments);
    if (!result.success) {
      setSchemeError(result.error || t('dashboard.actionError'));
      return;
    }
    updateMatchState(scheme.schemeId, { completedDocuments: result.completedDocuments });
  };

  const renderSchemeCard = (scheme) => (
    <div key={scheme.schemeId} className="bg-white rounded-2xl p-6 border border-slate-200/90 shadow-sm flex flex-col justify-between">
      <div>
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-teal-50 text-teal-800 text-[11px] font-bold border border-teal-200">
              <Tag className="w-3 h-3" />
              {t(`categories.${scheme.category === 'Financial Assistance' ? 'financial' : scheme.category.toLowerCase()}`)}
            </span>
            <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
              scheme.eligibilityStatus === 'eligible' ? 'bg-emerald-50 text-emerald-800'
                : scheme.eligibilityStatus === 'not_eligible' ? 'bg-rose-50 text-rose-800'
                  : 'bg-amber-50 text-amber-800'
            }`}>
              {t(`eligibility.${scheme.eligibilityStatus}`)}
            </span>
          </div>
          <button type="button" onClick={() => handleFavorite(scheme)} aria-label={t(scheme.isFavorite ? 'eligibility.removeFavorite' : 'eligibility.addFavorite')} className="rounded-lg p-2 text-rose-600 hover:bg-rose-50">
            <Heart className={`h-4 w-4 ${scheme.isFavorite ? 'fill-current' : ''}`} />
          </button>
        </div>
        <h3 className="text-base font-bold text-slate-900 mb-2">{scheme.name}</h3>
        <p className="my-2.5 p-2 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-900 text-xs font-semibold">{scheme.benefit}</p>
        <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed mb-3">{scheme.description}</p>
        <p className="text-xs text-slate-700">
          {scheme.ineligibilityReasons?.length
            ? scheme.ineligibilityReasons.join(' ')
            : scheme.recommendationReason}
        </p>
        {scheme.missingInformation?.length > 0 && (
          <div className="mt-3 rounded-xl bg-amber-50 p-3 text-xs text-amber-900">
            <p className="font-bold">{t('eligibility.missingInformation')}</p>
            <ul className="mt-1 list-disc pl-4">
              {scheme.missingInformation.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </div>
        )}
      </div>
      <div className="pt-4 mt-4 border-t border-slate-100 flex justify-end">
        <button onClick={() => setSelectedScheme(scheme)} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-white bg-slate-900 hover:bg-teal-700 rounded-lg transition-colors">
          <span>{t('dashboard.view')}</span>
          <ArrowRight className="w-3 h-3 text-teal-300" />
        </button>
      </div>
    </div>
  );
  const formattedIncome = citizenProfile
    ? new Intl.NumberFormat(undefined, { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(citizenProfile.annualIncome)
    : '';
  const profileDetails = citizenProfile ? [
    [t('profileForm.fullName'), citizenProfile.fullName],
    [t('profileForm.age'), citizenProfile.age],
    [t('profileForm.gender'), citizenProfile.gender],
    [t('profileForm.state'), citizenProfile.state],
    [t('profileForm.district'), citizenProfile.district],
    [t('profileForm.occupation'), citizenProfile.occupation],
    [t('profileForm.annualIncome'), formattedIncome],
    [t('profileForm.category'), citizenProfile.category],
    [t('profileForm.education'), citizenProfile.education],
  ] : [];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col selection:bg-teal-500 selection:text-white">
      
      {/* Dashboard Header Bar */}
      <header className="bg-white border-b border-slate-200/80 sticky top-0 z-40 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          
          {/* Logo & Platform Tag */}
          <div className="flex items-center gap-6">
            <Link to="/" className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-slate-900 via-blue-900 to-teal-600 flex items-center justify-center text-white shadow-sm">
                <Compass className="w-4 h-4 text-teal-300" />
              </div>
              <span className="text-lg font-extrabold tracking-tight text-slate-900">
                Scheme<span className="text-teal-600">Sphere</span>
              </span>
            </Link>

            <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-md bg-teal-50 border border-teal-200 text-teal-800 text-xs font-semibold">
              {t('dashboard.finder')}
            </span>
          </div>

          {/* User Profile & Actions */}
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="text-xs font-semibold text-slate-600 hover:text-slate-900 px-3 py-1.5 rounded-lg hover:bg-slate-100 transition-colors hidden md:inline-block"
            >
              {t('auth.backHome')}
            </Link>

            <LanguagePicker />

            {/* User Pill */}
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200">
              <div className="w-6 h-6 rounded-lg bg-teal-600 text-white flex items-center justify-center text-xs font-bold">
                <User className="w-3.5 h-3.5" />
              </div>
              <span className="text-xs font-bold text-slate-800 max-w-[120px] truncate">
                {displayName}
              </span>
            </div>

            {/* Logout Button */}
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl transition-colors"
              title={t('dashboard.logoutTitle')}
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t('dashboard.logout')}</span>
            </button>
          </div>

        </div>
      </header>

      {/* Main Dashboard Workspace */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1 space-y-8 w-full">
        
        {/* Welcome Banner */}
        <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-teal-900 rounded-3xl p-6 sm:p-8 text-white relative overflow-hidden shadow-xl shadow-slate-900/10">
          <div className="absolute top-0 right-0 w-80 h-80 bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />
          
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-teal-500/20 text-teal-300 text-xs font-semibold border border-teal-500/30">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{t('dashboard.finder')}</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
                {t('dashboard.greeting', { name: displayName })}
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 max-w-xl leading-relaxed">
                {t('dashboard.allIndia')}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/#ai-assistant"
                className="inline-flex items-center gap-2 rounded-xl border border-teal-300/40 bg-teal-500/15 px-4 py-2 text-sm font-bold text-teal-100 hover:bg-teal-500/25"
              >
                <Sparkles className="h-4 w-4" />
                {t('assistant.start')}
              </Link>
              <div className="px-4 py-2 rounded-2xl bg-white/10 backdrop-blur-md border border-white/10 text-left">
                <span className="text-[10px] text-teal-300 uppercase tracking-wider block font-semibold">{t('dashboard.state')}</span>
                <span className="text-sm font-bold text-white flex items-center gap-1 mt-0.5">
                  <MapPin className="w-3.5 h-3.5 text-teal-400" />
                  {citizenProfile?.state || t('dashboard.selectState')}
                </span>
              </div>

              <div className="px-4 py-2 rounded-2xl bg-white/10 backdrop-blur-md border border-white/10 text-left">
                <span className="text-[10px] text-teal-300 uppercase tracking-wider block font-semibold">{t('dashboard.category')}</span>
                <span className="text-sm font-bold text-white block mt-0.5">
                  {citizenProfile?.category || t('dashboard.notSpecified')}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* 4 Quick Overview Stat Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          
          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-sm">
            <div className="flex items-center justify-between text-xs text-slate-500 font-semibold mb-2">
              <span>{t('dashboard.schemesShown')}</span>
              <span className="w-2 h-2 rounded-full bg-teal-500"></span>
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-slate-900">{allMatches.length}</div>
            <p className="text-[11px] text-teal-700 font-medium mt-1">{t('dashboard.filtersHint')}</p>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-sm">
            <div className="flex items-center justify-between text-xs text-slate-500 font-semibold mb-2">
              <span>{t('dashboard.eligibleSchemes')}</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-emerald-600">{matchGroups.eligible?.length || 0}</div>
            <p className="text-[11px] text-slate-500 mt-1">{t('eligibility.ruleBased')}</p>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-sm">
            <div className="flex items-center justify-between text-xs text-slate-500 font-semibold mb-2">
              <span>{t('dashboard.favorites')}</span>
              <Heart className="w-4 h-4 text-rose-600" />
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-slate-900">{allMatches.filter((scheme) => scheme.isFavorite).length}</div>
            <p className="text-[11px] text-rose-700 font-medium mt-1">{t('dashboard.savedSchemes')}</p>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-sm">
            <div className="flex items-center justify-between text-xs text-slate-500 font-semibold mb-2">
              <span>{t('dashboard.personalization')}</span>
              <CheckCircle2 className="w-4 h-4 text-teal-600" />
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-slate-900">{profileCompletion} / 10</div>
            <p className="text-[11px] text-teal-700 font-medium mt-1">{t('dashboard.completeProfile')}</p>
          </div>

        </div>

        {/* AI Eligibility Finder Filter Controls */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-teal-50 flex items-center justify-center text-teal-700">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">{t('dashboard.engine')}</h3>
                <p className="text-xs text-slate-500">{t('dashboard.fineTune')}</p>
              </div>
            </div>

            <button
              onClick={() => {
                setSearchQuery('');
                setSelectedStatus('all');
                setShowFavoritesOnly(false);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-lg transition-colors self-start sm:self-auto"
            >
              <RefreshCw className="w-3 h-3" />
              <span>{t('dashboard.reset')}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* Search Box */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('dashboard.search')}
                className="w-full pl-9 pr-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-slate-400 shrink-0" />
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="w-full px-3 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500 font-medium text-slate-700"
              >
                <option value="all">{t('eligibility.allStatuses')}</option>
                <option value="eligible">{t('eligibility.eligible')}</option>
                <option value="potentially_eligible">{t('eligibility.potentially_eligible')}</option>
                <option value="not_eligible">{t('eligibility.not_eligible')}</option>
              </select>
            </div>

            <label className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700">
              <input type="checkbox" checked={showFavoritesOnly} onChange={(event) => setShowFavoritesOnly(event.target.checked)} />
              {t('dashboard.favoritesOnly')}
            </label>
          </div>
        </div>

        {/* Recommended Schemes Section */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                {t('dashboard.governmentSchemes', { count: filteredMatches.length })}
              </h2>
              <p className="text-xs text-slate-500">
                {t('dashboard.allIndia')}
              </p>
            </div>

            <Link
              to="/#schemes"
              className="text-xs font-semibold text-teal-700 hover:text-teal-800 hover:underline flex items-center gap-1"
            >
              <span>{t('dashboard.exploreAll')}</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          {schemeError && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{schemeError}</p>}
          {isLoadingSchemes ? (
            <p className="py-8 text-center text-sm text-slate-500">{t('dashboard.loadingSchemes')}</p>
          ) : (
            <>
              {recommendedMatches.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {recommendedMatches.map(renderSchemeCard)}
                </div>
              )}
              {notEligibleMatches.length > 0 && (
                <section className="space-y-3">
                  <h3 className="text-base font-bold text-slate-800">{t('eligibility.notEligibleTitle')}</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {notEligibleMatches.map(renderSchemeCard)}
                  </div>
                </section>
              )}
            </>
          )}

          {!isLoadingSchemes && filteredMatches.length === 0 && (
            <div className="text-center py-12 bg-white rounded-2xl border border-slate-200">
              <p className="text-sm font-semibold text-slate-700">{schemeError ? t('dashboard.noRecommendations') : t('dashboard.empty')}</p>
            </div>
          )}
        </div>

        <section id="profile" className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/90 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-6">
            <div>
              <div className="inline-flex items-center gap-2 text-teal-700 mb-2">
                <div className="w-9 h-9 rounded-xl bg-teal-50 flex items-center justify-center">
                  <User className="w-4 h-4" />
                </div>
                <span className="text-xs font-bold uppercase tracking-wide">{t('dashboard.profile')}</span>
              </div>
              <h2 className="text-xl font-bold text-slate-900">
                {t('dashboard.personalize')}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {t('dashboard.profileDescription')}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="shrink-0 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">
                {t('dashboard.profileCompletion', { count: profileCompletion })}
              </span>
              <button
                type="button"
                onClick={handleProfileEditClick}
                aria-label={t('dashboard.edit')}
                title={t('dashboard.edit')}
                className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:border-teal-300 hover:bg-teal-50 hover:text-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                <Pencil className="w-4 h-4" />
              </button>
            </div>
          </div>

          {!isEditingProfile && citizenProfile ? (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
                  <p className="text-xs font-semibold text-slate-500">{t('dashboard.email')}</p>
                  <p className="mt-1 text-sm font-bold text-slate-900 break-all">{currentUser.email}</p>
                </div>
                {profileDetails.map(([label, value]) => (
                  <div key={label} className="rounded-xl bg-slate-50 border border-slate-200 p-4">
                    <p className="text-xs font-semibold text-slate-500">{label}</p>
                    <p className="mt-1 text-sm font-bold text-slate-900">{value}</p>
                  </div>
                ))}
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 sm:col-span-2">
                  <p className="text-xs font-semibold text-slate-500">{t('profileForm.familyDetails')}</p>
                  <p className="mt-1 text-sm text-slate-800">{citizenProfile.familyDetails}</p>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 sm:col-span-2">
                  <p className="text-xs font-semibold text-slate-500">{t('dashboard.interests')}</p>
                  {citizenProfile.interests?.length ? (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {citizenProfile.interests.map((interest) => (
                        <span key={interest} className="rounded-full bg-teal-50 border border-teal-200 px-3 py-1 text-xs font-semibold text-teal-800">{interest}</span>
                      ))}
                    </div>
                  ) : <p className="mt-1 text-sm text-slate-600">{t('dashboard.noInterests')}</p>}
                </div>
              </div>
              {profileMessage && <p role="status" className="text-sm font-medium text-emerald-700">{profileMessage}</p>}
            </div>
          ) : (
          <div className="space-y-4">
            <EligibilityProfileForm
              profile={profileDraft}
              states={profileStates}
              errors={profileError ? { form: profileError } : {}}
              saving={isSavingProfile}
              onChange={setProfileDraft}
              onSubmit={handleProfileSave}
            />
            {citizenProfile && (
              <button type="button" onClick={handleProfileCancel} disabled={isSavingProfile} className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">
                {t('dashboard.cancel')}
              </button>
            )}
          </div>
          )}
        </section>

      </main>

      {/* Footer */}
      <footer className="py-5 text-center text-xs text-slate-400 bg-white border-t border-slate-200/80 mt-12">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>{t('dashboard.footer')}</span>
          <Link to="/" className="text-teal-700 font-semibold hover:underline">
            {t('dashboard.backPortal')}
          </Link>
        </div>
      </footer>

      {/* Modal Dialog for Scheme View Details */}
      {selectedScheme && (
        <SchemeModal 
          scheme={selectedScheme} 
          onClose={() => setSelectedScheme(null)}
          onFavorite={() => handleFavorite(selectedScheme)}
          onChecklistChange={(completedDocuments) => handleChecklistChange(selectedScheme, completedDocuments)}
        />
      )}

    </div>
  );
}
