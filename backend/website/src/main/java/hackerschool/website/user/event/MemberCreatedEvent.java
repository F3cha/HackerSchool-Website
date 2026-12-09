package hackerschool.website.user.event;

/**
 * Published when an admin creates a member (any kind). Auth listens to send the invite email.
 */
public record MemberCreatedEvent(Long userId, String email, String name) {
}
