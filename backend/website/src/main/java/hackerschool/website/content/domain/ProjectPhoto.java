package hackerschool.website.content.domain;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/**
 * One photo of a project. {@code path} is the storage key, not a URL.
 */
@Entity
@Table(name = "project_photos")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class ProjectPhoto {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "project_id", nullable = false)
    private Project project;

    @Column(nullable = false)
    private String path;

    @Column(nullable = false)
    private int position;

    ProjectPhoto(Project project, String path, int position) {
        this.project = project;
        this.path = path;
        this.position = position;
    }
}
