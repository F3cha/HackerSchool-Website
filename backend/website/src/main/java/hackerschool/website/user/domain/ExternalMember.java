package hackerschool.website.user.domain;

import jakarta.persistence.DiscriminatorValue;
import jakarta.persistence.Entity;
import lombok.AccessLevel;
import lombok.NoArgsConstructor;

/**
 * Member from outside IST. Same access as a {@link Member}; usually has no IST id.
 */
@Entity
@DiscriminatorValue(Role.Constants.EXTERNALMEMBER)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class ExternalMember extends Member {

    public ExternalMember(String name, String email, String phoneNumber, String istId, String bio, String photoPath) {
        super(name, email, phoneNumber, istId, bio, photoPath);
    }

    @Override
    public Role getRole() {
        return Role.EXTERNALMEMBER;
    }
}
