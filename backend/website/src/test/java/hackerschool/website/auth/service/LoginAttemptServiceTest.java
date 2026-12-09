package hackerschool.website.auth.service;

import hackerschool.website.shared.exception.TooManyRequestsException;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

class LoginAttemptServiceTest {

	private static final String EMAIL = "ana@example.com";
	private static final String IP = "10.0.0.1";

	// Clock the test can move forward
	static class MutableClock extends Clock {
		Instant now = Instant.parse("2026-01-01T10:00:00Z");

		void advance(Duration duration) {
			now = now.plus(duration);
		}

		@Override
		public Instant instant() {
			return now;
		}

		@Override
		public ZoneId getZone() {
			return ZoneOffset.UTC;
		}

		@Override
		public Clock withZone(ZoneId zone) {
			return this;
		}
	}

	private final MutableClock clock = new MutableClock();
	private final LoginAttemptService service = new LoginAttemptService(clock);

	@Test
	void thirdFailureLocksForTenMinutes() {
		service.recordFailure(EMAIL, IP);
		service.recordFailure(EMAIL, IP);
		assertDoesNotThrow(() -> service.checkNotLocked(EMAIL, IP));

		assertThrows(TooManyRequestsException.class, () -> service.recordFailure(EMAIL, IP));
		assertThrows(TooManyRequestsException.class, () -> service.checkNotLocked(EMAIL, IP));

		clock.advance(Duration.ofMinutes(9).plusSeconds(59));
		assertThrows(TooManyRequestsException.class, () -> service.checkNotLocked(EMAIL, IP));

		clock.advance(Duration.ofSeconds(1));
		assertDoesNotThrow(() -> service.checkNotLocked(EMAIL, IP));
		// Starts counting from zero again after the lock
		service.recordFailure(EMAIL, IP);
		service.recordFailure(EMAIL, IP);
		assertDoesNotThrow(() -> service.checkNotLocked(EMAIL, IP));
	}

	@Test
	void lockIsPerEmailAndIp() {
		service.recordFailure(EMAIL, IP);
		service.recordFailure(EMAIL, IP);
		assertThrows(TooManyRequestsException.class, () -> service.recordFailure(EMAIL, IP));

		assertDoesNotThrow(() -> service.checkNotLocked(EMAIL, "10.0.0.2"));
		assertDoesNotThrow(() -> service.checkNotLocked("rui@example.com", IP));
	}

	@Test
	void successResetsTheCount() {
		service.recordFailure(EMAIL, IP);
		service.recordFailure(EMAIL, IP);
		service.recordSuccess(EMAIL, IP);
		service.recordFailure(EMAIL, IP);
		service.recordFailure(EMAIL, IP);
		assertDoesNotThrow(() -> service.checkNotLocked(EMAIL, IP));
	}

	@Test
	void oldFailuresAreForgotten() {
		service.recordFailure(EMAIL, IP);
		service.recordFailure(EMAIL, IP);
		clock.advance(Duration.ofMinutes(11));
		assertDoesNotThrow(() -> service.recordFailure(EMAIL, IP));
	}

	@Test
	void clearUnlocksEveryIp() {
		for (String ip : new String[]{IP, "10.0.0.2"}) {
			service.recordFailure(EMAIL, ip);
			service.recordFailure(EMAIL, ip);
			assertThrows(TooManyRequestsException.class, () -> service.recordFailure(EMAIL, ip));
		}
		service.clear(EMAIL);
		assertDoesNotThrow(() -> service.checkNotLocked(EMAIL, IP));
		assertDoesNotThrow(() -> service.checkNotLocked(EMAIL, "10.0.0.2"));
	}
}
