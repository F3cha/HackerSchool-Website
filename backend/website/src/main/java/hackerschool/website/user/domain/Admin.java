package hackerschool.website.user.domain;

import jakarta.persistence.DiscriminatorValue;
import jakarta.persistence.Entity;
import lombok.AccessLevel;
import lombok.NoArgsConstructor;

/**
 * Member with extra powers: creates workshops and can remove other people's blog posts.
 */
@Entity
@DiscriminatorValue(Role.Constants.ADMIN)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Admin extends Member {

    public Admin(String name, String email, String phoneNumber, String istId, String bio, String photoPath) {
        super(name, email, phoneNumber, istId, bio, photoPath);
    }

    @Override
    public Role getRole() {
        return Role.ADMIN;
    }
}
