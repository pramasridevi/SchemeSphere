/**
 * SchemeSphere Authentication API Service
 * 
 * Provides integration functions for direct email/password registration and login.
 */

const configuredApiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();
const API_BASE_URL = configuredApiBaseUrl
  ? configuredApiBaseUrl.replace(/\/+$/, '')
  : import.meta.env.DEV
    ? '/api'
    : '';

// Helper to make backend requests with robust error unpacking
export async function apiRequest(endpoint, payload, { method = 'POST', token } = {}) {
  if (!API_BASE_URL) {
    return {
      success: false,
      status: 0,
      backendConnected: false,
      error: 'The authentication API URL is not configured. Set VITE_API_BASE_URL in the frontend deployment to your backend URL ending in /api, then redeploy.',
    };
  }

  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method,
      headers: {
        ...(payload !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(payload !== undefined ? { body: JSON.stringify(payload) } : {}),
    });

    const text = await response.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      data = {
        error: response.status === 404
          ? 'The backend returned 404. Check that VITE_API_BASE_URL points to the backend API and that its Vercel API function is deployed.'
          : `The backend returned an invalid response (HTTP ${response.status}).`,
      };
    }

    if (response.status === 404 && !data.notRegistered) {
      data.error = 'The backend API returned 404. Confirm VITE_API_BASE_URL ends in /api and the backend Vercel API function is deployed.';
    }

    return {
      success: response.ok,
      status: response.status,
      ...data,
      backendConnected: true,
    };
  } catch (err) {
    return {
      success: false,
      status: 503,
      backendConnected: false,
      error: `Could not reach the backend at ${API_BASE_URL}. Check the backend deployment, VITE_API_BASE_URL, and the backend's allowed frontend origins (CLIENT_URL/CORS_ORIGINS).`,
      details: err.message,
    };
  }
}

/**
 * Register a citizen account.
 * Endpoint: POST /api/auth/register
 */
export async function register({ name, email, password }) {
  return await apiRequest('/auth/register', { name, email, password });
}

/**
 * Authenticate with email and password.
 * Endpoint: POST /api/auth/login
 */
export async function login({ email, password }) {
  const result = await apiRequest('/auth/login', { email, password });

  if (result.success && result.user) {
    localStorage.setItem('schemeSphereUser', JSON.stringify(result.user));
    if (result.token) {
      localStorage.setItem('schemeSphereToken', result.token);
    }
  }

  return result;
}

export async function updateProfile(profile) {
  const token = localStorage.getItem('schemeSphereToken');
  if (!token) {
    return {
      success: false,
      status: 401,
      error: 'Please log in again before updating your profile.',
    };
  }

  const result = await apiRequest('/auth/profile', profile, {
    method: 'PUT',
    token,
  });
  if (result.success && result.user) {
    localStorage.setItem('schemeSphereUser', JSON.stringify(result.user));
    if (result.token) {
      localStorage.setItem('schemeSphereToken', result.token);
    }
  }
  return result;
}
