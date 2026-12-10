package hackerschool.website.user.domain;

import jakarta.persistence.Column;
import jakarta.persistence.DiscriminatorValue;
import jakarta.persistence.Entity;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/**
 * HackerSchool member. {@link ExternalMember} and {@link Admin} extend this,
 * so {@code instanceof Member} covers every kind of member.
 */
@Entity
@DiscriminatorValue(Role.Constants.MEMBER)
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Member extends User {

    @Column(unique = true, length = 32)
    private String istId;

    @Column(columnDefinition = "TEXT")
    private String bio;

    private String photoPath;

    // Free text set by an admin (e.g. "President"); null if none
    @Column(length = 100)
    private String jobTitle;

    public Member(String name, String email, String phoneNumber, String istId, String bio, String photoPath) {
        super(name, email, phoneNumber);
        this.istId = istId;
        this.bio = bio;
        this.photoPath = photoPath;
    }

    @Override
    public Role getRole() {
        return Role.MEMBER;
    }

    public void updateBio(String bio) {
        this.bio = bio;
    }

    public void updateJobTitle(String jobTitle) {
        this.jobTitle = jobTitle == null || jobTitle.isBlank() ? null : jobTitle.trim();
    }

    public void updatePhotoPath(String photoPath) {
        this.photoPath = photoPath;
    }
}
