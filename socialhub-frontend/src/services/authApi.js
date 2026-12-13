/**
 * Auth API Service
 * Wraps active authentication endpoints via axios client
 */

import api from './api'

/**
 * POST /auth/register
 * Register new user
 */
export async function register(email, username, password, displayName = '') {
  const response = await api.post('/auth/register', {
    email,
    username,
    password,
    displayName,
  })
  return response
}

/**
 * POST /auth/verify-email
 * Verify email using token from email link
 */
export async function verifyEmail(token) {
  const response = await api.post('/auth/verify-email', {
    token,
  })
  return response
}

/**
 * POST /auth/resend-verification
 * Resend verification email to user email
 */
export async function resendVerificationEmail(email) {
  const response = await api.post('/auth/resend-verification', {
    email,
  })
  return response
}

/**
 * POST /auth/forgot-password
 * Request password reset email
 */
export async function requestPasswordReset(email) {
  const response = await api.post('/auth/forgot-password', {
    email,
  })
  return response
}

/**
 * POST /auth/reset-password
 * Reset password using token from email link
 */
export async function resetPassword(token, newPassword) {
  const response = await api.post('/auth/reset-password', {
    token,
    newPassword,
  })
  return response
}

/**
 * POST /auth/oauth/google
 * Authenticate with Google using ID token from Google Sign-In
 */
export async function authenticateWithGoogle(googleIdToken) {
  const response = await api.post('/auth/oauth/google', {
    idToken: googleIdToken,
  })
  return response
}

export default {
  register,
  verifyEmail,
  resendVerificationEmail,
  requestPasswordReset,
  resetPassword,
  authenticateWithGoogle,
}
