package hackerschool.website.user.domain;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

/**
 * Base of every account. The concrete subclass is stored in {@code users.role},
 * so the role is decided by the type and never set by hand.
 */
@Entity
@Table(name = "users")
@Inheritance(strategy = InheritanceType.SINGLE_TABLE)
@DiscriminatorColumn(name = "role", discriminatorType = DiscriminatorType.STRING, length = 20)
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public abstract class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false, unique = true)
    private String email;

    @Column(length = 20)
    private String phoneNumber;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    protected User(String name, String email, String phoneNumber) {
        this.name = name;
        this.email = email;
        this.phoneNumber = phoneNumber;
    }

    public abstract Role getRole();

    public void updateContactInfo(String name, String email, String phoneNumber) {
        this.name = name;
        this.email = email;
        this.phoneNumber = phoneNumber;
    }

    @PrePersist
    void onCreate() {
        this.createdAt = Instant.now();
    }
}
