package com.socialhub.post.service;

import com.socialhub.common.exception.ResourceNotFoundException;
import com.socialhub.common.exception.ValidationException;
import com.socialhub.common.util.HashtagUtils;
import com.socialhub.post.document.Post;
import com.socialhub.post.dto.CreatePostRequest;
import com.socialhub.post.dto.PostDto;
import com.socialhub.post.dto.UpdatePostRequest;
import com.socialhub.post.repository.PostRepository;
import com.socialhub.social.repository.BookmarkRepository;
import com.socialhub.social.repository.FollowRepository;
import com.socialhub.social.repository.LikeRepository;
import com.socialhub.social.repository.RepostRepository;
import com.socialhub.user.document.User;
import com.socialhub.user.repository.UserRepository;
import com.socialhub.user.service.BlockService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Service layer for Post management
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class PostService {

    private final PostRepository postRepository;
    private final UserRepository userRepository;
    private final FollowRepository followRepository;
    private final BlockService blockService;
    private final LikeRepository likeRepository;
    private final RepostRepository repostRepository;
    private final BookmarkRepository bookmarkRepository;

    private static final List<String> VALID_VISIBILITIES = Arrays.asList("PUBLIC", "FOLLOWERS", "PRIVATE");
    private static final int MAX_MEDIA_COUNT = 10;

    /**
     * Create a new post
     */
    @Transactional
    public PostDto createPost(String authorId, CreatePostRequest request) {
        log.info("Creating post for author: {}", authorId);

        // Validate author exists
        User author = userRepository.findById(authorId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + authorId));

        // Validate visibility
        if (!VALID_VISIBILITIES.contains(request.getVisibility())) {
            throw new ValidationException("Invalid visibility: " + request.getVisibility());
        }

        // Validate media count
        if (request.getMedia() != null && request.getMedia().size() > MAX_MEDIA_COUNT) {
            throw new ValidationException("Maximum " + MAX_MEDIA_COUNT + " media items allowed");
        }

        // Build media list
        List<Post.MediaItem> mediaItems = new ArrayList<>();
        if (request.getMedia() != null) {
            mediaItems = request.getMedia().stream()
                    .map(dto -> Post.MediaItem.builder()
                            .type(dto.getType())
                            .url(dto.getUrl())
                            .build())
                    .collect(Collectors.toList());
        }

        // Extract and clean hashtags
        List<String> hashtags = extractAndCleanHashtags(request.getContent(), request.getHashtags());

        // Create post
        Post post = Post.builder()
                .authorId(authorId)
                .content(request.getContent())
                .media(mediaItems)
                .hashtags(hashtags)
                .visibility(request.getVisibility())
                .likeCount(0)
                .commentCount(0)
                .shareCount(0)
                .createdAt(Instant.now())
                .updatedAt(Instant.now())
                .build();

        post = postRepository.save(post);
        log.info("Post created successfully with id: {}", post.getId());

        return convertToDto(post, author);
    }

    /**
     * Get post by ID
     */
    public PostDto getPostById(String postId, String currentUserId) {
        log.info("Fetching post: {} for user: {}", postId, currentUserId);

        Post post = postRepository.findById(postId)
                .orElseThrow(() -> new ResourceNotFoundException("Post not found with id: " + postId));

        User author = userRepository.findById(post.getAuthorId())
                .orElse(null);

        // Check if post author is blocked (bidirectional check)
        if (currentUserId != null && author != null && !currentUserId.equals(author.getId())) {
            if (blockService.isBlockedBidirectional(currentUserId, author.getId())) {
                log.warn("Access denied: user {} blocked by or has blocked post author {}", currentUserId,
                        author.getId());
                throw new ResourceNotFoundException("Post not found with id: " + postId);
            }
        }

        // Check visibility permissions
        if (!canViewPost(post, currentUserId)) {
            throw new ValidationException("You don't have permission to view this post");
        }

        return convertToDtoWithUserContext(post, author, currentUserId);
    }

    /**
     * Update post
     */
    @Transactional
    public PostDto updatePost(String postId, String authorId, UpdatePostRequest request) {
        log.info("Updating post: {} by author: {}", postId, authorId);

        Post post = postRepository.findById(postId)
                .orElseThrow(() -> new ResourceNotFoundException("Post not found with id: " + postId));

        // Check ownership
        if (!post.getAuthorId().equals(authorId)) {
            throw new ValidationException("You can only edit your own posts");
        }

        // Update fields if provided
        boolean updated = false;

        if (request.getContent() != null && !request.getContent().isBlank()) {
            post.setContent(request.getContent());
            updated = true;
        }

        if (request.getMedia() != null) {
            List<Post.MediaItem> mediaItems = request.getMedia().stream()
                    .map(dto -> Post.MediaItem.builder()
                            .type(dto.getType())
                            .url(dto.getUrl())
                            .build())
                    .collect(Collectors.toList());
            post.setMedia(mediaItems);
            updated = true;
        }

        if (request.getHashtags() != null) {
            List<String> hashtags = extractAndCleanHashtags(post.getContent(), request.getHashtags());
            post.setHashtags(hashtags);
            updated = true;
        }

        if (request.getVisibility() != null) {
            if (!VALID_VISIBILITIES.contains(request.getVisibility())) {
                throw new ValidationException("Invalid visibility: " + request.getVisibility());
            }
            post.setVisibility(request.getVisibility());
            updated = true;
        }

        if (updated) {
            post.setUpdatedAt(Instant.now());
            post = postRepository.save(post);
            log.info("Post updated successfully: {}", postId);
        }

        User author = userRepository.findById(authorId).orElse(null);
        return convertToDtoWithUserContext(post, author, authorId);
    }

    /**
     * Delete post
     */
    @Transactional
    public void deletePost(String postId, String authorId) {
        log.info("Deleting post: {} by author: {}", postId, authorId);

        Post post = postRepository.findById(postId)
                .orElseThrow(() -> new ResourceNotFoundException("Post not found with id: " + postId));

        // Check ownership
        if (!post.getAuthorId().equals(authorId)) {
            throw new ValidationException("You can only delete your own posts");
        }

        postRepository.delete(post);
        log.info("Post deleted successfully: {}", postId);
    }

    /**
     * Get user's posts
     */
    public Page<PostDto> getUserPosts(String userId, String currentUserId, int page, int size) {
        log.info("Fetching posts for user: {} (page: {}, size: {})", userId, page, size);

        // Check if accessing user is blocked (bidirectional check)
        if (currentUserId != null && !currentUserId.equals(userId)) {
            if (blockService.isBlockedBidirectional(currentUserId, userId)) {
                log.warn("Access denied: user {} blocked by or has blocked user {}", currentUserId, userId);
                return Page.empty(PageRequest.of(page, size));
            }
        }

        Pageable pageable = PageRequest.of(page, size, Sort.by("createdAt").descending());
        Page<Post> posts;
        if (currentUserId != null && currentUserId.equals(userId)) {
            posts = postRepository.findByAuthorIdOrderByCreatedAtDesc(userId, pageable);
        } else if (currentUserId != null) {
            posts = postRepository.findByAuthorIdAndVisibilityInOrderByCreatedAtDesc(
                    userId, Arrays.asList("PUBLIC", "FOLLOWERS"), pageable);
        } else {
            posts = postRepository.findByAuthorIdAndVisibilityInOrderByCreatedAtDesc(
                    userId, Arrays.asList("PUBLIC"), pageable);
        }

        User author = userRepository.findById(userId).orElse(null);

        return posts.map(post -> convertToDtoWithUserContext(post, author, currentUserId));
    }

    /**
     * Get personalized feed for user
     * Shows posts from followed users and public posts, excluding posts from
     * blocked users
     */
    public Page<PostDto> getFeed(String currentUserId, int page, int size) {
        log.info("Fetching feed for user: {} (page: {}, size: {})", currentUserId, page, size);

        Pageable pageable = PageRequest.of(page, size, Sort.by("createdAt").descending());

        // Get current user
        User currentUser = userRepository.findById(currentUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + currentUserId));

        // Get blocked users and users who blocked current user
        Set<String> blockedByMe = blockService.getBlockedUsers(currentUserId).stream()
                .map(User::getId)
                .collect(Collectors.toSet());
        Set<String> blockedMeUsers = Set.copyOf(blockService.getUsersWhoBlockedMe(currentUserId));

        // Get more posts to account for filtering (fetch 3x to ensure enough results)
        Pageable fetchPageable = PageRequest.of(0, size * 3, Sort.by("createdAt").descending());
        Page<Post> allPosts = postRepository.findAll(fetchPageable);

        // Filter and convert posts based on visibility rules and blocking
        List<PostDto> filteredPosts = allPosts.getContent().stream()
                .map(post -> {
                    User author = userRepository.findById(post.getAuthorId()).orElse(null);

                    // Skip if author not found
                    if (author == null) {
                        return null;
                    }

                    // Skip if post is from blocked user (bidirectional)
                    if (blockedByMe.contains(author.getId()) || blockedMeUsers.contains(author.getId())) {
                        return null;
                    }

                    // Rule 1: User can see all their own posts
                    if (post.getAuthorId().equals(currentUserId)) {
                        return convertToDtoWithUserContext(post, author, currentUserId);
                    }

                    // Rule 2: Everyone can see PUBLIC posts
                    if ("PUBLIC".equals(post.getVisibility())) {
                        return convertToDtoWithUserContext(post, author, currentUserId);
                    }

                    // Rule 3: ONLY_ME posts are only visible to the author
                    if ("ONLY_ME".equals(post.getVisibility())) {
                        return null; // Hide from other users
                    }

                    // Rule 4: FOLLOWERS posts - TODO: check if current user follows the author
                    // For now, show FOLLOWERS posts to everyone (will be fixed when Follow feature
                    // is implemented)
                    if ("FOLLOWERS".equals(post.getVisibility())) {
                        return convertToDtoWithUserContext(post, author, currentUserId);
                    }

                    // Default: hide the post
                    return null;
                })
                .filter(postDto -> postDto != null)
                .limit(size)
                .collect(Collectors.toList());

        // Create a Page from the filtered list
        return new PageImpl<>(filteredPosts, pageable, filteredPosts.size());
    }

    /**
     * Search posts by keyword in content (public only)
     */
    public Page<PostDto> searchPosts(String keyword, int page, int size) {
        log.info("Searching posts with keyword: '{}' (page: {}, size: {})", keyword, page, size);

        Pageable pageable = PageRequest.of(page, size, Sort.by("createdAt").descending());
        List<String> visibilities = Arrays.asList("PUBLIC");
        Page<Post> posts = postRepository.searchByContentAndVisibilities(keyword, visibilities, pageable);

        return posts.map(post -> {
            User author = userRepository.findById(post.getAuthorId()).orElse(null);
            return convertToDtoWithUserContext(post, author, null); // Public search, no user context
        });
    }

    /**
     * Get public feed (for non-authenticated users or explore page)
     */
    public Page<PostDto> getPublicFeed(int page, int size) {
        log.info("Fetching public feed (page: {}, size: {})", page, size);

        Pageable pageable = PageRequest.of(page, size, Sort.by("createdAt").descending());
        Page<Post> posts = postRepository.findByVisibilityOrderByCreatedAtDesc("PUBLIC", pageable);

        return posts.map(post -> {
            User author = userRepository.findById(post.getAuthorId()).orElse(null);
            return convertToDtoWithUserContext(post, author, null); // Public feed, no user context
        });
    }

    /**
     * Get following feed - posts from users that current user follows
     * Shows PUBLIC and FOLLOWERS posts from followed users only, excluding blocked
     * users
     */
    public Page<PostDto> getFollowingFeed(String currentUserId, int page, int size) {
        log.info("Fetching following feed for user: {} (page: {}, size: {})", currentUserId, page, size);

        Pageable pageable = PageRequest.of(page, size, Sort.by("createdAt").descending());

        // Get current user
        User currentUser = userRepository.findById(currentUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + currentUserId));

        // Get blocked users and users who blocked current user
        Set<String> blockedByMe = blockService.getBlockedUsers(currentUserId).stream()
                .map(User::getId)
                .collect(Collectors.toSet());
        Set<String> blockedMeUsers = Set.copyOf(blockService.getUsersWhoBlockedMe(currentUserId));

        // Get list of users that current user follows, excluding blocked users
        List<String> followingIds = followRepository.findFollowingIdsByFollowerId(currentUserId)
                .stream()
                .map(follow -> follow.getFollowingId())
                .filter(id -> !blockedByMe.contains(id) && !blockedMeUsers.contains(id))
                .collect(Collectors.toList());

        if (followingIds.isEmpty()) {
            // User doesn't follow anyone, return empty feed
            return Page.empty(pageable);
        }

        // Fetch more posts to ensure enough results after filtering
        Pageable fetchPageable = PageRequest.of(0, size * 3, Sort.by("createdAt").descending());
        Page<Post> allPosts = postRepository.findAll(fetchPageable);

        // Filter posts: only from followed users (and not blocked), and PUBLIC or
        // FOLLOWERS visibility
        List<PostDto> filteredPosts = allPosts.getContent().stream()
                .filter(post -> followingIds.contains(post.getAuthorId())) // Only posts from followed users
                .filter(post -> "PUBLIC".equals(post.getVisibility()) || "FOLLOWERS".equals(post.getVisibility())) // PUBLIC
                                                                                                                   // or
                                                                                                                   // FOLLOWERS
                                                                                                                   // only
                .map(post -> {
                    User author = userRepository.findById(post.getAuthorId()).orElse(null);
                    return convertToDtoWithUserContext(post, author, currentUserId);
                })
                .filter(postDto -> postDto != null)
                .limit(size)
                .collect(Collectors.toList());

        return new PageImpl<>(filteredPosts, pageable, filteredPosts.size());
    }

    // ============================================================
    // Helper Methods
    // ============================================================

    /**
     * Check if user can view a post based on visibility settings
     */
    private boolean canViewPost(Post post, String currentUserId) {
        if ("PUBLIC".equals(post.getVisibility())) {
            return true;
        }

        if (currentUserId == null) {
            return false;
        }

        // Owner can always view their own posts
        if (post.getAuthorId().equals(currentUserId)) {
            return true;
        }

        if ("FOLLOWERS".equals(post.getVisibility())) {
            // TODO: Check if current user follows the author when Social feature is
            // implemented
            // For now, allow viewing FOLLOWERS posts
            return true;
        }

        // PRIVATE posts can only be seen by author
        return false;
    }

    /**
     * Extract hashtags from content and merge with provided hashtags
     */
    private List<String> extractAndCleanHashtags(String content, List<String> providedHashtags) {
        List<String> hashtags = new ArrayList<>();

        // Extract hashtags from content (words starting with #)
        if (content != null) {
            String[] words = content.split("\\s+");
            for (String word : words) {
                if (word.startsWith("#") && word.length() > 1) {
                    String tag = HashtagUtils.normalize(word);
                    if (!tag.isEmpty() && !hashtags.contains(tag)) {
                        hashtags.add(tag);
                    }
                }
            }
        }

        // Add provided hashtags
        if (providedHashtags != null) {
            for (String tag : providedHashtags) {
                String cleanTag = HashtagUtils.normalize(tag);
                if (!cleanTag.isEmpty() && !hashtags.contains(cleanTag)) {
                    hashtags.add(cleanTag);
                }
            }
        }

        return hashtags;
    }

    /**
     * Convert Post entity to PostDto
     * Note: This method does NOT set likedByCurrentUser or repostedByCurrentUser
     * Those fields should be set by the caller when currentUserId is available
     */
    private PostDto convertToDto(Post post, User author) {
        PostDto.PostDtoBuilder builder = PostDto.builder()
                .id(post.getId())
                .authorId(post.getAuthorId())
                .content(post.getContent())
                .hashtags(post.getHashtags())
                .visibility(post.getVisibility())
                .likeCount(post.getLikeCount())
                .commentCount(post.getCommentCount())
                .repostCount(post.getRepostCount())
                .shareCount(post.getShareCount())
                .createdAt(post.getCreatedAt())
                .updatedAt(post.getUpdatedAt());

        // Add author information if available
        if (author != null) {
            builder.authorUsername(author.getUsername())
                    .authorDisplayName(author.getDisplayName())
                    .authorAvatarUrl(author.getAvatarUrl());
        }

        // Convert media items
        if (post.getMedia() != null) {
            List<PostDto.MediaItemDto> mediaDtos = post.getMedia().stream()
                    .map(item -> PostDto.MediaItemDto.builder()
                            .type(item.getType())
                            .url(item.getUrl())
                            .build())
                    .collect(Collectors.toList());
            builder.media(mediaDtos);
        }

        return builder.build();
    }

    /**
     * Convert Post entity to PostDto with current user context
     * Sets likedByCurrentUser and repostedByCurrentUser flags
     */
    /**
     * Public method to convert Post to PostDto with user context
     * Used by other services that need to convert posts
     */
    public PostDto convertPostToDto(Post post, String currentUserId) {
        if (post == null) {
            return null;
        }

        // Fetch author info
        User author = userRepository.findById(post.getAuthorId()).orElse(null);

        if (author == null) {
            log.warn("Author not found for post: {}", post.getId());
            return null;
        }

        return convertToDtoWithUserContext(post, author, currentUserId);
    }

    /**
     * Convert Post to PostDto with user context (internal)
     * Sets likedByCurrentUser and repostedByCurrentUser flags
     */
    private PostDto convertToDtoWithUserContext(Post post, User author, String currentUserId) {
        PostDto dto = convertToDto(post, author);

        // Set user interaction flags if currentUserId is provided
        if (currentUserId != null && !currentUserId.isEmpty()) {
            dto.setLikedByCurrentUser(likeRepository.existsByUserIdAndPostId(currentUserId, post.getId()));
            dto.setRepostedByCurrentUser(repostRepository.existsByUserIdAndPostId(currentUserId, post.getId()));
            dto.setBookmarkedByCurrentUser(bookmarkRepository.existsByUserIdAndPostId(currentUserId, post.getId()));
        }

        return dto;
    }

    /**
     * Increment share count when post is shared via message
     */
    @Transactional
    public void incrementShareCount(String postId) {
        Post post = postRepository.findById(postId)
                .orElseThrow(() -> new ResourceNotFoundException("Post not found"));

        post.setShareCount(post.getShareCount() + 1);
        postRepository.save(post);
        log.info("Post {} shareCount incremented to {}", postId, post.getShareCount());
    }
}
