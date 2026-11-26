function readChecklist(checklist, schemeId) {
  if (checklist instanceof Map) return checklist.get(schemeId) || [];
  return checklist?.[schemeId] || [];
}

function isRelevant(scheme, profile) {
  const occupation = String(profile.occupation || '').trim().toLowerCase();
  const keywords = Array.isArray(scheme.relevanceKeywords) && scheme.relevanceKeywords.length
    ? scheme.relevanceKeywords
    : [scheme.matchingOccupation].filter(Boolean);
  const occupationMatch = keywords.some((keyword) => occupation.includes(keyword.toLowerCase()));
  const interestMatch = Array.isArray(profile.interests) && profile.interests.includes(scheme.category);
  return { occupationMatch, interestMatch };
}

export function matchSchemeToProfile(scheme, profile = {}) {
  const rules = Array.isArray(scheme.eligibilityRules) ? scheme.eligibilityRules : [];
  const answers = profile.schemeAnswers || {};
  const eligibilityReasons = [];
  const missingInformation = [];
  const ineligibilityReasons = [];

  if (rules.length === 0) {
    missingInformation.push('Machine-readable eligibility rules are unavailable; verify the criteria on the official source.');
  }

  for (const rule of rules) {
    const answer = answers[rule.answerKey] || 'unknown';
    const passValues = Array.isArray(rule.passValues) ? rule.passValues : [];
    const failValues = Array.isArray(rule.failValues) ? rule.failValues : [];

    if (passValues.includes(answer)) {
      eligibilityReasons.push(rule.description);
    } else if (failValues.includes(answer)) {
      ineligibilityReasons.push(rule.description);
    } else {
      missingInformation.push(rule.missingInformation || `Provide an answer for ${rule.answerKey}.`);
    }
  }

  const eligibilityStatus = ineligibilityReasons.length > 0
    ? 'not_eligible'
    : missingInformation.length > 0
      ? 'potentially_eligible'
      : 'eligible';
  const { occupationMatch, interestMatch } = isRelevant(scheme, profile);
  const relevanceScore = (occupationMatch ? 30 : 0) + (interestMatch ? 15 : 0);
  const statusScore = eligibilityStatus === 'eligible' ? 300
    : eligibilityStatus === 'potentially_eligible' ? 200 : 0;
  const checklist = readChecklist(profile.documentChecklist, scheme.schemeId);

  return {
    ...scheme,
    eligibilityStatus,
    eligibilityReasons,
    ineligibilityReasons,
    missingInformation,
    relevanceScore,
    rankScore: statusScore + relevanceScore,
    recommendationReason: eligibilityStatus === 'not_eligible'
      ? ineligibilityReasons.join(' ') || 'Your answers do not meet the configured eligibility criteria.'
      : occupationMatch
        ? scheme.matchingReason
        : interestMatch
          ? `Recommended because you selected ${scheme.category} as an interest.`
          : eligibilityStatus === 'eligible'
            ? 'Your answers match the configured eligibility criteria.'
            : 'Review the missing information and official criteria before applying.',
    isFavorite: Array.isArray(profile.favoriteSchemeIds)
      && profile.favoriteSchemeIds.includes(scheme.schemeId),
    completedDocuments: Array.isArray(checklist) ? checklist : [],
  };
}

export function groupSchemeMatches(schemes, profile = {}) {
  const uniqueSchemes = [...new Map(
    schemes.filter((scheme) => scheme?.schemeId).map((scheme) => [scheme.schemeId, scheme]),
  ).values()];
  const matches = uniqueSchemes
    .map((scheme) => matchSchemeToProfile(scheme, profile))
    .sort((left, right) => (
      right.rankScore - left.rankScore || left.name.localeCompare(right.name)
    ));

  const eligible = matches.filter((match) => match.eligibilityStatus === 'eligible');
  const potentiallyEligible = matches.filter((match) => match.eligibilityStatus === 'potentially_eligible');
  const notEligible = matches.filter((match) => match.eligibilityStatus === 'not_eligible');

  return {
    recommendations: matches.filter((match) => match.eligibilityStatus !== 'not_eligible'),
    eligible,
    potentiallyEligible,
    notEligible,
  };
}
