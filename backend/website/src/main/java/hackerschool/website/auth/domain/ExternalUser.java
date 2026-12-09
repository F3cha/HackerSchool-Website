package hackerschool.website.auth.domain;

import hackerschool.website.user.domain.User;
import jakarta.persistence.Column;
import jakarta.persistence.DiscriminatorValue;
import jakarta.persistence.Entity;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/**
 * Email + password login. The email is the user's own email.
 */
@Entity
@DiscriminatorValue("PASSWORD")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class ExternalUser extends AuthUser {

    @Column(length = 100)
    private String passwordHash;

    public ExternalUser(User user, String passwordHash) {
        super(user);
        this.passwordHash = passwordHash;
    }

    public void changePassword(String passwordHash) {
        this.passwordHash = passwordHash;
    }
}
