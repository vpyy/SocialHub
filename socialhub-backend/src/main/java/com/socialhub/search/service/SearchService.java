package com.socialhub.search.service;

import com.socialhub.common.util.HashtagUtils;
import com.socialhub.post.document.Post;
import com.socialhub.post.dto.PostDto;
import com.socialhub.post.repository.PostRepository;
import com.socialhub.social.repository.BookmarkRepository;
import com.socialhub.social.repository.LikeRepository;
import com.socialhub.user.document.User;
import com.socialhub.user.dto.UserDto;
import com.socialhub.user.repository.UserRepository;
import com.socialhub.user.service.UserService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * Service for Search operations
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class SearchService {

        private final UserRepository userRepository;
        private final PostRepository postRepository;
        private final LikeRepository likeRepository;
        private final BookmarkRepository bookmarkRepository;
        private final UserService userService;

        /**
         * Search users by keyword (display name or username), filtering out blocked
         * users
         * Results are sorted by relevance: exact match > starts with > contains
         */
        public List<UserDto> searchUsers(String keyword, String currentUserId) {
                log.info("Searching users with keyword: {} (current user: {})", keyword, currentUserId);

                // Get raw results from database
                List<User> results = userRepository.searchByKeywordSorted(keyword);

                // If not authenticated, sort and return all results
                if (currentUserId == null) {
                        return sortUsersByRelevance(results, keyword).stream()
                                        .map(userService::toDto)
                                        .collect(Collectors.toList());
                }

                // Get current user's blocked users and users who blocked current user
                Set<String> blockedByMe = userService.getBlockedUserIds(currentUserId);
                Set<String> blockedMeUsers = userService.getUsersWhoBlockedMeIds(currentUserId);

                // Filter out blocked users and sort by relevance
                return sortUsersByRelevance(results, keyword).stream()
                                .filter(user -> !user.getId().equals(currentUserId)) // Exclude self
                                .filter(user -> !blockedByMe.contains(user.getId())
                                                && !blockedMeUsers.contains(user.getId()))
                                .map(userService::toDto)
                                .collect(Collectors.toList());
        }

        /**
         * Sort users by relevance to search keyword
         * Priority: exact match > starts with > contains
         */
        private List<User> sortUsersByRelevance(List<User> users, String keyword) {
                String lowerKeyword = keyword.toLowerCase();

                return users.stream().sorted((u1, u2) -> {
                        String displayName1 = (u1.getDisplayName() != null ? u1.getDisplayName() : "").toLowerCase();
                        String username1 = (u1.getUsername() != null ? u1.getUsername() : "").toLowerCase();
                        String displayName2 = (u2.getDisplayName() != null ? u2.getDisplayName() : "").toLowerCase();
                        String username2 = (u2.getUsername() != null ? u2.getUsername() : "").toLowerCase();

                        // Calculate match score (higher = better match)
                        int score1 = calculateMatchScore(displayName1, username1, lowerKeyword);
                        int score2 = calculateMatchScore(displayName2, username2, lowerKeyword);

                        return Integer.compare(score2, score1); // Descending order (best match first)
                }).collect(Collectors.toList());
        }

        /**
         * Calculate match score for a user
         * Returns: 100 for exact match, 50 for starts with, 10 for contains
         */
        private int calculateMatchScore(String displayName, String username, String keyword) {
                // Exact match (highest priority)
                if (displayName.equals(keyword) || username.equals(keyword)) {
                        return 100;
                }

                // Starts with (second priority)
                if (displayName.startsWith(keyword) || username.startsWith(keyword)) {
                        return 50;
                }

                // Contains (lowest priority)
                if (displayName.contains(keyword) || username.contains(keyword)) {
                        return 10;
                }

                return 0;
        }

        /**
         * Search users by keyword (display name or username) — deprecated, use
         * searchUsers(keyword, currentUserId)
         */
        @Deprecated
        public List<UserDto> searchUsers(String keyword) {
                log.warn("searchUsers(keyword) called without currentUserId — blocked users will not be filtered");
                return userRepository.searchByKeyword(keyword).stream()
                                .map(userService::toDto)
                                .collect(Collectors.toList());
        }

        /**
         * Search posts by content keyword, filtering out posts from blocked users
         */
        public List<PostDto> searchPosts(String keyword, String currentUserId) {
                log.info("Searching posts with keyword: {} (current user: {})", keyword, currentUserId);
                List<Post> posts = postRepository
                                .searchByContentAndVisibilities(keyword, List.of("PUBLIC"), PageRequest.of(0, 50))
                                .getContent();
                return convertPostsToDto(posts, currentUserId);
        }

        /**
         * Search posts by hashtag (case-insensitive, supports accented and unaccented Vietnamese)
         */
        public List<PostDto> searchByHashtag(String hashtag, String currentUserId) {
                String cleanLower = hashtag == null ? ""
                                : hashtag.trim().replaceAll("^#+", "").toLowerCase(Locale.ROOT);
                String normalized = HashtagUtils.normalize(cleanLower);
                if (cleanLower.isEmpty() && normalized.isEmpty()) {
                        return List.of();
                }

                String regex;
                if (!normalized.isEmpty() && !cleanLower.isEmpty() && !normalized.equals(cleanLower)) {
                        regex = "^(?:" + Pattern.quote(normalized) + "|" + Pattern.quote(cleanLower) + ")$";
                } else {
                        String target = !normalized.isEmpty() ? normalized : cleanLower;
                        regex = "^" + Pattern.quote(target) + "$";
                }

                log.info("Searching posts with hashtag: {} (regex: {})", hashtag, regex);
                List<Post> posts = postRepository
                                .findByHashtagAndVisibilities(regex, List.of("PUBLIC"), PageRequest.of(0, 50))
                                .getContent();
                return convertPostsToDto(posts, currentUserId);
        }

        /**
         * Helper: convert posts to DTOs, filtering out posts from blocked users
         */
        private List<PostDto> convertPostsToDto(List<Post> posts, String currentUserId) {
                // If not authenticated, return all posts
                if (currentUserId == null) {
                        return posts.stream()
                                        .map(post -> convertPostToDto(post, currentUserId))
                                        .filter(dto -> dto != null)
                                        .collect(Collectors.toList());
                }

                // Get blocked users
                Set<String> blockedByMe = userService.getBlockedUserIds(currentUserId);
                Set<String> blockedMeUsers = userService.getUsersWhoBlockedMeIds(currentUserId);

                return posts.stream()
                                .filter(post -> !blockedByMe.contains(post.getAuthorId())
                                                && !blockedMeUsers.contains(post.getAuthorId()))
                                .map(post -> convertPostToDto(post, currentUserId))
                                .filter(dto -> dto != null)
                                .collect(Collectors.toList());
        }

        /**
         * Helper: convert single post to DTO
         */
        private PostDto convertPostToDto(Post post, String currentUserId) {
                User author = userRepository.findById(post.getAuthorId()).orElse(null);
                if (author == null) {
                        log.warn("Author not found for post: {}", post.getId());
                        return null;
                }

                boolean likedByCurrentUser = currentUserId != null
                                && likeRepository.existsByUserIdAndPostId(currentUserId, post.getId());
                boolean bookmarkedByCurrentUser = currentUserId != null
                                && bookmarkRepository.existsByUserIdAndPostId(currentUserId, post.getId());

                List<PostDto.MediaItemDto> mediaItems = post.getMedia() != null
                                ? post.getMedia().stream()
                                                .map(item -> PostDto.MediaItemDto.builder()
                                                                .type(item.getType())
                                                                .url(item.getUrl())
                                                                .build())
                                                .collect(Collectors.toList())
                                : null;

                return PostDto.builder()
                                .id(post.getId())
                                .authorId(author.getId())
                                .authorUsername(author.getUsername())
                                .authorDisplayName(author.getDisplayName())
                                .authorAvatarUrl(author.getAvatarUrl())
                                .content(post.getContent())
                                .media(mediaItems)
                                .hashtags(post.getHashtags())
                                .visibility(post.getVisibility())
                                .likeCount(post.getLikeCount())
                                .commentCount(post.getCommentCount())
                                .shareCount(post.getShareCount())
                                .likedByCurrentUser(likedByCurrentUser)
                                .bookmarkedByCurrentUser(bookmarkedByCurrentUser)
                                .createdAt(post.getCreatedAt())
                                .updatedAt(post.getUpdatedAt())
                                .build();
        }

        /**
         * Get trending hashtags (most used in recent posts)
         * Returns list of hashtags with their post count
         */
        public List<TrendingHashtagDto> getTrendingHashtags(int limit) {
                log.info("Getting trending hashtags (limit: {})", limit);

                // Get all public posts and extract hashtags
                List<Post> recentPosts = postRepository.findTop1000ByVisibilityOrderByCreatedAtDesc("PUBLIC");

                // Count hashtag occurrences
                java.util.Map<String, Long> hashtagCounts = recentPosts.stream()
                                .filter(post -> post.getHashtags() != null && !post.getHashtags().isEmpty())
                                .flatMap(post -> post.getHashtags().stream())
                                .collect(Collectors.groupingBy(
                                                tag -> tag.toLowerCase(),
                                                Collectors.counting()));

                // Sort by count and return top N
                return hashtagCounts.entrySet().stream()
                                .sorted((e1, e2) -> Long.compare(e2.getValue(), e1.getValue()))
                                .limit(limit)
                                .map(entry -> new TrendingHashtagDto(entry.getKey(), entry.getValue()))
                                .collect(Collectors.toList());
        }

        /**
         * DTO for trending hashtag
         */
        public static class TrendingHashtagDto {
                private String hashtag;
                private Long postCount;

                public TrendingHashtagDto(String hashtag, Long postCount) {
                        this.hashtag = hashtag;
                        this.postCount = postCount;
                }

                public String getHashtag() {
                        return hashtag;
                }

                public void setHashtag(String hashtag) {
                        this.hashtag = hashtag;
                }

                public Long getPostCount() {
                        return postCount;
                }

                public void setPostCount(Long postCount) {
                        this.postCount = postCount;
                }
        }
}
