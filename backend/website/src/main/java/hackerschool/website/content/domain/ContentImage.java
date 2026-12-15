package hackerschool.website.content.domain;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * An image placed in the text of a blog post or project, as {@code ![alt](/files/content/...)}.
 * It's uploaded before the text is saved, so at first it belongs to nothing; saving the text links it.
 * One that stays unused (never linked, or removed from the text) is deleted after a while.
 */
@Entity
@Table(name = "content_images", indexes = {
        @Index(columnList = "path", unique = true),
        @Index(columnList = "blogPostId"),
        @Index(columnList = "projectId")})
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class ContentImage {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Storage key, e.g. content/3f2a....jpg
    @Column(nullable = false, updatable = false)
    private String path;

    // Users live in the user module, so only ids are stored
    @Column(nullable = false, updatable = false)
    private Long uploaderId;

    // At most one of these is set; both null while the image is unused
    private Long blogPostId;
    private Long projectId;

    // When it last became unused; null while a post or project uses it. Cleanup goes by this.
    private LocalDateTime unusedSince;

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    public ContentImage(String path, Long uploaderId) {
        this.path = path;
        this.uploaderId = uploaderId;
        this.createdAt = LocalDateTime.now();
        this.unusedSince = createdAt;
    }

    public boolean isUnused() {
        return blogPostId == null && projectId == null;
    }

    public void useInBlogPost(Long blogPostId) {
        this.blogPostId = blogPostId;
        this.projectId = null;
        this.unusedSince = null;
    }

    public void useInProject(Long projectId) {
        this.projectId = projectId;
        this.blogPostId = null;
        this.unusedSince = null;
    }

    public void release() {
        this.blogPostId = null;
        this.projectId = null;
        this.unusedSince = LocalDateTime.now();
    }
}
