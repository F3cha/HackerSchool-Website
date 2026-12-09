package hackerschool.website.content.domain;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * News about a project, or about the org when {@code project} is null.
 * Hidden from the public until an admin approves it.
 */
@Entity
@Table(name = "blog_posts")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class BlogPost {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String title;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String content;

    // Users live in the user module, so only the id is stored
    @Column(nullable = false, updatable = false)
    private Long authorId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "project_id")
    private Project project;

    // Storage key of the cover image, not a URL
    private String imagePath;

    @Column(nullable = false)
    private boolean approved = false;

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(nullable = false)
    private LocalDateTime updatedAt;

    public BlogPost(String title, String content, Long authorId, Project project) {
        this.title = title;
        this.content = content;
        this.authorId = authorId;
        this.project = project;
    }

    public void update(String title, String content, Project project) {
        this.title = title;
        this.content = content;
        this.project = project;
    }

    public void updateImagePath(String imagePath) {
        this.imagePath = imagePath;
    }

    public void approve() {
        this.approved = true;
    }

    // A non-admin edit has to be reviewed again
    public void markPending() {
        this.approved = false;
    }

    @PrePersist
    void onCreate() {
        this.createdAt = LocalDateTime.now();
        this.updatedAt = createdAt;
    }

    @PreUpdate
    void onUpdate() {
        this.updatedAt = LocalDateTime.now();
    }
}
