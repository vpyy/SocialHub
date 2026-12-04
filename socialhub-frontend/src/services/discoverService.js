import apiClient from './api'

/**
 * Discover API Service
 * Wraps /api/discover/* endpoints
 */
const discoverService = {
  /**
   * Get popular posts sorted by engagement
   * GET /api/discover/popular-posts?limit=20
   */
  getPopularPosts: async (limit = 20) => {
    const response = await apiClient.get('/discover/popular-posts', {
      params: { limit }
    })
    return response.data ?? response
  },

  /**
   * Get suggested users to follow
   * GET /api/discover/suggested-users?limit=20
   */
  getSuggestedUsers: async (limit = 20) => {
    const response = await apiClient.get('/discover/suggested-users', {
      params: { limit }
    })
    return response.data ?? response
  }
}

export default discoverService
