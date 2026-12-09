package hackerschool.website.auth.service;

import hackerschool.website.shared.exception.TooManyRequestsException;
import org.junit.jupiter.api.Test;

import java.time.Duration;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class PasswordResetLimiterTest {

	private final LoginAttemptServiceTest.MutableClock clock = new LoginAttemptServiceTest.MutableClock();
	private final PasswordResetLimiter limiter = new PasswordResetLimiter(clock);

	@Test
	void twoRequestsPerRolling24Hours() {
		limiter.acquire("ana@example.com");
		clock.advance(Duration.ofHours(5));
		limiter.acquire("ana@example.com");

		TooManyRequestsException limited = assertThrows(TooManyRequestsException.class, () -> limiter.acquire("ana@example.com"));
		// The first request frees up 24h after it was made: 19h from now
		assertEquals(Duration.ofHours(19), limited.getRetryAfter());
		assertTrue(limited.getMessage().contains("19 hours"), limited.getMessage());

		clock.advance(Duration.ofHours(19).minusSeconds(1));
		assertThrows(TooManyRequestsException.class, () -> limiter.acquire("ana@example.com"));
		clock.advance(Duration.ofSeconds(1));
		assertDoesNotThrow(() -> limiter.acquire("ana@example.com"));
		// The second original request is still inside its window
		assertThrows(TooManyRequestsException.class, () -> limiter.acquire("ana@example.com"));
	}

	@Test
	void blockedRequestsDontExtendTheWait() {
		limiter.acquire("ana@example.com");
		limiter.acquire("ana@example.com");
		for (int i = 0; i < 5; i++) {
			assertThrows(TooManyRequestsException.class, () -> limiter.acquire("ana@example.com"));
		}
		clock.advance(Duration.ofDays(1));
		assertDoesNotThrow(() -> limiter.acquire("ana@example.com"));
	}

	@Test
	void eachEmailHasItsOwnLimit() {
		limiter.acquire("ana@example.com");
		limiter.acquire("ana@example.com");
		assertDoesNotThrow(() -> limiter.acquire("rui@example.com"));
	}

	@Test
	void cleanupForgetsOldRequests() {
		limiter.acquire("ana@example.com");
		limiter.acquire("ana@example.com");
		clock.advance(Duration.ofDays(1));
		limiter.removeExpired();
		assertDoesNotThrow(() -> limiter.acquire("ana@example.com"));
		assertDoesNotThrow(() -> limiter.acquire("ana@example.com"));
	}
}
