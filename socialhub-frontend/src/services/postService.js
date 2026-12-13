import apiClient from "./api";

/**
 * Post API Service
 * Handles all post-related API calls
 */
const postService = {
  /**
   * Create a new post
   * @param {Object} postData - Post data (content, media, hashtags, visibility)
   * @returns {Promise<Object>} Created post
   */
  createPost: async (postData) => {
    try {
      const response = await apiClient.post("/posts", postData);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  /**
   * Get personalized feed for current user
   * @param {number} page - Page number (0-indexed)
   * @param {number} size - Number of posts per page
   * @returns {Promise<Object>} Paginated feed data
   */
  getFeed: async (page = 0, size = 20) => {
    try {
      const response = await apiClient.get("/posts/feed", {
        params: { page, size },
      });
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  /**
   * Get following feed (posts from followed users only)
   * @param {number} page - Page number (0-indexed)
   * @param {number} size - Number of posts per page
   * @returns {Promise<Object>} Paginated following feed data
   */
  getFollowingFeed: async (page = 0, size = 20) => {
    try {
      const response = await apiClient.get("/posts/following", {
        params: { page, size },
      });
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  /**
   * Get post by ID
   * @param {string} postId - Post ID
   * @returns {Promise<Object>} Post data
   */
  getPostById: async (postId) => {
    try {
      const response = await apiClient.get(`/posts/${postId}`);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  /**
   * Update a post
   * @param {string} postId - Post ID
   * @param {Object} updateData - Updated post data
   * @returns {Promise<Object>} Updated post
   */
  updatePost: async (postId, updateData) => {
    try {
      const response = await apiClient.put(`/posts/${postId}`, updateData);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  /**
   * Delete a post
   * @param {string} postId - Post ID
   * @returns {Promise<void>}
   */
  deletePost: async (postId) => {
    try {
      await apiClient.delete(`/posts/${postId}`);
    } catch (error) {
      throw error;
    }
  },

  /**
   * Get posts by user ID
   * @param {string} userId - User ID
   * @param {number} page - Page number (0-indexed)
   * @param {number} size - Number of posts per page
   * @returns {Promise<Object>} Paginated user posts
   */
  getUserPosts: async (userId, page = 0, size = 20) => {
    try {
      const response = await apiClient.get(`/posts/user/${userId}`, {
        params: { page, size },
      });
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  /**
   * Upload a single media file
   * @param {File} file - File to upload
   * @returns {Promise<Object>} Upload response with media URL
   */
  uploadMedia: async (file, type = "image") => {
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("type", type);
      const response = await apiClient.post("/media/upload", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  /**
   * Upload multiple media files
   * @param {File[]} files - Array of files to upload
   * @returns {Promise<Object>} Upload response with array of media URLs
   */
  uploadMediaBatch: async (files) => {
    try {
      const formData = new FormData();
      files.forEach((file, index) => {
        formData.append("files", file);
      });
      const response = await apiClient.post("/media/upload/batch", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  /**
   * Toggle repost (share) for a post
   * @param {string} postId - Post ID
   * @returns {Promise<Object>} Repost response
   */
  toggleRepost: async (postId) => {
    try {
      const response = await apiClient.post(`/posts/${postId}/repost`);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  /**
   * Increment share count when post is shared via message
   * @param {string} postId - Post ID
   * @returns {Promise<Object>} Response
   */
  incrementShareCount: async (postId) => {
    try {
      const response = await apiClient.post(`/posts/${postId}/share`);
      return response.data;
    } catch (error) {
      throw error;
    }
  },
};

export default postService;
