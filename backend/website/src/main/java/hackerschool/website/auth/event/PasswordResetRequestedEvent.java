package hackerschool.website.auth.event;

/**
 * Carries the raw token to the mail listener; it is never stored.
 */
public record PasswordResetRequestedEvent(String email, String name, String token) {
}
