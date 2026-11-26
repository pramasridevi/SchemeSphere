import { useTranslation } from 'react-i18next';

const interestOptions = [
  ['Agriculture', 'agriculture'],
  ['Education', 'education'],
  ['Healthcare', 'healthcare'],
  ['Employment', 'employment'],
  ['Women Empowerment', 'women'],
  ['Housing', 'housing'],
  ['Financial Assistance', 'financial'],
  ['Social Welfare', 'social'],
];
const genderOptions = [
  ['Female', 'genderFemale'],
  ['Male', 'genderMale'],
  ['Non-binary', 'genderNonBinary'],
  ['Prefer not to say', 'genderPreferNotToSay'],
];
const categoryOptions = [
  ['General', 'categoryGeneral'],
  ['OBC', 'categoryOBC'],
  ['SC', 'categorySC'],
  ['ST', 'categoryST'],
];
const educationOptions = [
  ['No formal education', 'educationNone'],
  ['Primary', 'educationPrimary'],
  ['Secondary', 'educationSecondary'],
  ['Higher secondary', 'educationHigherSecondary'],
  ['Diploma', 'educationDiploma'],
  ['Undergraduate', 'educationUndergraduate'],
  ['Postgraduate', 'educationPostgraduate'],
  ['Other', 'educationOther'],
];

export default function EligibilityProfileForm({
  profile,
  states,
  errors,
  saving,
  onChange,
  onSubmit,
}) {
  const { t } = useTranslation();
  const update = (key, value) => onChange({ ...profile, [key]: value });
  const updateAnswer = (key, value) => onChange({
    ...profile,
    schemeAnswers: { ...profile.schemeAnswers, [key]: value },
  });
  const fieldClass = 'w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500';
  const labelClass = 'block text-xs font-bold text-slate-700 mb-1.5';
  const answerOptions = (
    <>
      <option value="unknown">{t('profileForm.unknown')}</option>
      <option value="yes">{t('profileForm.yes')}</option>
      <option value="no">{t('profileForm.no')}</option>
    </>
  );
  const errorFor = (key) => errors[key] && (
    <p role="alert" className="mt-1 text-[11px] text-rose-600">{errors[key]}</p>
  );

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="eligibilityName" className={labelClass}>{t('profileForm.fullName')}</label>
          <input id="eligibilityName" required maxLength={100} value={profile.fullName} onChange={(event) => update('fullName', event.target.value)} className={fieldClass} />
          {errorFor('fullName')}
        </div>
        <div>
          <label htmlFor="eligibilityAge" className={labelClass}>{t('profileForm.age')}</label>
          <input id="eligibilityAge" type="number" min="1" max="120" required value={profile.age} onChange={(event) => update('age', event.target.value)} className={fieldClass} />
          {errorFor('age')}
        </div>
        <div>
          <label htmlFor="eligibilityGender" className={labelClass}>{t('profileForm.gender')}</label>
          <select id="eligibilityGender" required value={profile.gender} onChange={(event) => update('gender', event.target.value)} className={fieldClass}>
            <option value="">{t('profileForm.selectGender')}</option>
            {genderOptions.map(([value, key]) => <option key={value} value={value}>{t(`profileForm.${key}`)}</option>)}
          </select>
          {errorFor('gender')}
        </div>
        <div>
          <label htmlFor="eligibilityState" className={labelClass}>{t('profileForm.state')}</label>
          <select id="eligibilityState" required value={profile.state} onChange={(event) => update('state', event.target.value)} className={fieldClass}>
            <option value="">{t('profileForm.selectState')}</option>
            {states.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
          {errorFor('state')}
        </div>
        <div>
          <label htmlFor="eligibilityDistrict" className={labelClass}>{t('profileForm.district')}</label>
          <input id="eligibilityDistrict" required maxLength={100} value={profile.district} onChange={(event) => update('district', event.target.value)} className={fieldClass} />
          {errorFor('district')}
        </div>
        <div>
          <label htmlFor="eligibilityOccupation" className={labelClass}>{t('profileForm.occupation')}</label>
          <input id="eligibilityOccupation" required maxLength={100} value={profile.occupation} onChange={(event) => update('occupation', event.target.value)} className={fieldClass} />
          {errorFor('occupation')}
        </div>
        <div>
          <label htmlFor="eligibilityIncome" className={labelClass}>{t('profileForm.annualIncome')}</label>
          <input id="eligibilityIncome" type="number" min="0" step="1" required value={profile.annualIncome} onChange={(event) => update('annualIncome', event.target.value)} className={fieldClass} />
          {errorFor('annualIncome')}
        </div>
        <div>
          <label htmlFor="eligibilityCategory" className={labelClass}>{t('profileForm.category')}</label>
          <select id="eligibilityCategory" required value={profile.category} onChange={(event) => update('category', event.target.value)} className={fieldClass}>
            <option value="">{t('profileForm.selectCategory')}</option>
            {categoryOptions.map(([value, key]) => <option key={value} value={value}>{t(`profileForm.${key}`)}</option>)}
          </select>
          {errorFor('category')}
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="eligibilityEducation" className={labelClass}>{t('profileForm.education')}</label>
          <select id="eligibilityEducation" required value={profile.education} onChange={(event) => update('education', event.target.value)} className={fieldClass}>
            <option value="">{t('profileForm.selectEducation')}</option>
            {educationOptions.map(([value, key]) => <option key={value} value={value}>{t(`profileForm.${key}`)}</option>)}
          </select>
          {errorFor('education')}
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="eligibilityFamily" className={labelClass}>{t('profileForm.familyDetails')}</label>
          <textarea id="eligibilityFamily" required maxLength={1000} rows={3} value={profile.familyDetails} onChange={(event) => update('familyDetails', event.target.value)} className={fieldClass} />
          <p className="mt-1 text-xs text-slate-500">{t('profileForm.familyHelp')}</p>
          {errorFor('familyDetails')}
        </div>
      </div>

      <fieldset>
        <legend className={labelClass}>{t('profileForm.interests')}</legend>
        <div className="flex flex-wrap gap-2">
          {interestOptions.map(([value, key]) => {
            const checked = profile.interests.includes(value);
            return (
              <label key={value} className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => update('interests', checked
                    ? profile.interests.filter((interest) => interest !== value)
                    : [...profile.interests, value])}
                />
                {t(`categories.${key}`)}
              </label>
            );
          })}
        </div>
        {errorFor('interests')}
      </fieldset>

      <fieldset className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
        <legend className="px-1 text-sm font-bold text-slate-800">{t('profileForm.schemeQuestions')}</legend>
        <p className="text-xs text-slate-500">{t('profileForm.answerHelp')}</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="pmKisanLandholding" className={labelClass}>{t('profileForm.pmKisanLandholding')}</label>
            <select id="pmKisanLandholding" value={profile.schemeAnswers.pmKisanLandholding} onChange={(event) => updateAnswer('pmKisanLandholding', event.target.value)} className={fieldClass}>{answerOptions}</select>
          </div>
          <div>
            <label htmlFor="pmKisanExclusion" className={labelClass}>{t('profileForm.pmKisanExclusion')}</label>
            <select id="pmKisanExclusion" value={profile.schemeAnswers.pmKisanExclusion} onChange={(event) => updateAnswer('pmKisanExclusion', event.target.value)} className={fieldClass}>{answerOptions}</select>
          </div>
          <div>
            <label htmlFor="pmSvanidhiStreetVendor" className={labelClass}>{t('profileForm.pmSvanidhiVendor')}</label>
            <select id="pmSvanidhiStreetVendor" value={profile.schemeAnswers.pmSvanidhiStreetVendor} onChange={(event) => updateAnswer('pmSvanidhiStreetVendor', event.target.value)} className={fieldClass}>{answerOptions}</select>
          </div>
          <div>
            <label htmlFor="pmSvanidhiNotifiedArea" className={labelClass}>{t('profileForm.pmSvanidhiNotified')}</label>
            <select id="pmSvanidhiNotifiedArea" value={profile.schemeAnswers.pmSvanidhiNotifiedArea} onChange={(event) => updateAnswer('pmSvanidhiNotifiedArea', event.target.value)} className={fieldClass}>{answerOptions}</select>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="pmSvanidhiVendorProof" className={labelClass}>{t('profileForm.pmSvanidhiProof')}</label>
            <select id="pmSvanidhiVendorProof" value={profile.schemeAnswers.pmSvanidhiVendorProof} onChange={(event) => updateAnswer('pmSvanidhiVendorProof', event.target.value)} className={fieldClass}>
              <option value="unknown">{t('profileForm.unknown')}</option>
              <option value="certificate">{t('profileForm.certificate')}</option>
              <option value="identity-card">{t('profileForm.identityCard')}</option>
              <option value="letter-of-recommendation">{t('profileForm.letterOfRecommendation')}</option>
              <option value="none">{t('profileForm.none')}</option>
            </select>
          </div>
        </div>
      </fieldset>

      {errors.form && <p role="alert" className="text-sm font-medium text-rose-700">{errors.form}</p>}
      <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60">
        {saving ? t('profileForm.saving') : t('profileForm.save')}
      </button>
    </form>
  );
}
