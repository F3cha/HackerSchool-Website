package hackerschool.website.user.event;

/**
 * Published inside the transaction that deletes a user (by an admin or by themselves).
 * Other modules that only store the user's id clean up after it, e.g. activity frees their seats.
 */
public record UserDeletedEvent(Long userId) {
}
