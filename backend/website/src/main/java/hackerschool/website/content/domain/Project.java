package hackerschool.website.content.domain;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.BatchSize;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

/**
 * A HackerSchool project: what it is, who works on it and photos. Blog posts point to it
 * through {@link BlogPost#getProject()}. Hidden from the public until an admin approves it.
 */
@Entity
@Table(name = "projects")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Project {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String title;

    // Short "bio" shown on cards
    @Column(nullable = false, length = 500)
    private String summary;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String description;

    // Optional, e.g. https://github.com/hackerschool/robot
    private String githubUrl;

    // Users live in the user module, so only ids are stored
    @Column(nullable = false, updatable = false)
    private Long createdById;

    @ElementCollection
    @CollectionTable(name = "project_members", joinColumns = @JoinColumn(name = "project_id"))
    @Column(name = "member_id", nullable = false)
    @BatchSize(size = 50)
    private Set<Long> memberIds = new LinkedHashSet<>();

    @OneToMany(mappedBy = "project", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("position")
    @BatchSize(size = 50)
    private List<ProjectPhoto> photos = new ArrayList<>();

    @Column(nullable = false)
    private boolean approved = false;

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(nullable = false)
    private LocalDateTime updatedAt;

    public Project(String title, String summary, String description, String githubUrl, Long createdById, Set<Long> memberIds) {
        this.title = title;
        this.summary = summary;
        this.description = description;
        this.githubUrl = githubUrl;
        this.createdById = createdById;
        this.memberIds.addAll(memberIds);
    }

    public void update(String title, String summary, String description, String githubUrl, Set<Long> memberIds) {
        this.title = title;
        this.summary = summary;
        this.description = description;
        this.githubUrl = githubUrl;
        this.memberIds.clear();
        this.memberIds.addAll(memberIds);
    }

    public ProjectPhoto addPhoto(String path) {
        int nextPosition = photos.isEmpty() ? 0 : photos.getLast().getPosition() + 1;
        ProjectPhoto photo = new ProjectPhoto(this, path, nextPosition);
        photos.add(photo);
        return photo;
    }

    public void removePhoto(ProjectPhoto photo) {
        photos.remove(photo);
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
