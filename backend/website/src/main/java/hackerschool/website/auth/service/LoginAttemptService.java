package hackerschool.website.auth.service;

import hackerschool.website.shared.exception.TooManyRequestsException;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;

/**
 * Locks a login after {@value #MAX_ATTEMPTS} wrong passwords for {@link #LOCK_DURATION}.
 * Counted per email + IP, so someone else typing your email wrong can't lock you out everywhere.
 * Kept in memory: fine for one instance, and a restart clears all locks.
 */
@Component
public class LoginAttemptService {
    public static final int MAX_ATTEMPTS = 3;
    public static final Duration LOCK_DURATION = Duration.ofMinutes(10);
    private final Map<String, Attempts> attempts = new ConcurrentHashMap<>();
    private final Clock clock;

    // Failures older than LOCK_DURATION are forgotten; lockedUntil is set once MAX_ATTEMPTS is reached
    private record Attempts(int failures, Instant lastFailure, Instant lockedUntil) {
    }

    public LoginAttemptService() {
        this(Clock.systemUTC());
    }

    LoginAttemptService(Clock clock) {
        this.clock = clock;
    }

    public void checkNotLocked(String email, String ip) {
        Attempts current = attempts.get(key(email, ip));
        Instant now = clock.instant();
        if (current != null && current.lockedUntil() != null && now.isBefore(current.lockedUntil())) {
            throw locked(Duration.between(now, current.lockedUntil()));
        }
    }

    // Throws once this failure reaches the limit, so the caller answers 429 instead of 401
    public void recordFailure(String email, String ip) {
        Instant now = clock.instant();
        Attempts updated = attempts.compute(key(email, ip), (k, current) -> {
            boolean fresh = current == null || current.lastFailure().plus(LOCK_DURATION).isBefore(now)
                    || (current.lockedUntil() != null && !now.isBefore(current.lockedUntil()));
            int failures = fresh ? 1 : current.failures() + 1;
            return new Attempts(failures, now, failures >= MAX_ATTEMPTS ? now.plus(LOCK_DURATION) : null);
        });
        if (updated.lockedUntil() != null) {
            throw locked(LOCK_DURATION);
        }
    }

    public void recordSuccess(String email, String ip) {
        attempts.remove(key(email, ip));
    }

    // After a password reset the user should be able to log in right away, from any IP
    public void clear(String email) {
        String prefix = email + "|";
        attempts.keySet().removeIf(k -> k.startsWith(prefix));
    }

    @Scheduled(fixedDelay = 10, timeUnit = TimeUnit.MINUTES)
    void removeExpired() {
        Instant cutoff = clock.instant().minus(LOCK_DURATION);
        attempts.values().removeIf(a -> a.lastFailure().isBefore(cutoff));
    }

    private static String key(String email, String ip) {
        return email + "|" + ip;
    }

    private static TooManyRequestsException locked(Duration retryAfter) {
        long minutes = Math.max(1, (retryAfter.toSeconds() + 59) / 60);
        return new TooManyRequestsException(
                "Too many failed login attempts. Try again in " + minutes + " minute" + (minutes == 1 ? "" : "s") + ".", retryAfter);
    }
}
