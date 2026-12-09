package hackerschool.website.auth.domain;

import java.time.Duration;

public enum PasswordTokenPurpose {
    // "Forgot password" link
    RESET(Duration.ofMinutes(30)),
    // Sent when an admin creates a member, to set their first password
    INVITE(Duration.ofDays(7));

    private final Duration validity;

    PasswordTokenPurpose(Duration validity) {
        this.validity = validity;
    }

    public Duration validity() {
        return validity;
    }
}
