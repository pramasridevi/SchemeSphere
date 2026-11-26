import { apiRequest } from './authApi';

function getToken() {
  return localStorage.getItem('schemeSphereToken');
}

export function getCitizenProfile() {
  return apiRequest('/profile', undefined, { method: 'GET', token: getToken() });
}

export function saveCitizenProfile(profile) {
  return apiRequest('/profile', profile, { method: 'PUT', token: getToken() });
}

export function getSchemeMatches() {
  return apiRequest('/schemes/matches', undefined, { method: 'GET', token: getToken() });
}

export function setSchemeFavorite(schemeId, saved) {
  return apiRequest(`/schemes/${encodeURIComponent(schemeId)}/favorite`, { saved }, {
    method: 'PATCH',
    token: getToken(),
  });
}

export function updateSchemeChecklist(schemeId, completedDocuments) {
  return apiRequest(`/schemes/${encodeURIComponent(schemeId)}/checklist`, { completedDocuments }, {
    method: 'PUT',
    token: getToken(),
  });
}
