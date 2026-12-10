package hackerschool.website.shared.security;

/**
 * {@code @PreAuthorize} expressions shared by controllers. Admin is included through the role hierarchy.
 */
public final class Access {

	public static final String ADMIN = "hasRole('ADMIN')";

	// Any kind of member: MEMBER, EXTERNALMEMBER or ADMIN
	public static final String MEMBER = "hasAnyRole('MEMBER', 'EXTERNALMEMBER')";

	// Any logged-in user: CLIENT, or any member (members imply CLIENT through the role hierarchy)
	public static final String ANY_USER = "hasRole('CLIENT')";

	private Access() {
	}
}
