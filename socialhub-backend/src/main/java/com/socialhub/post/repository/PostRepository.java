package com.socialhub.post.repository;

import com.socialhub.post.document.Post;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.mongodb.repository.Aggregation;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.data.mongodb.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;

/**
 * Repository for posts collection.
 *
 * Visibility values: PUBLIC | FOLLOWERS | PRIVATE
 */
@Repository
public interface PostRepository extends MongoRepository<Post, String> {

    // Tất cả bài của 1 user, mới nhất trước
    Page<Post> findByAuthorIdOrderByCreatedAtDesc(String authorId, Pageable pageable);

    // Bài của 1 user theo danh sách visibility được phép xem
    Page<Post> findByAuthorIdAndVisibilityInOrderByCreatedAtDesc(
            String authorId, List<String> visibilities, Pageable pageable);

    // Feed: bài của nhiều user (following), mới nhất trước
    Page<Post> findByAuthorIdInAndVisibilityInOrderByCreatedAtDesc(
            List<String> authorIds, List<String> visibilities, Pageable pageable);

    // Feed public: dành cho người chưa đăng nhập / trang khám phá
    Page<Post> findByVisibilityOrderByCreatedAtDesc(String visibility, Pageable pageable);

    // Tìm bài theo hashtag (không phân biệt hoa/thường)
    @Query("{ 'hashtags': { $regex: ?0, $options: 'i' }, 'visibility': { $in: ?1 } }")
    Page<Post> findByHashtagAndVisibilities(String hashtagRegex, List<String> visibilities, Pageable pageable);

    // Tìm kiếm bài theo từ khóa trong content
    @Query("{ 'content': { $regex: ?0, $options: 'i' }, 'visibility': { $in: ?1 } }")
    Page<Post> searchByContentAndVisibilities(String keyword, List<String> visibilities, Pageable pageable);

    // Get popular posts from specific date range (for discovery/trending)
    @Query("{ 'visibility': ?0, 'createdAt': { $gte: ?1 } }")
    Page<Post> findByVisibilityAndCreatedAtAfter(String visibility, java.time.Instant createdAtAfter,
            Pageable pageable);

    @Aggregation(pipeline = {
            "{ $match: { 'visibility': 'PUBLIC', 'authorId': { $ne: ?0 } } }",
            "{ $addFields: { 'engagementScore': { $add: [ " +
                    "{ $ifNull: ['$likeCount', 0] }, " +
                    "{ $multiply: [{ $ifNull: ['$commentCount', 0] }, 2] }, " +
                    "{ $multiply: [{ $ifNull: ['$repostCount', 0] }, 3] }, " +
                    "{ $multiply: [{ $ifNull: ['$shareCount', 0] }, 3] } " +
                    "] } } }",
            "{ $sort: { 'engagementScore': -1, 'createdAt': -1 } }",
            "{ $limit: ?1 }"
    })
    List<Post> findTopPublicPostsByEngagementExcludingAuthor(String authorId, int limit);

    // Get top N recent posts for trending hashtags analysis
    List<Post> findTop1000ByVisibilityOrderByCreatedAtDesc(String visibility);

    long countByAuthorId(String authorId);
}
