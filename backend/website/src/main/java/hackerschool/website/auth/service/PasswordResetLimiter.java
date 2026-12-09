package hackerschool.website.auth.service;

import hackerschool.website.shared.exception.TooManyRequestsException;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;

/**
 * At most {@value #MAX_REQUESTS} "forgot password" requests per email per rolling {@link #WINDOW},
 * so the endpoint can't be used to flood someone's inbox. Counted whether or not the email has an
 * account, so a 429 doesn't reveal which emails exist. Kept in memory; a restart resets the counts.
 */
@Component
public class PasswordResetLimiter {
    public static final int MAX_REQUESTS = 2;
    public static final Duration WINDOW = Duration.ofDays(1);
    private final Map<String, Deque<Instant>> requests = new ConcurrentHashMap<>();
    private final Clock clock;

    public PasswordResetLimiter() {
        this(Clock.systemUTC());
    }

    PasswordResetLimiter(Clock clock) {
        this.clock = clock;
    }

    // Records the request, or throws if this email already used its requests for the window
    public void acquire(String email) {
        Instant now = clock.instant();
        Instant[] retryAt = new Instant[1];
        requests.compute(email, (k, times) -> {
            Deque<Instant> recent = times == null ? new ArrayDeque<>() : times;
            dropExpired(recent, now);
            if (recent.size() >= MAX_REQUESTS) {
                retryAt[0] = recent.peekFirst().plus(WINDOW);
            } else {
                recent.addLast(now);
            }
            return recent;
        });
        if (retryAt[0] != null) {
            throw limited(Duration.between(now, retryAt[0]));
        }
    }

    @Scheduled(fixedDelay = 1, timeUnit = TimeUnit.HOURS)
    void removeExpired() {
        Instant now = clock.instant();
        // computeIfPresent locks each entry the same way acquire() does
        for (String email : requests.keySet()) {
            requests.computeIfPresent(email, (k, times) -> {
                dropExpired(times, now);
                return times.isEmpty() ? null : times;
            });
        }
    }

    private static void dropExpired(Deque<Instant> times, Instant now) {
        while (!times.isEmpty() && !now.isBefore(times.peekFirst().plus(WINDOW))) {
            times.pollFirst();
        }
    }

    private static TooManyRequestsException limited(Duration retryAfter) {
        long hours = (retryAfter.toMinutes() + 59) / 60;
        String wait = hours >= 1 ? hours + " hour" + (hours == 1 ? "" : "s") : "a few minutes";
        return new TooManyRequestsException(
                "You can request at most " + MAX_REQUESTS + " password reset emails per day. Try again in " + wait + ".", retryAfter);
    }
}
