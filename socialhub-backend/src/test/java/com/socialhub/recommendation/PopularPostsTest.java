package com.socialhub.recommendation;

import com.socialhub.AbstractApiTest;
import com.socialhub.post.document.Post;
import com.socialhub.post.repository.PostRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.time.Instant;

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class PopularPostsTest extends AbstractApiTest {

    @Autowired
    private PostRepository postRepository;

    private UserTokenPair viewer;
    private UserTokenPair author;

    @BeforeEach
    @Override
    protected void setUpBase() {
        postRepository.deleteAll();
        userRepository.deleteAll();
        viewer = createUserAndToken("popular_viewer", "popular_viewer@example.com");
        author = createUserAndToken("popular_author", "popular_author@example.com");
    }

    @AfterEach
    void tearDown() {
        postRepository.deleteAll();
        userRepository.deleteAll();
    }

    @Test
    void returnsTopThirtyPublicPostsByWeightedEngagementWithoutAgeLimit() throws Exception {
        Instant now = Instant.now();
        Post olderCommentedPost = savePost(
                author.user().getId(), "Older post with high comment score", "PUBLIC",
                0, 50, now.minusSeconds(60L * 24 * 60 * 60));
        Post recentLikedPost = savePost(
                author.user().getId(), "Recent post with lower score", "PUBLIC",
                90, 0, now.minusSeconds(24L * 60 * 60));

        for (int likes = 60; likes >= 32; likes--) {
            savePost(author.user().getId(), "Public post " + likes, "PUBLIC",
                    likes, 0, now.minusSeconds(likes * 60L));
        }

        savePost(author.user().getId(), "Private post", "PRIVATE",
                0, 1000, now);
        savePost(viewer.user().getId(), "Viewer's own post", "PUBLIC",
                0, 1000, now);

        mockMvc.perform(get("/api/discover/popular-posts")
                        .param("limit", "30")
                        .header("Authorization", "Bearer " + viewer.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(30)))
                .andExpect(jsonPath("$.data[0].post.id", is(olderCommentedPost.getId())))
                .andExpect(jsonPath("$.data[1].post.id", is(recentLikedPost.getId())));
    }

    private Post savePost(
            String authorId,
            String content,
            String visibility,
            long likeCount,
            long commentCount,
            Instant createdAt) {
        return postRepository.save(Post.builder()
                .authorId(authorId)
                .content(content)
                .visibility(visibility)
                .likeCount(likeCount)
                .commentCount(commentCount)
                .createdAt(createdAt)
                .updatedAt(createdAt)
                .build());
    }
}
