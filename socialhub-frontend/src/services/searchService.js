import apiClient from "./api";

/**
 * Search API Service
 * Wraps /api/search/* endpoints
 */
const searchService = {
  /**
   * Search users by keyword
   * GET /api/search/users?q=...
   */
  searchUsers: async (query, page = 0, size = 20) => {
    const response = await apiClient.get("/search/users", {
      params: { q: query, page, size },
    });
    return response.data ?? response;
  },

  /**
   * Search posts by keyword
   * GET /api/search/posts?q=...
   */
  searchPosts: async (query, page = 0, size = 20) => {
    const response = await apiClient.get("/search/posts", {
      params: { q: query, page, size },
    });
    return response.data ?? response;
  },

  /**
   * Search posts by hashtag
   * GET /api/search/hashtags?tag=...
   */
  searchHashtags: async (tag, page = 0, size = 20) => {
    const response = await apiClient.get("/search/hashtags", {
      params: { tag, page, size },
    });
    return response.data ?? response;
  },

  /**
   * Get trending hashtags
   * GET /api/search/trending-hashtags?limit=...
   */
  getTrendingHashtags: async (limit = 10) => {
    const response = await apiClient.get("/search/trending-hashtags", {
      params: { limit },
    });
    return response.data ?? response;
  },
};

export default searchService;
