package hackerschool.website.user.domain;

import jakarta.persistence.DiscriminatorValue;
import jakarta.persistence.Entity;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/**
 * External user: someone outside the org who enrolls in workshops or buys things.
 */
@Entity
@DiscriminatorValue(Role.Constants.CLIENT)
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Client extends User {

    public Client(String name, String email, String phoneNumber) {
        super(name, email, phoneNumber);
    }

    @Override
    public Role getRole() {
        return Role.CLIENT;
    }
}
